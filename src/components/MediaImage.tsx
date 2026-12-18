import { Dumbbell } from 'lucide-react';
import { useState } from 'react';

interface MediaImageProps {
  src: string;
  alt: string;
  title?: string;
  className?: string;
  eager?: boolean;
}

export function MediaImage({
  src,
  alt,
  title,
  className = '',
  eager = false,
}: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#202020] to-[#111111] border border-white/10 text-center p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Dumbbell className="w-8 h-8 text-[#FF6B24] mb-2" />
        {title && (
          <span className="font-display text-lg font-bold uppercase tracking-wide text-white">
            {title}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
