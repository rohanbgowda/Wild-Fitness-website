import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { formatTime12h } from '../lib/time.ts';
import type { BusinessSettings, PageRoute } from '../types.ts';
import { WildFitnessLogo } from './WildFitnessLogo.tsx';

interface FooterProps {
  settings: BusinessSettings;
  onNavigate: (route: PageRoute) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const hasPhone = Boolean(settings.phone?.trim());
  const hasEmail = Boolean(settings.email?.trim());
  const hasWhatsapp = Boolean(settings.whatsappNumber?.trim());
  const hasSocials = Boolean(
    settings.instagramUrl?.trim() ||
      settings.facebookUrl?.trim() ||
      settings.youtubeUrl?.trim(),
  );

  return (
    <footer className="bg-[#111111] border-t border-white/10 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand & Summary */}
          <div className="space-y-4">
            <WildFitnessLogo />
            <p className="text-sm text-[#A0A0A0] leading-relaxed">
              A modern fitness centre in Vijayanagar built for strength training, conditioning, and consistent daily progress.
            </p>
            {hasSocials && (
              <div className="flex items-center gap-4 pt-1 text-xs font-medium text-[#A0A0A0]">
                {settings.instagramUrl && (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#FF6B24] transition-colors"
                  >
                    Instagram
                  </a>
                )}
                {settings.facebookUrl && (
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#FF6B24] transition-colors"
                  >
                    Facebook
                  </a>
                )}
                {settings.youtubeUrl && (
                  <a
                    href={settings.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#FF6B24] transition-colors"
                  >
                    YouTube
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Navigation */}
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide uppercase text-white mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm text-[#A0A0A0]">
              {(
                [
                  ['Home', '/'],
                  ['About Us', '/about'],
                  ['Services', '/services'],
                  ['Membership Plans', '/membership'],
                  ['Book a Free Trial', '/book'],
                  ['Gallery', '/gallery'],
                  ['Contact Us', '/contact'],
                ] as Array<[string, PageRoute]>
              ).map(([label, route]) => (
                <li key={route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(route)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Location */}
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide uppercase text-white mb-4">
              Location
            </h3>
            <div className="flex items-start gap-2.5 text-sm text-[#A0A0A0] leading-relaxed">
              <MapPin className="w-4 h-4 text-[#FF6B24] shrink-0 mt-1" />
              <span>{settings.address}</span>
            </div>
            {(hasPhone || hasEmail || hasWhatsapp) && (
              <div className="mt-4 space-y-2 text-sm text-[#A0A0A0]">
                {hasPhone && (
                  <a
                    href={`tel:${settings.phone}`}
                    className="flex items-center gap-2.5 hover:text-white transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#FF6B24] shrink-0" />
                    <span className="tabular-nums">{settings.phone}</span>
                  </a>
                )}
                {hasEmail && (
                  <a
                    href={`mailto:${settings.email}`}
                    className="flex items-center gap-2.5 hover:text-white transition-colors"
                  >
                    <Mail className="w-4 h-4 text-[#FF6B24] shrink-0" />
                    <span>{settings.email}</span>
                  </a>
                )}
                {hasWhatsapp && (
                  <a
                    href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs font-semibold text-[#FF6B24] hover:underline pt-1"
                  >
                    Chat on WhatsApp
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Opening Hours */}
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide uppercase text-white mb-4">
              Opening Hours
            </h3>
            <div className="flex items-start gap-2.5 text-sm text-[#A0A0A0]">
              <Clock className="w-4 h-4 text-[#FF6B24] shrink-0 mt-0.5" />
              <div>
                <p className="text-white font-medium">Monday – Sunday</p>
                <p className="font-mono text-xs text-[#A0A0A0] tabular-nums mt-1">
                  {formatTime12h(settings.openingTime)} – {formatTime12h(settings.closingTime)}
                </p>
                <p className="text-xs text-[#A0A0A0] mt-1">IST (Bengaluru)</p>
              </div>
            </div>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="text-xs text-[#A0A0A0] hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Admin Dashboard
              </button>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A0A0A0]">
          <p>
            © {new Date().getFullYear()} {settings.businessName}. Vijayanagar, Bengaluru. All rights reserved.
          </p>
          <p>Magadi Main Road · KHB Colony · Bengaluru 560079</p>
        </div>
      </div>
    </footer>
  );
}
