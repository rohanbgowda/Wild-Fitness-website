import { ArrowRight, Calendar, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MediaImage } from '../components/MediaImage.tsx';
import type { PageRoute, ServiceItem } from '../types.ts';

interface ServicesPageProps {
  services: ServiceItem[];
  onBookService: (serviceId: number) => void;
  onNavigate: (route: PageRoute) => void;
}

export function ServicesPage({ services, onBookService, onNavigate }: ServicesPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category)));
    return ['All', ...unique];
  }, [services]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return services;
    return services.filter((s) => s.category === selectedCategory);
  }, [services, selectedCategory]);

  return (
    <div className="bg-[#111111] text-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Training &amp; Sessions
            </p>
            <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight">
              OUR SERVICES
            </h1>
            <p className="text-base text-[#A0A0A0] leading-relaxed">
              Explore our training zones and bookable consultations. Select any bookable session to reserve an available time slot at WILD FITNESS Vijayanagar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#202020] border border-white/10 rounded-lg self-start">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-[#FF6B24] text-white'
                    : 'text-[#A0A0A0] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-[#202020] p-10 text-center text-[#A0A0A0]">
            No active services found in this category.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filtered.map((service) => (
              <article
                key={service.id}
                className="rounded-lg border border-white/10 bg-[#202020] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] overflow-hidden bg-[#111111]">
                    <MediaImage
                      src={service.imageUrl}
                      alt={service.name}
                      title={service.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 space-y-3">
                    <div className="flex items-center gap-2 text-xs text-[#A0A0A0]">
                      <span className="text-[#FF6B24] font-semibold uppercase tracking-wider">
                        {service.category}
                      </span>
                      {service.duration > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            {service.duration} min
                          </span>
                        </>
                      )}
                      {service.price && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-white font-semibold tabular-nums">
                            {service.price}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-white">
                      {service.name}
                    </h2>
                    <p className="text-sm text-[#A0A0A0] leading-relaxed">
                      {service.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-2">
                  {service.isBookable ? (
                    <button
                      type="button"
                      onClick={() => onBookService(service.id)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" />
                      <span>Book Now</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('/membership')}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#111111] hover:bg-black border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors cursor-pointer"
                    >
                      <span>Membership Access</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
