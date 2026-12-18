import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, Mail, MapPin, MessageSquare, Navigation, Phone } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { GymMap } from '../components/GymMap.tsx';
import { formatTime12h } from '../lib/time.ts';
import type { BusinessSettings } from '../types.ts';

interface ContactPageProps {
  settings: BusinessSettings;
}

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.'),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{10,18}$/, 'Please enter a valid phone number.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  message: z.string().trim().min(5, 'Please enter a short message.'),
});

type ContactFormData = z.infer<typeof contactSchema>;

export function ContactPage({ settings }: ContactPageProps) {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (data: ContactFormData) => {
    setServerError(null);
    try {
      const res = await fetch('/api/contact-enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setServerError(json.error || 'Unable to send message.');
        return;
      }
      setSubmitted(true);
      reset();
    } catch {
      setServerError('Network error while sending message.');
    }
  };

  const directionsHref =
    settings.googleMapsUrl && settings.googleMapsUrl.trim() !== ''
      ? settings.googleMapsUrl
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
          `${settings.businessName}, ${settings.address}`,
        )}`;

  const hasPhone = Boolean(settings.phone?.trim());
  const hasWhatsapp = Boolean(settings.whatsappNumber?.trim());
  const hasEmail = Boolean(settings.email?.trim());

  return (
    <div className="bg-[#111111] text-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
            Contact Us
          </p>
          <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight">
            VISIT OR MESSAGE WILD FITNESS
          </h1>
          <p className="text-base text-[#A0A0A0] leading-relaxed">
            Drop by our Vijayanagar facility on Magadi Main Road or send us a message below.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Info & Actions */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-lg border border-white/10 bg-[#202020] p-6 sm:p-7 space-y-6">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#FF6B24] shrink-0 mt-1" />
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-bold uppercase text-white">
                    {settings.businessName}
                  </h2>
                  <p className="text-sm text-[#A0A0A0] leading-relaxed">{settings.address}</p>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-4 border-t border-white/10">
                <Clock className="w-5 h-5 text-[#FF6B24] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white">Opening Hours</p>
                  <p className="text-sm text-[#A0A0A0]">Monday – Sunday</p>
                  <p className="font-mono text-sm text-white tabular-nums">
                    {formatTime12h(settings.openingTime)} – {formatTime12h(settings.closingTime)}
                  </p>
                </div>
              </div>

              {hasEmail && (
                <div className="flex items-center gap-3 pt-4 border-t border-white/10 text-sm">
                  <Mail className="w-5 h-5 text-[#FF6B24] shrink-0" />
                  <a href={`mailto:${settings.email}`} className="text-white hover:text-[#FF6B24]">
                    {settings.email}
                  </a>
                </div>
              )}

              <div className="pt-4 border-t border-white/10 flex flex-wrap gap-3">
                <a
                  href={directionsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Get Directions</span>
                </a>

                {hasPhone && (
                  <a
                    href={`tel:${settings.phone}`}
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] hover:bg-black border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#FF6B24]" />
                    <span>Call Now</span>
                  </a>
                )}

                {hasWhatsapp && (
                  <a
                    href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] hover:bg-black border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors"
                  >
                    <MessageSquare className="w-4 h-4 text-[#FF6B24]" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="lg:col-span-7 rounded-lg border border-white/10 bg-[#202020] p-6 sm:p-8">
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight mb-6">
              SEND US A MESSAGE
            </h2>

            {submitted ? (
              <div className="rounded-lg border border-emerald-500/30 bg-[#111111] p-6 space-y-4">
                <div className="flex items-center gap-3 text-emerald-400">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <h3 className="font-display text-2xl font-bold uppercase text-white">
                    Message Received
                  </h3>
                </div>
                <p className="text-sm text-[#A0A0A0]">
                  Thank you for contacting WILD FITNESS. Our team will get back to you shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-5 py-2.5 bg-[#202020] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                {serverError && (
                  <div className="p-3.5 rounded border border-red-500/40 bg-red-950/30 text-sm text-red-200">
                    {serverError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label htmlFor="ct-name" className="block text-xs font-semibold uppercase tracking-wider">
                      Name *
                    </label>
                    <input
                      id="ct-name"
                      type="text"
                      {...register('name')}
                      placeholder="Your name"
                      className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                    />
                    {errors.name && <p className="text-xs text-red-400">{errors.name.message}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="ct-phone" className="block text-xs font-semibold uppercase tracking-wider">
                      Phone *
                    </label>
                    <input
                      id="ct-phone"
                      type="tel"
                      {...register('phone')}
                      placeholder="e.g. 9876543210"
                      className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                    />
                    {errors.phone && <p className="text-xs text-red-400">{errors.phone.message}</p>}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ct-email" className="block text-xs font-semibold uppercase tracking-wider">
                    Email *
                  </label>
                  <input
                    id="ct-email"
                    type="email"
                    {...register('email')}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  />
                  {errors.email && <p className="text-xs text-red-400">{errors.email.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ct-message" className="block text-xs font-semibold uppercase tracking-wider">
                    Message *
                  </label>
                  <textarea
                    id="ct-message"
                    rows={4}
                    {...register('message')}
                    placeholder="How can we help you?"
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  />
                  {errors.message && (
                    <p className="text-xs text-red-400">{errors.message.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-7 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
                >
                  {isSubmitting ? 'Sending Message...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Interactive Map Section */}
        <div className="space-y-4">
          <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
            GOOGLE MAPS LOCATION
          </h2>
          <GymMap
            businessName={settings.businessName}
            address={settings.address}
            googleMapsUrl={settings.googleMapsUrl}
          />
        </div>
      </div>
    </div>
  );
}
