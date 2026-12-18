import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  MessageSquare,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { BookingCalendar } from '../components/BookingCalendar.tsx';
import { formatReadableDate, formatTime12h } from '../lib/time.ts';
import type {
  AppointmentRecord,
  AvailabilityResponse,
  BlockedSlotRecord,
  BusinessSettings,
  ServiceItem,
} from '../types.ts';

interface BookTrialPageProps {
  settings: BusinessSettings;
  services: ServiceItem[];
  todayKolkata: string;
  initialServiceId?: number | null;
}

const customerSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.'),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{10,18}$/, 'Please enter a valid 10-digit mobile number.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  fitnessGoal: z.string().trim().min(2, 'Please select your primary fitness goal.'),
  experienceLevel: z.string().trim().min(2, 'Please select your experience level.'),
  message: z.string().trim().max(500).optional(),
});

type CustomerFormData = z.infer<typeof customerSchema>;

interface BookingConfirmationPayload {
  appointment: AppointmentRecord & { serviceName?: string };
  notifications: {
    onScreenConfirmed: boolean;
    adminNotified: boolean;
    emailConfigured: boolean;
    emailSent: boolean;
    whatsappConfigured: boolean;
    whatsappNumber: string | null;
    supabaseSynced?: boolean;
  };
}

const FITNESS_GOALS = [
  'Muscle Building',
  'Weight Loss',
  'Strength & Conditioning',
  'General Fitness & Stamina',
  'Personal Training Guidance',
  'First-Time Gym Orientation',
];

const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function BookTrialPage({
  settings,
  services,
  todayKolkata,
  initialServiceId,
}: BookTrialPageProps) {
  const bookableServices = useMemo(
    () => services.filter((s) => s.isActive && s.isBookable),
    [services],
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedServiceId, setSelectedServiceId] = useState<number>(() => {
    if (initialServiceId && bookableServices.some((s) => s.id === initialServiceId)) {
      return initialServiceId;
    }
    return bookableServices[0]?.id ?? 0;
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayKolkata);
  const [closedDates, setClosedDates] = useState<BlockedSlotRecord[]>([]);
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [selectedStartTime, setSelectedStartTime] = useState<string>('');
  const [customerData, setCustomerData] = useState<CustomerFormData | null>(null);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmationPayload | null>(null);

  const selectedService = useMemo(
    () => bookableServices.find((s) => s.id === selectedServiceId) ?? bookableServices[0],
    [bookableServices, selectedServiceId],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      customerName: '',
      phone: '',
      email: '',
      fitnessGoal: FITNESS_GOALS[0],
      experienceLevel: EXPERIENCE_LEVELS[0],
      message: '',
    },
  });

  useEffect(() => {
    if (initialServiceId && bookableServices.some((s) => s.id === initialServiceId)) {
      setSelectedServiceId(initialServiceId);
    } else if (selectedServiceId === 0 && bookableServices.length > 0) {
      setSelectedServiceId(bookableServices[0].id);
    }
  }, [initialServiceId, bookableServices, selectedServiceId]);

  // Fetch full-day blocked holiday dates
  useEffect(() => {
    let active = true;
    fetch('/api/closed-dates')
      .then((r) => r.json())
      .then((data: { closedDates?: BlockedSlotRecord[] }) => {
        if (active && Array.isArray(data.closedDates)) {
          setClosedDates(data.closedDates);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Fetch dynamic time slot availability whenever date or service changes
  useEffect(() => {
    if (!selectedDate || !selectedServiceId) return;
    let active = true;
    setLoadingSlots(true);
    setSlotError(null);
    setSelectedStartTime('');

    fetch(
      `/api/availability?date=${encodeURIComponent(selectedDate)}&serviceId=${encodeURIComponent(
        String(selectedServiceId),
      )}`,
    )
      .then(async (res) => {
        const json = (await res.json()) as AvailabilityResponse & { error?: string };
        if (!res.ok) throw new Error(json.error || 'Failed to load availability');
        return json;
      })
      .then((data) => {
        if (!active) return;
        setAvailability(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setSlotError(err instanceof Error ? err.message : 'Unable to check time slots.');
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDate, selectedServiceId]);

  const groupedSlots = useMemo(() => {
    const slots = availability?.slots ?? [];
    return {
      Morning: slots.filter((s) => s.startTime < '12:00'),
      Afternoon: slots.filter((s) => s.startTime >= '12:00' && s.startTime < '17:00'),
      Evening: slots.filter((s) => s.startTime >= '17:00'),
    };
  }, [availability]);

  const selectedSlot = useMemo(
    () => availability?.slots.find((s) => s.startTime === selectedStartTime),
    [availability, selectedStartTime],
  );

  const handleCustomerSubmit = (data: CustomerFormData) => {
    setCustomerData(data);
    setBookingError(null);
    setStep(5);
  };

  const handleConfirmBooking = async () => {
    if (!selectedService || !selectedDate || !selectedStartTime || !customerData) return;
    setSubmittingBooking(true);
    setBookingError(null);

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: selectedService.id,
          appointmentDate: selectedDate,
          startTime: selectedStartTime,
          customerName: customerData.customerName,
          phone: customerData.phone,
          email: customerData.email,
          fitnessGoal: customerData.fitnessGoal,
          experienceLevel: customerData.experienceLevel,
          message: customerData.message || '',
        }),
      });
      const json = (await res.json()) as BookingConfirmationPayload & { error?: string };
      if (!res.ok) {
        setBookingError(json.error || 'Could not confirm booking.');
        // Refresh availability in case slot just filled up
        setSelectedStartTime('');
        return;
      }
      setConfirmation(json);
    } catch {
      setBookingError('Network error while confirming your appointment. Please try again.');
    } finally {
      setSubmittingBooking(false);
    }
  };

  if (confirmation) {
    const { appointment, notifications } = confirmation;
    const whatsappHref =
      notifications.whatsappConfigured && notifications.whatsappNumber
        ? `https://wa.me/${notifications.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
            `Hi WILD FITNESS, I just booked an appointment (${appointment.bookingReference}) for ${appointment.serviceName} on ${appointment.appointmentDate} at ${formatTime12h(appointment.startTime)}.`,
          )}`
        : null;

    return (
      <div className="bg-[#111111] text-white py-16 lg:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="rounded-lg border border-emerald-500/30 bg-[#202020] p-6 sm:p-10 space-y-6">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0 mt-1" />
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-400">
                  Booking Request Confirmed
                </p>
                <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
                  WE LOOK FORWARD TO SEEING YOU
                </h1>
              </div>
            </div>

            <div className="rounded-lg bg-[#111111] border border-white/10 p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Booking Reference</p>
                <p className="font-mono text-lg font-bold text-[#FF6B24] tabular-nums mt-1">
                  {appointment.bookingReference}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Status</p>
                <p className="font-mono text-sm font-semibold uppercase text-white mt-1">
                  {appointment.status}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Customer</p>
                <p className="text-sm font-semibold text-white mt-1">{appointment.customerName}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Selected Service</p>
                <p className="text-sm font-semibold text-white mt-1">{appointment.serviceName}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Date</p>
                <p className="text-sm font-semibold text-white mt-1">
                  {formatReadableDate(appointment.appointmentDate)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Time (IST)</p>
                <p className="font-mono text-sm font-semibold text-white tabular-nums mt-1">
                  {formatTime12h(appointment.startTime)} – {formatTime12h(appointment.endTime)}
                </p>
              </div>
            </div>

            {/* Honest Notification Status */}
            <div className="rounded bg-[#111111] border border-white/10 p-4 text-xs text-[#A0A0A0] space-y-1.5">
              <p className="text-white font-semibold">Notification Status</p>
              <p>On-screen confirmation generated and WILD FITNESS admin notified.</p>
              {notifications.supabaseSynced && (
                <p className="text-emerald-400">
                  Booking record saved to Supabase database.
                </p>
              )}
              {notifications.emailConfigured && notifications.emailSent && (
                <p className="text-emerald-400">
                  Confirmation email sent to {appointment.email}.
                </p>
              )}
              {!notifications.emailConfigured && (
                <p>
                  Please save or screenshot your booking reference ({appointment.bookingReference}) for check-in at the Vijayanagar front desk.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Message on WhatsApp</span>
                </a>
              )}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  `${settings.businessName}, ${settings.address}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] hover:bg-black border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#FF6B24]" />
                <span>Get Directions</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setCustomerData(null);
                  setSelectedStartTime('');
                  setStep(1);
                }}
                className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-[#A0A0A0] hover:text-white cursor-pointer"
              >
                Book Another Appointment
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#111111] text-white py-16 lg:py-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="space-y-3 mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
            Appointment Scheduling · Asia/Kolkata (IST)
          </p>
          <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight">
            BOOK A FREE TRIAL
          </h1>
          <p className="text-base text-[#A0A0A0]">
            Reserve a trial session, fitness assessment, or personal training consultation during gym hours ({formatTime12h(settings.openingTime)} – {formatTime12h(settings.closingTime)}).
          </p>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-5 gap-2 mb-10">
          {[
            [1, 'Service'],
            [2, 'Date'],
            [3, 'Time Slot'],
            [4, 'Details'],
            [5, 'Confirm'],
          ].map(([num, label]) => {
            const stepNum = Number(num) as 1 | 2 | 3 | 4 | 5;
            const active = step === stepNum;
            const completed = step > stepNum;
            return (
              <button
                key={num}
                type="button"
                disabled={stepNum > step}
                onClick={() => {
                  if (stepNum < step) setStep(stepNum);
                }}
                className={`text-left p-3 rounded border transition-colors ${
                  active
                    ? 'border-[#FF6B24] bg-[#202020]'
                    : completed
                    ? 'border-white/20 bg-[#202020]/60 cursor-pointer hover:border-white/40'
                    : 'border-white/10 bg-[#111111] opacity-50 cursor-not-allowed'
                }`}
              >
                <span className="font-mono text-[11px] font-bold text-[#FF6B24] block tabular-nums">
                  0{num}.
                </span>
                <span className="text-xs font-semibold text-white truncate block">
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Step Content Container */}
        <div className="rounded-lg border border-white/10 bg-[#202020] p-6 sm:p-8 lg:p-10">
          {/* STEP 1: SELECT SERVICE */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
                  Step 1: Select Service
                </h2>
                <p className="text-sm text-[#A0A0A0]">
                  Choose the appointment type you would like to schedule.
                </p>
              </div>

              {bookableServices.length === 0 ? (
                <div className="p-6 rounded border border-white/10 bg-[#111111] text-sm text-[#A0A0A0]">
                  No services are currently open for online booking. Please check back or contact us directly.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {bookableServices.map((svc) => {
                    const selected = svc.id === selectedServiceId;
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => setSelectedServiceId(svc.id)}
                        className={`text-left p-5 rounded-lg border transition-colors cursor-pointer space-y-2 ${
                          selected
                            ? 'border-[#FF6B24] bg-[#111111]'
                            : 'border-white/10 bg-[#111111]/60 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#FF6B24]">
                            {svc.category}
                          </span>
                          <span className="font-mono text-xs text-[#A0A0A0] tabular-nums">
                            {svc.duration} min
                          </span>
                        </div>
                        <h3 className="font-display text-2xl font-bold uppercase text-white">
                          {svc.name}
                        </h3>
                        <p className="text-sm text-[#A0A0A0] leading-relaxed">{svc.description}</p>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  disabled={!selectedService}
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
                >
                  <span>Continue to Date</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: SELECT DATE */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
                  Step 2: Select Date
                </h2>
                <p className="text-sm text-[#A0A0A0]">
                  Pick any open date in Bengaluru (past dates and scheduled closures are disabled).
                </p>
              </div>

              <BookingCalendar
                selectedDate={selectedDate}
                todayKolkata={todayKolkata}
                closedDates={closedDates}
                onSelectDate={(d) => setSelectedDate(d)}
              />

              <div className="pt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedDate}
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
                >
                  <span>View Available Slots</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: SELECT TIME SLOT */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
                    Step 3: Select Time Slot
                  </h2>
                  <p className="text-sm text-[#A0A0A0]">
                    {selectedService?.name} · {formatReadableDate(selectedDate)}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#A0A0A0] tabular-nums">
                  Duration: {selectedService?.duration ?? 60} min
                </span>
              </div>

              {loadingSlots ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-16 rounded bg-[#111111] border border-white/10 animate-pulse"
                    />
                  ))}
                </div>
              ) : slotError ? (
                <div className="p-4 rounded border border-red-500/40 bg-red-950/30 text-sm text-red-200">
                  {slotError}
                </div>
              ) : availability?.isClosed ? (
                <div className="p-6 rounded border border-amber-500/30 bg-[#111111] flex items-start gap-3">
                  <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">Date Unavailable</p>
                    <p className="text-sm text-[#A0A0A0]">
                      {availability.closureReason || 'No slots available on this date.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {(['Morning', 'Afternoon', 'Evening'] as const).map((period) => {
                    const list = groupedSlots[period];
                    if (list.length === 0) return null;
                    return (
                      <div key={period} className="space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#A0A0A0]">
                          {period}
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                          {list.map((slot) => {
                            const selected = selectedStartTime === slot.startTime;
                            return (
                              <button
                                key={slot.startTime}
                                type="button"
                                disabled={!slot.available}
                                onClick={() => setSelectedStartTime(slot.startTime)}
                                className={`p-3 rounded border text-left transition-colors ${
                                  selected
                                    ? 'border-[#FF6B24] bg-[#FF6B24] text-white'
                                    : slot.available
                                    ? 'border-white/15 bg-[#111111] text-white hover:border-[#FF6B24] cursor-pointer'
                                    : 'border-white/5 bg-[#111111]/40 text-white/30 cursor-not-allowed'
                                }`}
                              >
                                <p className="font-mono text-sm font-semibold tabular-nums">
                                  {formatTime12h(slot.startTime)}
                                </p>
                                <p
                                  className={`text-[11px] mt-0.5 tabular-nums ${
                                    selected ? 'text-white/90' : 'text-[#A0A0A0]'
                                  }`}
                                >
                                  {slot.available
                                    ? `${slot.remainingCapacity} spot${slot.remainingCapacity > 1 ? 's' : ''} left`
                                    : slot.reason || 'Unavailable'}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Change Date</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedStartTime}
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] disabled:opacity-40 text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
                >
                  <span>Continue to Your Details</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: CUSTOMER INFORMATION */}
          {step === 4 && (
            <form onSubmit={handleSubmit(handleCustomerSubmit)} className="space-y-6" noValidate>
              <div className="space-y-1">
                <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
                  Step 4: Your Information
                </h2>
                <p className="text-sm text-[#A0A0A0]">
                  Provide your contact details and training background so we can prepare for your visit.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label htmlFor="bk-name" className="block text-xs font-semibold uppercase tracking-wider">
                    Full Name *
                  </label>
                  <input
                    id="bk-name"
                    type="text"
                    {...register('customerName')}
                    placeholder="Your full name"
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  />
                  {errors.customerName && (
                    <p className="text-xs text-red-400">{errors.customerName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bk-phone" className="block text-xs font-semibold uppercase tracking-wider">
                    Mobile Number *
                  </label>
                  <input
                    id="bk-phone"
                    type="tel"
                    {...register('phone')}
                    placeholder="e.g. 9876543210"
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  />
                  {errors.phone && (
                    <p className="text-xs text-red-400">{errors.phone.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bk-email" className="block text-xs font-semibold uppercase tracking-wider">
                    Email Address *
                  </label>
                  <input
                    id="bk-email"
                    type="email"
                    {...register('email')}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  />
                  {errors.email && (
                    <p className="text-xs text-red-400">{errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bk-goal" className="block text-xs font-semibold uppercase tracking-wider">
                    Fitness Goal *
                  </label>
                  <select
                    id="bk-goal"
                    {...register('fitnessGoal')}
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  >
                    {FITNESS_GOALS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="bk-exp" className="block text-xs font-semibold uppercase tracking-wider">
                    Experience Level *
                  </label>
                  <select
                    id="bk-exp"
                    {...register('experienceLevel')}
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  >
                    {EXPERIENCE_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="bk-msg" className="block text-xs font-semibold uppercase tracking-wider">
                    Additional Message (Optional)
                  </label>
                  <textarea
                    id="bk-msg"
                    rows={3}
                    {...register('message')}
                    placeholder="Any injury considerations, preferred workout focus, or questions..."
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Change Time</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
                >
                  <span>Review Summary</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 5: CONFIRMATION SUMMARY */}
          {step === 5 && customerData && selectedService && selectedSlot && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="font-display text-3xl font-bold uppercase tracking-tight">
                  Step 5: Review &amp; Confirm
                </h2>
                <p className="text-sm text-[#A0A0A0]">
                  Verify your appointment details before confirming your slot.
                </p>
              </div>

              {bookingError && (
                <div className="p-4 rounded border border-red-500/40 bg-red-950/30 text-sm text-red-200">
                  {bookingError}
                </div>
              )}

              <div className="rounded-lg border border-white/10 bg-[#111111] p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Customer Name</p>
                  <p className="text-sm font-semibold text-white mt-1">{customerData.customerName}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Contact</p>
                  <p className="text-sm text-white mt-1 tabular-nums">
                    {customerData.phone} · {customerData.email}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Selected Service</p>
                  <p className="text-sm font-semibold text-[#FF6B24] mt-1">{selectedService.name}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Goal &amp; Experience</p>
                  <p className="text-sm text-white mt-1">
                    {customerData.fitnessGoal} · {customerData.experienceLevel}
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#FF6B24] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Date</p>
                    <p className="text-sm font-semibold text-white mt-0.5">
                      {formatReadableDate(selectedDate)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#FF6B24] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#A0A0A0]">Time (IST)</p>
                    <p className="font-mono text-sm font-semibold text-white tabular-nums mt-0.5">
                      {selectedSlot.label}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Edit Details</span>
                </button>
                <button
                  type="button"
                  disabled={submittingBooking}
                  onClick={handleConfirmBooking}
                  className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
                >
                  <span>
                    {submittingBooking ? 'Confirming Slot...' : 'Confirm Appointment'}
                  </span>
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
