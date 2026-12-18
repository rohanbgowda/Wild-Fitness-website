import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MediaImage } from '../components/MediaImage.tsx';

interface GalleryItem {
  id: string;
  category: 'Gym Interior' | 'Equipment' | 'Strength Training' | 'Cardio' | 'Workout Sessions';
  title: string;
  caption: string;
  src: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'g1',
    category: 'Gym Interior',
    title: 'Main Training Floor',
    caption: 'Illustrative strength & conditioning floor layout with Olympic racks.',
    src: '/src/assets/images/hero_wild_fitness_1797527709678.jpg',
  },
  {
    id: 'g2',
    category: 'Strength Training',
    title: 'Power Racks & Platforms',
    caption: 'Illustrative squat and barbell racks for progressive strength sessions.',
    src: '/src/assets/images/facility_strength_1797527709354.jpg',
  },
  {
    id: 'g3',
    category: 'Cardio',
    title: 'Cardio Conditioning Zone',
    caption: 'Illustrative treadmill, rowing, and stationary bike conditioning floor.',
    src: '/src/assets/images/facility_cardio_1797527713085.jpg',
  },
  {
    id: 'g4',
    category: 'Equipment',
    title: 'Free Weights & Kettlebells',
    caption: 'Illustrative knurled steel dumbbell racks and cast-iron kettlebells.',
    src: '/src/assets/images/facility_free_weights_1797527711115.jpg',
  },
  {
    id: 'g5',
    category: 'Workout Sessions',
    title: 'Guided Personal Training',
    caption: 'Illustrative one-on-one coaching and technique supervision.',
    src: '/src/assets/images/facility_personal_training_1797527711450.jpg',
  },
  {
    id: 'g6',
    category: 'Workout Sessions',
    title: 'Functional Conditioning',
    caption: 'Illustrative high-intensity battle rope and turf conditioning session.',
    src: '/src/assets/images/gallery_workout_session_1797527710723.jpg',
  },
];

const CATEGORIES = [
  'All',
  'Gym Interior',
  'Equipment',
  'Strength Training',
  'Cardio',
  'Workout Sessions',
] as const;

export function GalleryPage() {
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return GALLERY_ITEMS;
    return GALLERY_ITEMS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + filtered.length) % filtered.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <div className="bg-[#111111] text-white py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="space-y-4 mb-10">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
            Gallery
          </p>
          <h1 className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight">
            TRAINING ZONES &amp; SESSIONS
          </h1>
          <p className="text-sm text-[#A0A0A0] max-w-2xl leading-relaxed">
            Browse equipment and workout categories. Note: Images shown below are representative fitness placeholders until on-site photographs from WILD FITNESS Vijayanagar are uploaded.
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#202020] border border-white/10 rounded-lg mb-10 w-fit max-w-full">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setActiveCategory(cat);
                setLightboxIndex(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeCategory === cat
                  ? 'bg-[#FF6B24] text-white'
                  : 'text-[#A0A0A0] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Image Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group text-left rounded-lg overflow-hidden border border-white/10 bg-[#202020] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6B24]"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#111111]">
                <MediaImage
                  src={item.src}
                  alt={item.title}
                  title={item.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-5 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#FF6B24]">
                  {item.category}
                </p>
                <h2 className="font-display text-xl font-bold uppercase text-white">
                  {item.title}
                </h2>
                <p className="text-xs text-[#A0A0A0] leading-relaxed">{item.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 w-11 h-11 rounded bg-[#202020] border border-white/20 text-white flex items-center justify-center hover:border-[#FF6B24] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex((i) =>
                i === null ? 0 : (i - 1 + filtered.length) % filtered.length,
              )
            }
            aria-label="Previous image"
            className="hidden sm:flex absolute left-4 w-11 h-11 rounded bg-[#202020] border border-white/20 text-white items-center justify-center hover:border-[#FF6B24] cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="max-w-4xl w-full space-y-3">
            <div className="rounded-lg overflow-hidden border border-white/15 bg-[#111111]">
              <MediaImage
                src={activePhoto.src}
                alt={activePhoto.title}
                title={activePhoto.title}
                eager
                className="w-full max-h-[75vh] object-contain mx-auto"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#FF6B24]">
                  {activePhoto.category}
                </p>
                <p className="font-display text-2xl font-bold uppercase text-white">
                  {activePhoto.title}
                </p>
              </div>
              <p className="text-xs text-[#A0A0A0]">{activePhoto.caption}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex((i) => (i === null ? 0 : (i + 1) % filtered.length))
            }
            aria-label="Next image"
            className="hidden sm:flex absolute right-4 w-11 h-11 rounded bg-[#202020] border border-white/20 text-white items-center justify-center hover:border-[#FF6B24] cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}
