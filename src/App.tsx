import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer.tsx';
import { Navbar } from './components/Navbar.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { BookTrialPage } from './pages/BookTrialPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { GalleryPage } from './pages/GalleryPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { MembershipPage } from './pages/MembershipPage.tsx';
import { ServicesPage } from './pages/ServicesPage.tsx';
import type { BootstrapData, PageRoute } from './types.ts';

const VALID_ROUTES: PageRoute[] = [
  '/',
  '/about',
  '/services',
  '/membership',
  '/book',
  '/gallery',
  '/contact',
  '/admin',
];

function parseRouteFromLocation(): PageRoute {
  const path = window.location.pathname as PageRoute;
  return VALID_ROUTES.includes(path) ? path : '/';
}

const DEFAULT_BOOTSTRAP: BootstrapData = {
  businessSettings: {
    id: 1,
    businessName: 'WILD FITNESS',
    address:
      '1st Floor, Bus Stop, Magadi Main Road, Opposite to Housing Board, KHB Colony, Vijayanagar, Bengaluru, Karnataka – 560079',
    openingTime: '05:00',
    closingTime: '23:00',
    timezone: 'Asia/Kolkata',
    phone: '',
    whatsappNumber: '',
    email: '',
    instagramUrl: '',
    facebookUrl: '',
    youtubeUrl: '',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=WILD+FITNESS+Magadi+Main+Road+KHB+Colony+Vijayanagar+Bengaluru+560079',
    slotIntervalMinutes: 60,
    defaultDurationMinutes: 60,
    maxCapacityPerSlot: 3,
    breakStartTime: '',
    breakEndTime: '',
    trainerSchedules: [],
    yogaEnabled: false,
  },
  services: [],
  membershipPlans: [],
  kolkataNow: {
    dateStr: new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()),
    timeStr: '09:00',
    minutesSinceMidnight: 540,
    dayName: 'Monday',
  },
};

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() => parseRouteFromLocation());
  const [bootstrap, setBootstrap] = useState<BootstrapData>(DEFAULT_BOOTSTRAP);
  const [preselectedServiceId, setPreselectedServiceId] = useState<number | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (res.ok) {
        const data = (await res.json()) as BootstrapData;
        setBootstrap(data);
      }
    } catch (err) {
      console.error('Bootstrap fetch error:', err);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const onPopState = () => setRoute(parseRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBookService = useCallback(
    (serviceId: number) => {
      setPreselectedServiceId(serviceId);
      navigate('/book');
    },
    [navigate],
  );

  useEffect(() => {
    const titles: Record<PageRoute, string> = {
      '/': 'WILD FITNESS | Gym & Fitness Centre in Vijayanagar, Bengaluru',
      '/about': 'About Us | WILD FITNESS Vijayanagar, Bengaluru',
      '/services': 'Training & Services | WILD FITNESS Vijayanagar',
      '/membership': 'Membership Plans | WILD FITNESS Bengaluru',
      '/book': 'Book a Free Trial | WILD FITNESS Vijayanagar',
      '/gallery': 'Gallery | WILD FITNESS Vijayanagar',
      '/contact': 'Contact Us & Directions | WILD FITNESS Vijayanagar',
      '/admin': 'Admin Dashboard | WILD FITNESS',
    };
    document.title = titles[route];
  }, [route]);

  return (
    <div className="min-h-screen flex flex-col bg-[#111111] text-white">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar currentRoute={route} onNavigate={navigate} />

      <main className="flex-1">
        {route === '/' && (
          <HomePage settings={bootstrap.businessSettings} onNavigate={navigate} />
        )}
        {route === '/about' && (
          <AboutPage settings={bootstrap.businessSettings} onNavigate={navigate} />
        )}
        {route === '/services' && (
          <ServicesPage
            services={bootstrap.services}
            onBookService={handleBookService}
            onNavigate={navigate}
          />
        )}
        {route === '/membership' && (
          <MembershipPage plans={bootstrap.membershipPlans} onNavigate={navigate} />
        )}
        {route === '/book' && (
          <BookTrialPage
            settings={bootstrap.businessSettings}
            services={bootstrap.services}
            todayKolkata={bootstrap.kolkataNow.dateStr}
            initialServiceId={preselectedServiceId}
          />
        )}
        {route === '/gallery' && <GalleryPage />}
        {route === '/contact' && <ContactPage settings={bootstrap.businessSettings} />}
        {route === '/admin' && (
          <AdminDashboardPage onRefreshPublicData={() => void loadBootstrap()} />
        )}
      </main>

      <Footer settings={bootstrap.businessSettings} onNavigate={navigate} />
    </div>
  );
}
