import { useState } from 'react';
import { Cpu } from 'lucide-react';
import { safeHttpUrl } from '../lib/format';

interface HardwareImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
}

export function HardwareImage({
  src,
  alt,
  className = '',
  imgClassName = 'object-cover',
}: HardwareImageProps) {
  const [failed, setFailed] = useState(false);
  const safeSrc = safeHttpUrl(src);

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#141923] text-[#8A93A5] ${className}`}
        aria-label={alt}
      >
        <Cpu className="w-8 h-8 mb-2 opacity-60" strokeWidth={1.5} />
        <span className="text-xs px-3 text-center line-clamp-2 opacity-80">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#141923] ${className}`}>
      <img
        src={safeSrc}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full ${imgClassName}`}
      />
    </div>
  );
}
