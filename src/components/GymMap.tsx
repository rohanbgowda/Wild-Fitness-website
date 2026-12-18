import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';

interface GymMapProps {
  businessName: string;
  address: string;
  googleMapsUrl?: string;
}

interface ResolvedPlace {
  lat: number;
  lng: number;
  displayName: string;
  formattedAddress: string;
  googleMapsURI?: string | null;
}

function GymMapContent({ businessName, address, googleMapsUrl }: GymMapProps) {
  const status = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const [place, setPlace] = useState<ResolvedPlace | null>(null);
  const [lookupState, setLookupState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const lastFetchedKeyRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const fallbackDirectionsHref =
    googleMapsUrl && googleMapsUrl.trim() !== ''
      ? googleMapsUrl
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
          `${businessName}, ${address}`,
        )}`;

  useEffect(() => {
    if (!placesLib) return;
    const requestKey = `${businessName}|${address}`;
    if (lastFetchedKeyRef.current === requestKey) return;
    lastFetchedKeyRef.current = requestKey;
    const reqId = ++requestIdRef.current;

    setLookupState('loading');

    const resolveLocation = async () => {
      try {
        // Primary query for WILD FITNESS in Vijayanagar, Bengaluru
        const firstRes = await placesLib.Place.searchByText({
          textQuery: `${businessName}, Magadi Main Road, KHB Colony, Vijayanagar, Bengaluru, Karnataka 560079`,
          fields: ['displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          region: 'IN',
          language: 'en',
          maxResultCount: 1,
        });

        let candidate = firstRes.places?.[0];

        // Fallback query on exact street/landmark if brand listing is not yet indexed
        if (!candidate || !candidate.location) {
          const secondRes = await placesLib.Place.searchByText({
            textQuery: 'Magadi Main Road, Opposite Housing Board, KHB Colony, Vijayanagar, Bengaluru 560079',
            fields: ['displayName', 'formattedAddress', 'location', 'googleMapsURI'],
            region: 'IN',
            language: 'en',
            maxResultCount: 1,
          });
          candidate = secondRes.places?.[0];
        }

        if (reqId !== requestIdRef.current) return;

        if (candidate?.location) {
          setPlace({
            lat: candidate.location.lat(),
            lng: candidate.location.lng(),
            displayName: candidate.displayName || businessName,
            formattedAddress: candidate.formattedAddress || address,
            googleMapsURI: candidate.googleMapsURI,
          });
          setLookupState('ready');
        } else {
          setLookupState('error');
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        console.error('Google Places lookup error:', err);
        const msg = String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setLookupState('error');
      }
    };

    void resolveLocation();
  }, [placesLib, businessName, address]);

  const directionsUrl = place?.googleMapsURI || fallbackDirectionsHref;

  if (
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE ||
    lookupState === 'error'
  ) {
    return (
      <div className="h-[380px] w-full rounded-lg border border-white/10 bg-[#202020] p-6 sm:p-8 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FF6B24]">
            <MapPin className="w-4 h-4" />
            <span>Vijayanagar, Bengaluru</span>
          </div>
          <h4 className="font-display text-2xl font-bold text-white uppercase">
            {businessName}
          </h4>
          <p className="text-sm text-[#A0A0A0] leading-relaxed max-w-md">{address}</p>
        </div>
        <div className="pt-4">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
          >
            <Navigation className="w-4 h-4" />
            <span>Get Directions on Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  if (!place) {
    return (
      <div className="h-[380px] w-full rounded-lg border border-white/10 bg-[#202020] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-7 h-7 border-2 border-[#FF6B24] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#A0A0A0]">Loading Google Maps location...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-[380px] w-full rounded-lg overflow-hidden border border-white/10 bg-[#202020]">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: place.lat, lng: place.lng }}
          defaultZoom={16}
          gestureHandling="cooperative"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker
            ref={markerRef}
            position={{ lat: place.lat, lng: place.lng }}
            onClick={() => setInfoOpen((prev) => !prev)}
            title={businessName}
          >
            <Pin background="#FF6B24" borderColor="#111111" glyphColor="#FFFFFF" scale={1.15} />
          </AdvancedMarker>

          {infoOpen && marker && (
            <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)} maxWidth={260}>
              <div className="p-1 text-[#111111] space-y-1">
                <p className="font-bold text-sm">{businessName}</p>
                <p className="text-xs text-neutral-600 leading-snug">{address}</p>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF6B24] hover:underline pt-1"
                >
                  <span>Get Directions</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-[#A0A0A0]">{place.formattedAddress}</span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#202020] hover:bg-[#2a2a2a] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded transition-colors whitespace-nowrap"
        >
          <Navigation className="w-3.5 h-3.5 text-[#FF6B24]" />
          <span>Get Directions</span>
        </a>
      </div>
    </div>
  );
}

export function GymMap(props: GymMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    const directionsHref =
      props.googleMapsUrl && props.googleMapsUrl.trim() !== ''
        ? props.googleMapsUrl
        : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
            `${props.businessName}, ${props.address}`,
          )}`;

    return (
      <div className="h-[380px] w-full rounded-lg border border-white/10 bg-[#202020] p-6 sm:p-8 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FF6B24]">
            <MapPin className="w-4 h-4" />
            <span>Vijayanagar, Bengaluru</span>
          </div>
          <h4 className="font-display text-2xl font-bold text-white uppercase">
            {props.businessName}
          </h4>
          <p className="text-sm text-[#A0A0A0] leading-relaxed max-w-md">{props.address}</p>
        </div>
        <div>
          <a
            href={directionsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
          >
            <Navigation className="w-4 h-4" />
            <span>Get Directions on Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="IN"
      libraries={['places', 'marker']}
    >
      <GymMapContent {...props} />
    </APIProvider>
  );
}
