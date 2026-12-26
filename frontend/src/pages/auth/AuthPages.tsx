import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, MailCheck, ShieldCheck, AlertCircle } from 'lucide-react';
import { api, extractApiError } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import type { ApiResponse, AuthResponse } from '@/types';
import { BrandLogo } from '@/components/shared/BrandLogo';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z
  .object({
    role: z.enum(['PATIENT', 'DOCTOR']),
    fullName: z.string().min(2, 'Full name is required').max(150),
    email: z.string().email('Enter a valid email address'),
    mobileNumber: z.string().min(8, 'Enter a valid mobile number').max(20),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
    dateOfBirth: z.string().optional(),
    gender: z.string().optional(),
    location: z.string().min(2, 'Location is required'),
    termsAccepted: z.boolean().refine((v) => v, 'You must accept the Terms & Privacy Policy'),
    // Doctor-only fields
    registrationNumber: z.string().optional(),
    registrationAuthority: z.string().optional(),
    specialization: z.string().optional(),
    qualifications: z.string().optional(),
    experienceYears: z.coerce.number().min(0).max(70).optional(),
    languages: z.string().optional(),
    consultationFee: z.coerce.number().min(0).optional(),
    clinicAffiliation: z.string().optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .superRefine((d, ctx) => {
    if (d.role === 'DOCTOR') {
      if (!d.registrationNumber?.trim()) ctx.addIssue({ code: 'custom', path: ['registrationNumber'], message: 'Medical registration number is required' });
      if (!d.registrationAuthority?.trim()) ctx.addIssue({ code: 'custom', path: ['registrationAuthority'], message: 'Medical council / authority is required' });
      if (!d.specialization?.trim()) ctx.addIssue({ code: 'custom', path: ['specialization'], message: 'Specialization is required' });
      if (!d.qualifications?.trim()) ctx.addIssue({ code: 'custom', path: ['qualifications'], message: 'Qualifications are required' });
    }
  });

export function LoginPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setServerError(null);
    try {
      const res = await api.post<ApiResponse<AuthResponse>>('/auth/login', values);
      const auth = res.data.data;
      setSession(auth);
      if (auth.user.roles.includes('ADMIN')) navigate('/admin', { replace: true });
      else if (auth.user.roles.includes('DOCTOR')) navigate('/doctor', { replace: true });
      else navigate('/patient', { replace: true });
    } catch (err) {
      setServerError(extractApiError(err));
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="mb-card w-full max-w-md p-7 sm:p-8">
        <div className="mb-6">
          <BrandLogo showTagline />
          <h1 className="mt-5 font-display text-2xl font-bold text-[#17211F]">Sign in to MediBridge</h1>
          <p className="mt-1 text-sm text-[#52635F]">Access your patient, doctor, or administrator workspace.</p>
        </div>

        {serverError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#17211F]">Email address</label>
            <input type="email" className="mb-input" autoComplete="email" {...form.register('email')} />
            {form.formState.errors.email && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.email.message}</p>}
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-[#17211F]">Password</label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#1F6E6C] hover:underline">Forgot password?</Link>
            </div>
            <input type="password" className="mb-input" autoComplete="current-password" {...form.register('password')} />
            {form.formState.errors.password && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.password.message}</p>}
          </div>
          <button type="submit" disabled={form.formState.isSubmitting} className="mb-btn-primary w-full py-2.5">
            {form.formState.isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#52635F]">
          New to MediBridge?{' '}
          <Link to="/register" className="font-semibold text-[#1F6E6C] hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const [params] = useSearchParams();
  const initialRole = params.get('role')?.toUpperCase() === 'DOCTOR' ? 'DOCTOR' : 'PATIENT';
  const [serverError, setServerError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema) as never,
    defaultValues: {
      role: initialRole,
      fullName: '',
      email: '',
      mobileNumber: '',
      password: '',
      confirmPassword: '',
      location: '',
      termsAccepted: false,
      languages: 'English',
      experienceYears: 0,
      consultationFee: 0,
    },
  });

  const role = form.watch('role');

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setServerError(null);
    try {
      const payload = {
        ...values,
        languages: values.languages ? values.languages.split(',').map((s) => s.trim()).filter(Boolean) : ['English'],
      };
      const res = await api.post<ApiResponse<{ message: string }>>('/auth/register', payload);
      setDoneMessage(res.data.message || 'Registration complete. Please check your email for a verification link.');
    } catch (err) {
      setServerError(extractApiError(err));
    }
  };

  if (doneMessage) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
        <div className="mb-card w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F1EC] text-[#1F6E6C]">
            <MailCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-[#17211F]">Check your email</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#52635F]">{doneMessage}</p>
          <Link to="/login" className="mb-btn-primary mt-6 w-full">Go to Sign In</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="mb-card p-7 sm:p-9">
        <h1 className="font-display text-2xl font-bold text-[#17211F]">Create your MediBridge account</h1>
        <p className="mt-1 text-sm text-[#52635F]">
          Public registration supports Patient and Doctor accounts only. Administrator accounts cannot be self-assigned.
        </p>

        {/* Role Selector */}
        <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-[#F8FAF9] p-1.5 border border-[#DCE4E0]">
          {(['PATIENT', 'DOCTOR'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => form.setValue('role', opt)}
              className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                role === opt ? 'bg-[#1F6E6C] text-white shadow-sm' : 'text-[#52635F] hover:text-[#17211F]'
              }`}
            >
              {opt === 'PATIENT' ? 'I am a Patient' : 'I am a Doctor'}
            </button>
          ))}
        </div>

        {role === 'DOCTOR' && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#DCE4E0] bg-[#E8F1EC]/60 p-3 text-xs text-[#165251]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Doctor accounts require credential document upload and administrative verification
              before appearing in public search or accepting appointments.
            </span>
          </div>
        )}

        {serverError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Full name</label>
              <input className="mb-input" {...form.register('fullName')} />
              {form.formState.errors.fullName && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.fullName.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Email address</label>
              <input type="email" className="mb-input" {...form.register('email')} />
              {form.formState.errors.email && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.email.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Mobile number</label>
              <input className="mb-input" autoComplete="tel" placeholder="+91 ..." {...form.register('mobileNumber')} />
              {form.formState.errors.mobileNumber && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.mobileNumber.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Location / City</label>
              <input className="mb-input" autoComplete="address-level2" placeholder="e.g. Chennai, Tamil Nadu" {...form.register('location')} />
              {form.formState.errors.location && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.location.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Date of birth</label>
              <input type="date" className="mb-input" {...form.register('dateOfBirth')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Gender (optional)</label>
              <select className="mb-input" {...form.register('gender')}>
                <option value="">Prefer not to say</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="NON_BINARY">Non-binary</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          {role === 'DOCTOR' && (
            <div className="space-y-4 rounded-xl border border-[#DCE4E0] bg-[#F8FAF9]/70 p-4">
              <h3 className="font-display text-sm font-bold text-[#17211F]">Professional Registration Details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Medical registration number *</label>
                  <input className="mb-input" {...form.register('registrationNumber')} />
                  {form.formState.errors.registrationNumber && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.registrationNumber.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Medical council / authority *</label>
                  <input className="mb-input" placeholder="e.g. NMC / State Medical Council" {...form.register('registrationAuthority')} />
                  {form.formState.errors.registrationAuthority && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.registrationAuthority.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Specialization *</label>
                  <input className="mb-input" placeholder="e.g. General Medicine" {...form.register('specialization')} />
                  {form.formState.errors.specialization && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.specialization.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Qualifications *</label>
                  <input className="mb-input" placeholder="e.g. MBBS, MD" {...form.register('qualifications')} />
                  {form.formState.errors.qualifications && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.qualifications.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Experience (years)</label>
                  <input type="number" min="0" className="mb-input" {...form.register('experienceYears')} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Consultation fee (INR)</label>
                  <input type="number" min="0" className="mb-input" {...form.register('consultationFee')} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Languages spoken (comma-separated)</label>
                  <input className="mb-input" placeholder="English, Hindi, Tamil" {...form.register('languages')} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Clinic / Hospital affiliation</label>
                  <input className="mb-input" {...form.register('clinicAffiliation')} />
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Password</label>
              <input type="password" className="mb-input" autoComplete="new-password" {...form.register('password')} />
              {form.formState.errors.password && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.password.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Confirm password</label>
              <input type="password" className="mb-input" autoComplete="new-password" {...form.register('confirmPassword')} />
              {form.formState.errors.confirmPassword && <p className="mt-1 text-xs text-rose-600">{form.formState.errors.confirmPassword.message}</p>}
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#52635F]">
            <input type="checkbox" className="mt-0.5 rounded border-[#DCE4E0]" {...form.register('termsAccepted')} />
            <span>
              I agree to the{' '}
              <Link to="/terms" className="font-semibold text-[#1F6E6C] hover:underline">Terms & Conditions</Link>{' '}
              and{' '}
              <Link to="/privacy" className="font-semibold text-[#1F6E6C] hover:underline">Privacy Policy</Link>.
            </span>
          </label>
          {form.formState.errors.termsAccepted && <p className="text-xs text-rose-600">{form.formState.errors.termsAccepted.message}</p>}

          <button type="submit" disabled={form.formState.isSubmitting} className="mb-btn-primary w-full py-2.5">
            {form.formState.isSubmitting ? 'Creating account...' : role === 'DOCTOR' ? 'Submit Doctor Application' : 'Create Patient Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#52635F]">
          Already registered? <Link to="/login" className="font-semibold text-[#1F6E6C] hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'err'>('idle');
  const [msg, setMsg] = useState('');

  const verify = async () => {
    setState('loading');
    try {
      const res = await api.post<ApiResponse<void>>('/auth/verify-email', { token });
      setState('ok');
      setMsg(res.data.message || 'Your email has been verified. You can now sign in.');
    } catch (err) {
      setState('err');
      setMsg(extractApiError(err));
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="mb-card w-full max-w-md p-8 text-center">
        {state === 'ok' ? (
          <>
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="mt-4 font-display text-xl font-bold">Email verified</h1>
            <p className="mt-2 text-sm text-[#52635F]">{msg}</p>
            <Link to="/login" className="mb-btn-primary mt-6 w-full">Sign in</Link>
          </>
        ) : (
          <>
            <MailCheck className="mx-auto h-10 w-10 text-[#1F6E6C]" />
            <h1 className="mt-4 font-display text-xl font-bold">Verify your email address</h1>
            <p className="mt-2 text-sm text-[#52635F]">
              {state === 'err' ? msg : 'Click below to confirm this single-use verification link.'}
            </p>
            <button onClick={verify} disabled={!token || state === 'loading'} className="mb-btn-primary mt-6 w-full">
              {state === 'loading' ? 'Verifying...' : 'Confirm Email Verification'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const res = await api.post<ApiResponse<void>>('/auth/forgot-password', { email });
      setDone(res.data.message || 'If an account matches that email, a password reset link has been sent.');
    } catch (error) {
      setErr(extractApiError(error));
    } finally { setBusy(false); }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="mb-card w-full max-w-md p-8">
        <h1 className="font-display text-xl font-bold">Reset your password</h1>
        <p className="mt-1 text-sm text-[#52635F]">Enter your registered email to receive a single-use expiring reset link.</p>
        {done ? (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{done}</div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            {err && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{err}</div>}
            <input type="email" required className="mb-input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" disabled={busy} className="mb-btn-primary w-full">{busy ? 'Sending...' : 'Send Reset Link'}</button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      setDone(true);
    } catch (error) {
      setErr(extractApiError(error));
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="mb-card w-full max-w-md p-8">
        <h1 className="font-display text-xl font-bold">Set a new password</h1>
        {done ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              Password updated and previous sessions revoked.
            </div>
            <Link to="/login" className="mb-btn-primary w-full">Sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            {err && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{err}</div>}
            <input type="password" required minLength={8} className="mb-input" placeholder="New strong password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <button type="submit" disabled={!token} className="mb-btn-primary w-full">Update Password</button>
          </form>
        )}
      </div>
    </div>
  );
}
