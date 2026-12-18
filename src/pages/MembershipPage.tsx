import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Check, CheckCircle2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { MembershipPlan, PageRoute } from '../types.ts';

interface MembershipPageProps {
  plans: MembershipPlan[];
  onNavigate: (route: PageRoute) => void;
}

const enquirySchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.'),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{10,18}$/, 'Please enter a valid 10-digit phone number.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  planName: z.string().trim().min(2, 'Please select a membership plan.'),
  message: z.string().trim().max(500).optional(),
});

type EnquiryFormData = z.infer<typeof enquirySchema>;

export function MembershipPage({ plans, onNavigate }: MembershipPageProps) {
  const formRef = useRef<HTMLDivElement | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(plans[0]?.id ?? null);
  const [submittedPlan, setSubmittedPlan] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormData>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      customerName: '',
      phone: '',
      email: '',
      planName: plans[0]?.name ?? 'Monthly Membership',
      message: '',
    },
  });

  useEffect(() => {
    if (plans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(plans[0].id);
      setValue('planName', plans[0].name);
    }
  }, [plans, selectedPlanId, setValue]);

  const handleSelectPlan = (plan: MembershipPlan) => {
    setSelectedPlanId(plan.id);
    setValue('planName', plan.name, { shouldValidate: true });
    setSubmittedPlan(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const onSubmit = async (data: EnquiryFormData) => {
    setServerError(null);
    const matched = plans.find((p) => p.name === data.planName);
    try {
      const res = await fetch('/api/membership-enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: data.customerName,
          phone: data.phone,
          email: data.email,
          planId: matched?.id ?? null,
          planName: data.planName,
          message: data.message || '',
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setServerError(json.error || 'Unable to submit enquiry. Please try again.');
        return;
      }
      setSubmittedPlan(data.planName);
      reset({
        customerName: '',
        phone: '',
        email: '',
        planName: data.planName,
        message: '',
      });
    } catch {
      setServerError('Network error while submitting enquiry. Please try again.');
    }
  };

  return (
    <div className="bg-[#111111] text-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Memberships
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight">
              MEMBERSHIP PLANS
            </h1>
            <p className="text-base text-[#A0A0A0] leading-relaxed">
              Choose a membership duration that matches your training commitment. Want to experience the gym floor first? Book a free trial session anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/book')}
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#202020] hover:bg-[#2a2a2a] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer self-start"
          >
            <span>Prefer a Free Trial First?</span>
            <ArrowRight className="w-4 h-4 text-[#FF6B24]" />
          </button>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="rounded-lg border border-white/10 bg-[#202020] p-6 sm:p-7 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#FF6B24] tabular-nums">
                    {plan.duration}
                  </p>
                  <h2 className="font-display text-3xl font-bold uppercase tracking-tight text-white">
                    {plan.name}
                  </h2>
                </div>

                <div className="py-3 border-y border-white/10">
                  {plan.price && plan.price.trim() !== '' ? (
                    <p className="font-mono text-2xl font-bold text-white tabular-nums">
                      {plan.price}
                    </p>
                  ) : (
                    <p className="text-sm font-medium text-[#A0A0A0]">
                      Contact Us for Membership Pricing.
                    </p>
                  )}
                </div>

                <ul className="space-y-2.5">
                  {(plan.benefits || []).map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2.5 text-sm text-white/90">
                      <Check className="w-4 h-4 text-[#FF6B24] shrink-0 mt-0.5" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan)}
                className="w-full py-3 px-4 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
              >
                Enquire Now
              </button>
            </div>
          ))}
        </div>

        {/* Membership Enquiry Form */}
        <div
          id="membership-enquiry-form"
          ref={formRef}
          className="scroll-mt-24 rounded-lg border border-white/10 bg-[#202020] p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10"
        >
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Membership Enquiry
            </p>
            <h2 className="font-display text-4xl font-bold uppercase tracking-tight text-white">
              REQUEST MEMBERSHIP DETAILS
            </h2>
            <p className="text-sm text-[#A0A0A0] leading-relaxed">
              Submit your contact details and preferred plan below. Our Vijayanagar front desk team will reach out with current fee options and onboarding information.
            </p>
            <div className="pt-2 text-xs text-[#A0A0A0] space-y-1.5 border-t border-white/10">
              <p className="text-white font-medium">Looking to book a trial workout instead?</p>
              <p>
                Membership enquiries are separate from scheduled floor appointments.{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/book')}
                  className="text-[#FF6B24] hover:underline font-semibold cursor-pointer"
                >
                  Book a Free Trial slot
                </button>
                .
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            {submittedPlan ? (
              <div className="rounded-lg border border-emerald-500/30 bg-[#111111] p-8 space-y-4">
                <div className="flex items-center gap-3 text-emerald-400">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                    Enquiry Received
                  </h3>
                </div>
                <p className="text-sm text-[#A0A0A0] leading-relaxed">
                  Thank you for enquiring about the <strong className="text-white">{submittedPlan}</strong> at WILD FITNESS. Our team has recorded your enquiry and will contact you with membership pricing and joining details.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedPlan(null)}
                  className="px-5 py-2.5 bg-[#202020] hover:bg-[#2a2a2a] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
                >
                  Submit Another Enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                {serverError && (
                  <div className="p-3.5 rounded border border-red-500/40 bg-red-950/40 text-sm text-red-200">
                    {serverError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label htmlFor="mem-name" className="block text-xs font-semibold uppercase tracking-wider text-white/90">
                      Full Name *
                    </label>
                    <input
                      id="mem-name"
                      type="text"
                      {...register('customerName')}
                      placeholder="Your full name"
                      className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white placeholder:text-[#A0A0A0]/60 focus:outline-none focus:border-[#FF6B24]"
                    />
                    {errors.customerName && (
                      <p className="text-xs text-red-400">{errors.customerName.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="mem-phone" className="block text-xs font-semibold uppercase tracking-wider text-white/90">
                      Phone Number *
                    </label>
                    <input
                      id="mem-phone"
                      type="tel"
                      {...register('phone')}
                      placeholder="e.g. 9876543210"
                      className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white placeholder:text-[#A0A0A0]/60 focus:outline-none focus:border-[#FF6B24]"
                    />
                    {errors.phone && (
                      <p className="text-xs text-red-400">{errors.phone.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label htmlFor="mem-email" className="block text-xs font-semibold uppercase tracking-wider text-white/90">
                      Email Address *
                    </label>
                    <input
                      id="mem-email"
                      type="email"
                      {...register('email')}
                      placeholder="you@example.com"
                      className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white placeholder:text-[#A0A0A0]/60 focus:outline-none focus:border-[#FF6B24]"
                    />
                    {errors.email && (
                      <p className="text-xs text-red-400">{errors.email.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="mem-plan" className="block text-xs font-semibold uppercase tracking-wider text-white/90">
                      Interested Membership *
                    </label>
                    <select
                      id="mem-plan"
                      {...register('planName')}
                      className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white focus:outline-none focus:border-[#FF6B24]"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name} ({p.duration})
                        </option>
                      ))}
                    </select>
                    {errors.planName && (
                      <p className="text-xs text-red-400">{errors.planName.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="mem-msg" className="block text-xs font-semibold uppercase tracking-wider text-white/90">
                    Message (Optional)
                  </label>
                  <textarea
                    id="mem-msg"
                    rows={3}
                    {...register('message')}
                    placeholder="Preferred workout hours, personal training questions, or fitness goals..."
                    className="w-full px-4 py-3 rounded bg-[#111111] border border-white/15 text-sm text-white placeholder:text-[#A0A0A0]/60 focus:outline-none focus:border-[#FF6B24]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-7 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
                >
                  {isSubmitting ? 'Submitting Enquiry...' : 'Submit Membership Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
