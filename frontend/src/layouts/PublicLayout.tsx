import { Outlet, Link, NavLink } from 'react-router-dom';
import { Menu, X, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { useAuth } from '@/context/AuthContext';

const NAV_LINKS = [
  { to: '/doctors', label: 'Find a Doctor' },
  { to: '/services', label: 'Services' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();

  const dashboardPath = user?.roles.includes('ADMIN')
    ? '/admin'
    : user?.roles.includes('DOCTOR')
      ? '/doctor'
      : '/patient';

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAF9]">
      <header className="sticky top-0 z-40 border-b border-[#DCE4E0]/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo showTagline />

          <nav className="hidden items-center gap-6 md:flex">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-medium transition ${
                    isActive ? 'text-[#1F6E6C]' : 'text-[#52635F] hover:text-[#17211F]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <Link to={dashboardPath} className="mb-btn-primary">
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="mb-btn-secondary">
                  Sign in
                </Link>
                <Link to="/register" className="mb-btn-primary">
                  Get started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            className="rounded-lg p-2 text-[#17211F] hover:bg-[#E8F1EC] md:hidden"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-[#DCE4E0] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#17211F] hover:bg-[#E8F1EC]"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-[#DCE4E0] pt-3">
                {user ? (
                  <Link to={dashboardPath} onClick={() => setOpen(false)} className="mb-btn-primary w-full">
                    Open Dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setOpen(false)} className="mb-btn-secondary w-full">
                      Sign in
                    </Link>
                    <Link to="/register" onClick={() => setOpen(false)} className="mb-btn-primary w-full">
                      Get started
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#DCE4E0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <BrandLogo showTagline />
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#52635F]">
                Connecting patients with administratively verified healthcare professionals through
                secure video consultations, appointment scheduling, digital prescriptions, and
                encrypted private medical records.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#DCE4E0] bg-[#E8F1EC]/60 px-3 py-1 text-xs font-medium text-[#165251]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified credentials only · No recording by default
              </div>
            </div>
            <div>
              <h4 className="font-display text-sm font-semibold text-[#17211F]">Platform</h4>
              <ul className="mt-3 space-y-2 text-sm text-[#52635F]">
                <li><Link to="/doctors" className="hover:text-[#1F6E6C]">Find a Doctor</Link></li>
                <li><Link to="/services" className="hover:text-[#1F6E6C]">Services</Link></li>
                <li><Link to="/how-it-works" className="hover:text-[#1F6E6C]">How It Works</Link></li>
                <li><Link to="/register?role=DOCTOR" className="hover:text-[#1F6E6C]">Apply as a Doctor</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-display text-sm font-semibold text-[#17211F]">Legal & Support</h4>
              <ul className="mt-3 space-y-2 text-sm text-[#52635F]">
                <li><Link to="/about" className="hover:text-[#1F6E6C]">About MediBridge</Link></li>
                <li><Link to="/contact" className="hover:text-[#1F6E6C]">Contact</Link></li>
                <li><Link to="/privacy" className="hover:text-[#1F6E6C]">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-[#1F6E6C]">Terms & Conditions</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-[#DCE4E0] pt-6 text-xs text-[#52635F] sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} MediBridge — Care Without Distance. For medical emergencies, contact local emergency services immediately.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
