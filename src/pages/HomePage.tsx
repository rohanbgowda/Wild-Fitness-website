import { motion } from 'framer-motion';
import { ArrowRight, Calendar, Clock, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GymMap } from '../components/GymMap.tsx';
import { MediaImage } from '../components/MediaImage.tsx';
import { formatTime12h, getBengaluruStatus } from '../lib/time.ts';
import type { BusinessSettings, PageRoute } from '../types.ts';

interface HomePageProps {
  settings: BusinessSettings;
  onNavigate: (route: PageRoute) => void;
}

export function HomePage({ settings, onNavigate }: HomePageProps) {
  const [liveStatus, setLiveStatus] = useState(() =>
    getBengaluruStatus(settings.openingTime, settings.closingTime),
  );

  useEffect(() => {
    const update = () =>
      setLiveStatus(getBengaluruStatus(settings.openingTime, settings.closingTime));
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, [settings.openingTime, settings.closingTime]);

  const facilities = [
    {
      title: 'Strength Training',
      subtitle: 'Power racks, Olympic barbells, and structured progressive overload zones.',
      image: '/src/assets/images/facility_strength_1797527709354.jpg',
      span: 'lg:col-span-2',
    },
    {
      title: 'Cardio Training',
      subtitle: 'Treadmills, rowers, and conditioning bikes for stamina and fat loss.',
      image: '/src/assets/images/facility_cardio_1797527713085.jpg',
      span: 'lg:col-span-1',
    },
    {
      title: 'Free Weights',
      subtitle: 'Full dumbbell racks, kettlebells, and benches for all training splits.',
      image: '/src/assets/images/facility_free_weights_1797527711115.jpg',
      span: 'lg:col-span-1',
    },
    {
      title: 'Weight Machines',
      subtitle: 'Guided resistance stations and cable rigs for controlled muscle isolation.',
      image: '/src/assets/images/facility_strength_1797527709354.jpg',
      span: 'lg:col-span-1',
    },
    {
      title: 'Personal Training',
      subtitle: 'One-on-one coaching options aligned to your goals and schedule.',
      image: '/src/assets/images/facility_personal_training_1797527711450.jpg',
      span: 'lg:col-span-1',
    },
    ...(settings.yogaEnabled
      ? [
          {
            title: 'Yoga',
            subtitle: 'Guided flexibility, mobility, and breathwork sessions.',
            image: '/src/assets/images/gallery_workout_session_1797527710723.jpg',
            span: 'lg:col-span-3',
          },
        ]
      : []),
  ];

  const pillars = [
    {
      num: '01.',
      title: 'Fitness-Focused Environment',
      body: 'Clean training zones, well-maintained iron and machines, and a disciplined atmosphere designed so you can focus on every set.',
    },
    {
      num: '02.',
      title: 'Training for Different Fitness Levels',
      body: 'Whether you are stepping into a gym for the first time or chasing strength milestones, our floor supports beginners and seasoned lifters alike.',
    },
    {
      num: '03.',
      title: 'Convenient Opening Hours',
      body: `Open Monday through Sunday from ${formatTime12h(settings.openingTime)} to ${formatTime12h(settings.closingTime)} so early risers, students, and working professionals can train consistently.`,
    },
    {
      num: '04.',
      title: 'Personal Training Options',
      body: 'Book a dedicated personal training consultation or fitness assessment to structure workouts around muscle building, weight loss, or conditioning.',
    },
  ];

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative min-h-[600px] lg:min-h-[700px] flex items-center overflow-hidden bg-[#111111]">
        <MediaImage
          src="/src/assets/images/hero_wild_fitness_1797527709678.jpg"
          alt="Athletes training with barbells and power racks inside a modern strength gym"
          title="WILD FITNESS"
          eager
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#111111]/95 via-[#111111]/80 to-[#111111]/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#111111] via-transparent to-[#111111]/40"
        />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl space-y-6"
          >
            <p className="text-xs sm:text-sm font-medium tracking-[0.14em] uppercase text-[#FF6B24]">
              Vijayanagar · Magadi Main Road · Bengaluru
            </p>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold uppercase tracking-tight leading-[0.95] text-white text-balance">
              UNLEASH YOUR
              <br />
              INNER STRENGTH.
            </h1>
            <p className="text-base sm:text-lg text-white/85 leading-relaxed max-w-xl">
              Your fitness journey starts here. Train harder, stay consistent and become stronger with WILD FITNESS.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/book')}
                className="inline-flex items-center gap-2.5 px-7 py-4 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-sm font-bold tracking-[0.06em] uppercase rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>BOOK A FREE TRIAL</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="inline-flex items-center gap-2 px-7 py-4 bg-[#202020]/90 hover:bg-[#2a2a2a] border border-white/20 text-white text-sm font-semibold tracking-[0.05em] uppercase rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>EXPLORE OUR GYM</span>
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION 1 - FITNESS INTRODUCTION */}
      <section className="bg-[#F5F3EF] text-[#111111] py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
                About {settings.businessName}
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight leading-[1.02] text-[#111111] text-balance">
                BUILT FOR YOUR FITNESS JOURNEY.
              </h2>
              <p className="text-base text-[#333333] leading-relaxed">
                Located on Magadi Main Road in KHB Colony, Vijayanagar, WILD FITNESS is built as a dedicated training space for beginners starting their first routine, working professionals keeping consistent before or after work, students, and strength or weight-loss athletes.
              </p>
              <p className="text-base text-[#333333] leading-relaxed">
                With structured strength equipment, dedicated cardio machines, free weights, and personal training guidance available seven days a week, every square foot is organized for focused workouts and steady results.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#111111] hover:text-[#FF6B24] transition-colors cursor-pointer"
                >
                  <span>Learn More About Us</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-lg overflow-hidden border border-black/10 aspect-[4/3]">
                <MediaImage
                  src="/src/assets/images/gallery_workout_session_1797527710723.jpg"
                  alt="Functional turf and battle rope conditioning area"
                  title="WILD FITNESS Training Floor"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2 - OUR FACILITIES */}
      <section id="facilities" className="bg-[#111111] py-20 lg:py-24 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
                Training Zones
              </p>
              <h2 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-white">
                OUR FACILITIES
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-white hover:text-[#FF6B24] transition-colors cursor-pointer self-start sm:self-auto"
            >
              <span>View All Services</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {facilities.map((fac) => (
              <div
                key={fac.title}
                className={`group relative rounded-lg overflow-hidden border border-white/10 bg-[#202020] ${fac.span} min-h-[280px]`}
              >
                <MediaImage
                  src={fac.image}
                  alt={fac.title}
                  title={fac.title}
                  className="w-full h-72 object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/45 to-transparent"
                />
                <div className="absolute bottom-0 left-0 right-0 p-6 space-y-1.5">
                  <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                    {fac.title}
                  </h3>
                  <p className="text-sm text-[#A0A0A0] leading-snug">{fac.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3 - WHY CHOOSE US */}
      <section className="bg-[#202020] py-20 lg:py-24 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Why Choose Us
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-white">
              DESIGNED FOR CONSISTENCY.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {pillars.map((item) => (
              <div
                key={item.num}
                className="rounded-lg border border-white/10 bg-[#111111] p-6 sm:p-7 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <span className="font-mono text-sm font-semibold text-[#FF6B24] tabular-nums block">
                    {item.num}
                  </span>
                  <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-white leading-tight">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#A0A0A0] leading-relaxed">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 4 - OPENING HOURS (LIVE BENGALURU TIME) */}
      <section className="bg-[#111111] py-16 lg:py-20 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-white/10 bg-[#202020] p-8 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em]">
                <span className="text-[#FF6B24]">Opening Hours</span>
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`font-mono font-bold ${
                    liveStatus.isOpen ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {liveStatus.isOpen ? 'OPEN NOW IN BENGALURU' : 'CURRENTLY CLOSED'}
                </span>
              </div>
              <h2 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-white">
                MONDAY – SUNDAY
              </h2>
              <p className="font-mono text-xl sm:text-2xl font-semibold text-white tabular-nums">
                {formatTime12h(settings.openingTime)} – {formatTime12h(settings.closingTime)}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div className="space-y-1 text-sm text-[#A0A0A0]">
                <div className="flex items-center gap-2 text-white font-medium">
                  <Clock className="w-4 h-4 text-[#FF6B24]" />
                  <span className="tabular-nums">
                    Bengaluru Time: {liveStatus.displayTime} IST
                  </span>
                </div>
                <p className="text-xs text-[#A0A0A0]">
                  {liveStatus.dayName} · Open 7 days a week
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/book')}
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-[0.06em] rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-4 h-4" />
                <span>Schedule a Session</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5 - CALL TO ACTION */}
      <section className="bg-[#FF6B24] text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold uppercase tracking-tight leading-none text-balance">
              YOUR NEXT LEVEL STARTS TODAY.
            </h2>
            <p className="text-base text-white/90">
              Visit our Vijayanagar floor for a free trial workout, fitness assessment, or personal training consultation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/book')}
            className="inline-flex items-center justify-center gap-2.5 px-8 py-4 bg-[#111111] hover:bg-[#202020] text-white text-sm font-bold uppercase tracking-[0.06em] rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>BOOK YOUR FREE TRIAL</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* SECTION 6 - LOCATION */}
      <section className="bg-[#111111] py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
                  Find Us
                </p>
                <h2 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight text-white">
                  VISIT WILD FITNESS
                </h2>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#202020] p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#FF6B24] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">{settings.businessName}</p>
                    <p className="text-sm text-[#A0A0A0] leading-relaxed">{settings.address}</p>
                  </div>
                </div>
                <div className="pt-2 border-t border-white/10 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/contact')}
                    className="px-4 py-2.5 bg-[#111111] hover:bg-black border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer"
                  >
                    Contact Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/membership')}
                    className="px-4 py-2.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer"
                  >
                    Enquire Membership
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <GymMap
                businessName={settings.businessName}
                address={settings.address}
                googleMapsUrl={settings.googleMapsUrl}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
