import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  SOCIAL_PLATFORMS,
  isConfiguredSocialUrl,
  type SocialPlatformId,
} from '../lib/socialLinks';
import { useApp } from '../contexts/AppContext';
import { CV_SPRING } from './motion/MotionPrimitives';

function SocialIcon({ id, className }: { id: SocialPlatformId; className: string }) {
  switch (id) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.366.062 2.633.334 3.608 1.308.975.975 1.246 2.242 1.308 3.608.058 1.266.07 1.646.07 4.85s-.012 3.584-.07 4.85c-.062 1.366-.333 2.633-1.308 3.608-.975.975-2.242 1.246-3.608 1.308-1.266.058-1.646.07-4.85.07s-3.584-.012-4.85-.07c-1.366-.062-2.633-.333-3.608-1.308-.975-.975-1.246-2.242-1.308-3.608C2.175 15.584 2.163 15.204 2.163 12s.012-3.584.07-4.85c.062-1.366.333-2.633 1.308-3.608.975-.975 2.242-1.246 3.608-1.308C8.416 2.175 8.796 2.163 12 2.163m0-2.163C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.02 10.125 11.927v-8.437H7.078v-3.49h3.047V9.413c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.093 24 18.099 24 12.073z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.91c0 2.1.55 4.15 1.59 5.96L.05 24l6.28-1.65a11.9 11.9 0 0 0 5.73 1.46h.01c6.57 0 11.91-5.34 11.91-11.91 0-3.18-1.24-6.17-3.46-8.42zM12.07 21.8h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.63-.24-.37a9.86 9.86 0 0 1-1.51-5.27c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 6.99 2.9a9.84 9.84 0 0 1 2.9 7c0 5.45-4.44 9.87-9.9 9.87zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.88.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35z" />
        </svg>
      );
  }
}

interface SocialLinksProps {
  size?: 'sm' | 'md';
  showLabels?: boolean;
  className?: string;
  align?: 'start' | 'center';
}

export function SocialLinks({
  size = 'sm',
  showLabels = false,
  className = '',
  align = 'start',
}: SocialLinksProps) {
  const { toast } = useApp();
  const reduced = useReducedMotion();

  const iconBoxSize = showLabels
    ? size === 'md'
      ? 'h-9 px-3 gap-2'
      : 'h-8 px-2.5 gap-1.5'
    : size === 'md'
    ? 'w-10 h-10'
    : 'w-9 h-9';

  const iconSize = size === 'md' ? 'w-4 h-4' : 'w-[15px] h-[15px]';

  return (
    <nav
      aria-label="CoreVault social media links"
      className={`flex flex-wrap items-center gap-2 ${
        align === 'center' ? 'justify-center' : 'justify-start'
      } ${className}`}
    >
      {SOCIAL_PLATFORMS.map((platform) => {
        const configured = isConfiguredSocialUrl(platform.url);
        const sharedClass = `cv-focus inline-flex items-center justify-center rounded-md border border-[#232A38] bg-[#11151D] transition-colors duration-200 ${iconBoxSize} ${platform.hoverClass} ${
          configured ? 'text-[#C5CBD5]' : 'text-[#8A93A5]'
        }`;

        if (configured) {
          return (
            <motion.a
              key={platform.id}
              href={platform.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${platform.ariaLabel} (opens in a new tab)`}
              title={platform.name}
              whileHover={reduced ? undefined : { y: -2, scale: 1.07 }}
              whileTap={reduced ? undefined : { scale: 0.94 }}
              transition={CV_SPRING}
              className={sharedClass}
            >
              <SocialIcon id={platform.id} className={`${iconSize} shrink-0`} />
              {showLabels && <span className="text-xs font-medium">{platform.name}</span>}
            </motion.a>
          );
        }

        return (
          <motion.button
            key={platform.id}
            type="button"
            aria-label={`${platform.name} link coming soon`}
            aria-disabled="true"
            title={`${platform.name} — URL not configured yet`}
            data-placeholder-url={platform.url}
            onClick={() => toast(platform.placeholderNote, 'info')}
            whileHover={reduced ? undefined : { y: -2, scale: 1.05 }}
            whileTap={reduced ? undefined : { scale: 0.94 }}
            transition={CV_SPRING}
            className={`${sharedClass} cursor-not-allowed`}
          >
            <SocialIcon id={platform.id} className={`${iconSize} shrink-0`} />
            {showLabels && <span className="text-xs font-medium">{platform.name}</span>}
          </motion.button>
        );
      })}
    </nav>
  );
}
