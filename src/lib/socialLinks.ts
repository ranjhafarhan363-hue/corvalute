/**
 * Centralized social media URL configuration for CoreVault.
 *
 * Replace the bracketed placeholder strings with your official profile URLs
 * when ready. No usernames or profile URLs are invented.
 *
 * Once a placeholder is replaced with a valid https:// URL, the corresponding
 * icon automatically becomes an active external link (target="_blank",
 * rel="noopener noreferrer").
 */
export const SOCIAL_MEDIA_URLS = {
  instagram: '[INSTAGRAM_URL]',
  facebook: '[FACEBOOK_URL]',
  tiktok: '[TIKTOK_URL]',
  youtube: '[YOUTUBE_URL]',
  whatsapp: 'https://wa.me/923349851756',
} as const;

export type SocialPlatformId = keyof typeof SOCIAL_MEDIA_URLS;

export interface SocialPlatformConfig {
  id: SocialPlatformId;
  name: string;
  url: string;
  ariaLabel: string;
  placeholderNote: string;
  hoverClass: string;
}

export function isConfiguredSocialUrl(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SOCIAL_PLATFORMS: SocialPlatformConfig[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    url: SOCIAL_MEDIA_URLS.instagram,
    ariaLabel: 'Follow CoreVault on Instagram',
    placeholderNote: 'Instagram link is not configured yet.',
    hoverClass:
      'hover:text-[#E4405F] hover:border-[#E4405F]/50 hover:bg-[#E4405F]/10 focus-visible:text-[#E4405F] focus-visible:border-[#E4405F]/60',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    url: SOCIAL_MEDIA_URLS.facebook,
    ariaLabel: 'Follow CoreVault on Facebook',
    placeholderNote: 'Facebook link is not configured yet.',
    hoverClass:
      'hover:text-[#1877F2] hover:border-[#1877F2]/50 hover:bg-[#1877F2]/10 focus-visible:text-[#1877F2] focus-visible:border-[#1877F2]/60',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    url: SOCIAL_MEDIA_URLS.tiktok,
    ariaLabel: 'Follow CoreVault on TikTok',
    placeholderNote: 'TikTok link is not configured yet.',
    hoverClass:
      'hover:text-white hover:border-white/50 hover:bg-white/10 hover:shadow-[0_0_12px_-3px_rgba(37,244,238,0.45)] focus-visible:text-white focus-visible:border-white/60',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    url: SOCIAL_MEDIA_URLS.youtube,
    ariaLabel: 'Subscribe to CoreVault on YouTube',
    placeholderNote: 'YouTube link is not configured yet.',
    hoverClass:
      'hover:text-[#FF0000] hover:border-[#FF0000]/50 hover:bg-[#FF0000]/10 focus-visible:text-[#FF0000] focus-visible:border-[#FF0000]/60',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    url: SOCIAL_MEDIA_URLS.whatsapp,
    ariaLabel: 'Chat with CoreVault on WhatsApp',
    placeholderNote: 'WhatsApp link is not configured yet.',
    hoverClass:
      'hover:text-[#25D366] hover:border-[#25D366]/55 hover:bg-[#25D366]/12 focus-visible:text-[#25D366] focus-visible:border-[#25D366]/60',
  },
];
