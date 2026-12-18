import { Menu, Shield, X } from 'lucide-react';
import { useState } from 'react';
import type { PageRoute } from '../types.ts';
import { WildFitnessLogo } from './WildFitnessLogo.tsx';

interface NavbarProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
}

const NAV_ITEMS: Array<{ label: string; route: PageRoute }> = [
  { label: 'Home', route: '/' },
  { label: 'About', route: '/about' },
  { label: 'Services', route: '/services' },
  { label: 'Membership', route: '/membership' },
  { label: 'Gallery', route: '/gallery' },
  { label: 'Contact', route: '/contact' },
];

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (route: PageRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#111111]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLink('/')}
          className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6B24] rounded cursor-pointer"
          aria-label="WILD FITNESS Home"
        >
          <WildFitnessLogo />
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleLink(item.route)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6B24] ${
                  active ? 'text-white' : 'text-[#A0A0A0] hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-[#FF6B24]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action + Admin Access + Mobile Menu Trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleLink('/admin')}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2.5 border text-xs font-semibold tracking-[0.04em] uppercase rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentRoute === '/admin'
                ? 'border-[#FF6B24] bg-[#FF6B24]/15 text-[#FF6B24]'
                : 'border-white/15 bg-[#202020] text-[#A0A0A0] hover:text-white hover:border-white/30'
            }`}
            title="Open Admin Dashboard"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>

          <button
            type="button"
            onClick={() => handleLink('/book')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold tracking-[0.06em] uppercase rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            BOOK A FREE TRIAL
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded border border-white/15 bg-[#202020] text-white hover:border-[#FF6B24] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#111111] border-b border-white/10 px-4 py-5 space-y-2 shadow-2xl">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleLink(item.route)}
                  className={`w-full text-left px-3 py-3 rounded text-base font-medium transition-colors ${
                    active
                      ? 'bg-[#202020] text-[#FF6B24]'
                      : 'text-white/90 hover:bg-[#202020]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
          <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleLink('/book')}
              className="w-full py-3.5 px-4 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-sm font-bold tracking-[0.06em] uppercase rounded text-center"
            >
              BOOK A FREE TRIAL
            </button>
            <button
              type="button"
              onClick={() => handleLink('/admin')}
              className="w-full py-2.5 px-4 text-xs text-[#A0A0A0] hover:text-white text-center"
            >
              Staff &amp; Admin Portal
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
