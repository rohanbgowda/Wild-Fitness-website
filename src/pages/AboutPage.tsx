import { ArrowRight, Check } from 'lucide-react';
import { MediaImage } from '../components/MediaImage.tsx';
import type { BusinessSettings, PageRoute } from '../types.ts';

interface AboutPageProps {
  settings: BusinessSettings;
  onNavigate: (route: PageRoute) => void;
}

export function AboutPage({ settings, onNavigate }: AboutPageProps) {
  const facilities = [
    'Dedicated Strength Training Racks & Platforms',
    'Commercial Cardio Equipment Zone',
    'Complete Free Weights & Kettlebell Area',
    'Guided Resistance & Weight Machines',
    'One-on-One Personal Training Options',
    ...(settings.yogaEnabled ? ['Scheduled Yoga & Mobility Sessions'] : []),
  ];

  return (
    <div className="bg-[#111111] text-white">
      {/* Header */}
      <section className="border-b border-white/10 py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              About Us
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight leading-[0.98] text-balance">
              TRAINING BUILT ON CONSISTENCY.
            </h1>
            <p className="text-base text-[#A0A0A0] leading-relaxed">
              WILD FITNESS is a modern fitness centre in Vijayanagar, Bengaluru focused on helping individuals build real strength, improve stamina, and maintain lasting exercise habits.
            </p>
            <p className="text-base text-[#A0A0A0] leading-relaxed">
              Located on Magadi Main Road opposite Housing Board in KHB Colony, our facility welcomes gym beginners, students, working professionals, muscle-building lifters, weight-loss seekers, and clients looking for structured personal training.
            </p>
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-lg overflow-hidden border border-white/10 aspect-[4/3]">
              <MediaImage
                src="/src/assets/images/facility_strength_1797527709354.jpg"
                alt="Strength training equipment inside a modern gym"
                title="WILD FITNESS Strength Zone"
                eager
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Philosophy & Environment */}
      <section className="bg-[#F5F3EF] text-[#111111] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-16">
          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Fitness Philosophy
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
              PROGRESSIVE TRAINING FOR EVERY LEVEL
            </h2>
            <p className="text-base text-[#333333] leading-relaxed">
              Meaningful fitness results come from showing up regularly, learning proper movement patterns, and progressing safely over time. We focus on practical strength, functional conditioning, and accessible guidance rather than short-lived trends.
            </p>
          </div>

          <div className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Training Environment
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
              FOCUSED, ORGANIZED &amp; WELCOMING
            </h2>
            <p className="text-base text-[#333333] leading-relaxed">
              Whether you train at 5:00 AM before your workday or at 9:30 PM in the evening, our floor is laid out cleanly across free weights, weight machines, and cardio stations so you can move smoothly through every session.
            </p>
          </div>
        </div>
      </section>

      {/* Facilities & Commitment */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-lg overflow-hidden border border-white/10 aspect-[4/3]">
              <MediaImage
                src="/src/assets/images/facility_personal_training_1797527711450.jpg"
                alt="Personal trainer guiding an athlete during a kettlebell workout"
                title="Personal Training"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Our Commitment
            </p>
            <h2 className="font-display text-4xl font-bold uppercase tracking-tight text-white">
              SUPPORTING YOUR FITNESS GOALS
            </h2>
            <p className="text-base text-[#A0A0A0] leading-relaxed">
              From your initial trial visit through ongoing strength or fat-loss programming, our goal is to provide the space, equipment, and coaching options you need to stay accountable.
            </p>

            <ul className="space-y-3 pt-2">
              {facilities.map((fac) => (
                <li key={fac} className="flex items-start gap-3 text-sm text-white/90">
                  <Check className="w-4 h-4 text-[#FF6B24] shrink-0 mt-0.5" />
                  <span>{fac}</span>
                </li>
              ))}
            </ul>

            <div className="pt-4 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/book')}
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
              >
                <span>Book a Free Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/membership')}
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#202020] hover:bg-[#2a2a2a] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer"
              >
                <span>Explore Membership</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
