import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Client } from '@stomp/stompjs';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  ShieldCheck,
  AlertCircle,
  Lock,
  Send,
  Settings,
} from 'lucide-react';
import { api, extractApiError, getAccessToken } from '@/api/client';
import type { ApiResponse, ConsultationAccessDto } from '@/types';
import { LoadingSpinner, EmptyState } from '@/components/shared/UiPrimitives';

interface SignalMessage {
  type: 'JOIN' | 'OFFER' | 'ANSWER' | 'ICE' | 'LEAVE';
  senderId?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

interface EncryptedChatItem {
  id: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export function VideoConsultationPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const stompRef = useRef<Client | null>(null);

  const [joined, setJoined] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [connState, setConnState] = useState<string>('waiting');
  const [elapsed, setElapsed] = useState(0);

  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [selectedCam, setSelectedCam] = useState('');
  const [selectedMic, setSelectedMic] = useState('');

  // Doctor clinical notes + prescription panel
  const [notes, setNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medFreq, setMedFreq] = useState('');
  const [medDuration, setMedDuration] = useState('');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Optional Web Crypto E2EE chat state (session-scoped ECDH key pair stays in browser memory)
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<EncryptedChatItem[]>([]);
  const ecdhPairRef = useRef<CryptoKeyPair | null>(null);
  const sharedKeyRef = useRef<CryptoKey | null>(null);

  const { data: access, isLoading, isError, error } = useQuery({
    queryKey: ['consultation-access', roomId],
    queryFn: async () => (await api.get<ApiResponse<ConsultationAccessDto>>(`/consultations/room/${roomId}`)).data.data,
    enabled: Boolean(roomId),
    retry: false,
  });

  // Load real media preview for waiting room
  const startLocalPreview = async (camId?: string, micId?: string) => {
    setMediaError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Your browser does not support camera/microphone access (WebRTC requires HTTPS or localhost).');
      return;
    }
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const constraints: MediaStreamConstraints = {
        video: camId ? { deviceId: { exact: camId } } : true,
        audio: micId ? { deviceId: { exact: micId } } : true,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCameras(devices.filter((d) => d.kind === 'videoinput'));
      setMics(devices.filter((d) => d.kind === 'audioinput'));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Camera/microphone permission denied';
      setMediaError(`Unable to access camera or microphone: ${msg}. Please grant browser permissions and try again.`);
    }
  };

  useEffect(() => {
    if (access) {
      setNotes(access.clinicalNotes || '');
      setDiagnosis(access.diagnosis || '');
      setFollowUpDate(access.followUpDate || '');
      startLocalPreview();
    }
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      pcRef.current?.close();
      stompRef.current?.deactivate();
    };
  }, [access]);

  useEffect(() => {
    if (!joined) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [joined]);

  const initE2eeKey = async () => {
    if (!window.crypto?.subtle || !access) return;
    const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
    ecdhPairRef.current = pair;
    const pubJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
    await api.post(`/consultations/${access.consultationId}/e2ee-key`, { publicKeyJwk: JSON.stringify(pubJwk) }).catch(() => {});
  };

  const deriveSharedKey = async (peerPubJwkJson: string) => {
    if (!ecdhPairRef.current) return null;
    const peerJwk = JSON.parse(peerPubJwkJson) as JsonWebKey;
    const peerKey = await crypto.subtle.importKey('jwk', peerJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const aes = await crypto.subtle.deriveKey(
      { name: 'ECDH', public: peerKey },
      ecdhPairRef.current.privateKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    sharedKeyRef.current = aes;
    return aes;
  };

  const joinCall = async () => {
    if (!access || !streamRef.current) {
      await startLocalPreview(selectedCam || undefined, selectedMic || undefined);
      if (!streamRef.current) return;
    }
    if (!access) return;
    setJoined(true);
    setConnState('connecting');
    await initE2eeKey().catch(() => {});

    const pc = new RTCPeerConnection({ iceServers: access.iceServers });
    pcRef.current = pc;

    streamRef.current.getTracks().forEach((track) => pc.addTrack(track, streamRef.current!));

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
        setConnState('connected');
      }
    };

    pc.onconnectionstatechange = () => {
      setConnState(pc.connectionState);
    };

    const token = getAccessToken();
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = import.meta.env.VITE_WS_URL
      ? import.meta.env.VITE_WS_URL.replace(/^http/, 'ws')
      : `${wsProtocol}//${window.location.host}/ws`;

    const client = new Client({
      brokerURL: wsUrl,
      connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      reconnectDelay: 4000,
      onConnect: () => {
        client.subscribe(`/topic/consultation/${access.roomId}`, async (frame) => {
          const msg = JSON.parse(frame.body) as SignalMessage;
          if (!pcRef.current) return;
          try {
            if (msg.type === 'JOIN' && access.participantRole === 'DOCTOR') {
              const offer = await pcRef.current.createOffer();
              await pcRef.current.setLocalDescription(offer);
              client.publish({
                destination: `/app/consultation/${access.roomId}/signal`,
                body: JSON.stringify({ type: 'OFFER', sdp: offer }),
              });
            } else if (msg.type === 'OFFER' && msg.sdp && pcRef.current.signalingState === 'stable') {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              const answer = await pcRef.current.createAnswer();
              await pcRef.current.setLocalDescription(answer);
              client.publish({
                destination: `/app/consultation/${access.roomId}/signal`,
                body: JSON.stringify({ type: 'ANSWER', sdp: answer }),
              });
            } else if (msg.type === 'ANSWER' && msg.sdp && pcRef.current.signalingState === 'have-local-offer') {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            } else if (msg.type === 'ICE' && msg.candidate) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate));
            }
          } catch {
            setConnState('reconnecting');
          }
        });

        client.publish({
          destination: `/app/consultation/${access.roomId}/signal`,
          body: JSON.stringify({ type: 'JOIN' }),
        });
      },
      onStompError: () => setConnState('failed'),
    });

    pc.onicecandidate = (e) => {
      if (e.candidate && client.connected) {
        client.publish({
          destination: `/app/consultation/${access.roomId}/signal`,
          body: JSON.stringify({ type: 'ICE', candidate: e.candidate.toJSON() }),
        });
      }
    };

    stompRef.current = client;
    client.activate();
    await api.post(`/consultations/${access.consultationId}/start`).catch(() => {});
  };

  const toggleMic = () => {
    const next = !micOn;
    streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = next; });
    setMicOn(next);
  };

  const toggleCam = () => {
    const next = !camOn;
    streamRef.current?.getVideoTracks().forEach((t) => { t.enabled = next; });
    setCamOn(next);
  };

  const endCall = async () => {
    stompRef.current?.deactivate();
    pcRef.current?.close();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (access && access.participantRole === 'DOCTOR') {
      await api.post(`/consultations/${access.consultationId}/end`).catch(() => {});
    }
    navigate(access?.participantRole === 'DOCTOR' ? '/doctor/appointments' : '/patient/appointments');
  };

  const saveClinicalNotes = async () => {
    if (!access) return;
    await api.put(`/consultations/${access.consultationId}/notes`, { clinicalNotes: notes, diagnosis, followUpDate: followUpDate || null });
    setSaveMsg('Clinical notes saved to PostgreSQL.');
  };

  const issuePrescription = async () => {
    if (!access || !medName) return;
    await api.post(`/consultations/${access.consultationId}/prescriptions`, {
      diagnosis,
      followUpDate: followUpDate || null,
      instructions: notes,
      medications: [{ name: medName, dosage: medDosage, frequency: medFreq, duration: medDuration }],
    });
    setMedName(''); setMedDosage(''); setMedFreq(''); setMedDuration('');
    setSaveMsg('Digital prescription issued.');
  };

  const sendEncryptedMessage = async () => {
    if (!chatInput.trim() || !access) return;
    const text = chatInput.trim();
    setChatInput('');
    try {
      if (!sharedKeyRef.current) {
        const res = await api.get<ApiResponse<{ userId: string; publicKeyJwk: string }[]>>(`/consultations/${access.consultationId}/e2ee-keys`);
        const peer = res.data.data.find((k) => k.publicKeyJwk);
        if (peer) await deriveSharedKey(peer.publicKeyJwk);
      }
      if (!sharedKeyRef.current) {
        setChatMessages((m) => [...m, { id: String(Date.now()), senderName: 'System', text: 'Waiting for peer E2EE public key before encrypting.', createdAt: new Date().toISOString() }]);
        return;
      }
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encoded = new TextEncoder().encode(text);
      const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sharedKeyRef.current, encoded);
      const ciphertextB64 = btoa(String.fromCharCode(...new Uint8Array(cipherBuf)));
      const ivB64 = btoa(String.fromCharCode(...iv));
      await api.post(`/consultations/${access.consultationId}/messages`, { ciphertextB64, ivB64 });
      setChatMessages((m) => [...m, { id: String(Date.now()), senderName: 'You (E2EE)', text, createdAt: new Date().toISOString() }]);
    } catch {
      setChatMessages((m) => [...m, { id: String(Date.now()), senderName: 'System', text: 'Unable to encrypt message.', createdAt: new Date().toISOString() }]);
    }
  };

  const fmtTimer = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (isLoading) return <LoadingSpinner label="Validating room authorization..." />;
  if (isError || !access) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="Consultation Room Restricted"
          description={extractApiError(error, 'Only the assigned patient and verified doctor can enter this room.')}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#101817] text-white">
      <div className="mx-auto max-w-7xl px-4 py-5">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display text-lg font-bold">
              {access.participantRole === 'DOCTOR' ? access.patientName : access.doctorName}
            </h1>
            <p className="text-xs text-white/65">{access.doctorSpecialization} · {access.encryptionNotice}</p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Recording: Off
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 font-semibold tabular-nums">
              {joined ? fmtTimer(elapsed) : 'Waiting Room'}
            </span>
            <span className="rounded-full bg-teal-500/20 px-3 py-1 font-semibold text-teal-200 uppercase">
              {connState}
            </span>
          </div>
        </div>

        {mediaError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 p-3 text-xs text-amber-100">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{mediaError}</span>
          </div>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Video Canvas */}
          <div className="space-y-4 lg:col-span-8">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-[#0A100F]">
              <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />
              {!joined && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A100F]/80 p-6 text-center">
                  <Video className="h-10 w-10 text-teal-300" />
                  <h2 className="mt-3 font-display text-xl font-bold">Ready to join consultation?</h2>
                  <p className="mt-1 max-w-md text-xs text-white/70">Check your camera preview and audio devices below before connecting.</p>
                </div>
              )}
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="absolute bottom-4 right-4 h-32 w-44 rounded-xl border border-white/25 bg-black object-cover shadow-lg"
              />
            </div>

            {/* Device & Call Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={toggleMic} className={`rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 ${micOn ? 'bg-white/15' : 'bg-rose-600'}`}>
                  {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />} {micOn ? 'Mute' : 'Unmuted Off'}
                </button>
                <button onClick={toggleCam} className={`rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 ${camOn ? 'bg-white/15' : 'bg-rose-600'}`}>
                  {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />} {camOn ? 'Camera On' : 'Camera Off'}
                </button>
                <button onClick={() => setChatOpen((v) => !v)} className="rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" /> E2EE Chat
                </button>
              </div>

              {!joined ? (
                <button onClick={joinCall} className="rounded-xl bg-[#1F6E6C] px-5 py-2 text-xs font-semibold hover:bg-[#165251]">
                  Join Live Consultation
                </button>
              ) : (
                <button onClick={endCall} className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-semibold flex items-center gap-1.5 hover:bg-rose-700">
                  <PhoneOff className="h-4 w-4" /> End Call
                </button>
              )}
            </div>

            {(cameras.length > 0 || mics.length > 0) && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-white/75">
                <Settings className="h-3.5 w-3.5" />
                <select className="rounded-lg bg-white/10 px-2.5 py-1.5" value={selectedCam} onChange={(e) => { setSelectedCam(e.target.value); startLocalPreview(e.target.value, selectedMic || undefined); }}>
                  {cameras.map((c) => <option key={c.deviceId} value={c.deviceId} className="text-black">{c.label || 'Camera'}</option>)}
                </select>
                <select className="rounded-lg bg-white/10 px-2.5 py-1.5" value={selectedMic} onChange={(e) => { setSelectedMic(e.target.value); startLocalPreview(selectedCam || undefined, e.target.value); }}>
                  {mics.map((m) => <option key={m.deviceId} value={m.deviceId} className="text-black">{m.label || 'Microphone'}</option>)}
                </select>
              </div>
            )}
          </div>

          {/* Right Panel: Doctor Clinical Notes / Prescription OR E2EE Chat */}
          <div className="space-y-4 lg:col-span-4">
            {access.participantRole === 'DOCTOR' && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3">
                <h2 className="font-display text-sm font-bold">Clinical Notes & Prescription</h2>
                {saveMsg && <p className="rounded-lg bg-emerald-500/20 p-2 text-xs text-emerald-200">{saveMsg}</p>}
                <textarea rows={2} placeholder="Diagnosis" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="w-full rounded-xl bg-white/10 p-2.5 text-xs placeholder:text-white/40" />
                <textarea rows={3} placeholder="Consultation notes & recommendations" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl bg-white/10 p-2.5 text-xs placeholder:text-white/40" />
                <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="w-full rounded-xl bg-white/10 p-2 text-xs" />
                <button onClick={saveClinicalNotes} className="w-full rounded-xl bg-[#1F6E6C] py-2 text-xs font-semibold hover:bg-[#165251]">Save Clinical Notes</button>
                <div className="border-t border-white/10 pt-3 space-y-2">
                  <p className="text-[11px] font-semibold text-white/70">Issue Prescription Medication</p>
                  <input placeholder="Medicine name" value={medName} onChange={(e) => setMedName(e.target.value)} className="w-full rounded-lg bg-white/10 p-2 text-xs" />
                  <div className="grid grid-cols-3 gap-2">
                    <input placeholder="Dosage" value={medDosage} onChange={(e) => setMedDosage(e.target.value)} className="rounded-lg bg-white/10 p-2 text-xs" />
                    <input placeholder="Freq" value={medFreq} onChange={(e) => setMedFreq(e.target.value)} className="rounded-lg bg-white/10 p-2 text-xs" />
                    <input placeholder="Days" value={medDuration} onChange={(e) => setMedDuration(e.target.value)} className="rounded-lg bg-white/10 p-2 text-xs" />
                  </div>
                  <button onClick={issuePrescription} disabled={!medName} className="w-full rounded-xl border border-teal-400/40 py-2 text-xs font-semibold text-teal-200 disabled:opacity-40">Issue Digital Prescription</button>
                </div>
              </div>
            )}

            {(chatOpen || access.participantRole === 'PATIENT') && (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 flex flex-col h-72">
                <div className="flex items-center gap-2 text-xs font-bold text-teal-200">
                  <Lock className="h-3.5 w-3.5" /> Private E2EE Chat (Ciphertext stored)
                </div>
                <div className="mt-3 flex-1 overflow-y-auto space-y-2 text-xs">
                  {chatMessages.map((m) => (
                    <div key={m.id} className="rounded-lg bg-white/10 p-2">
                      <span className="font-semibold text-teal-300">{m.senderName}: </span>
                      <span>{m.text}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Type encrypted message..." className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-xs" />
                  <button onClick={sendEncryptedMessage} className="rounded-lg bg-[#1F6E6C] px-3 py-2"><Send className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
