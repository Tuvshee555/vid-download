import type { MetadataRoute } from 'next';

/**
 * Lets phones add MediaDock to the home screen as an app. On Android the installed app also
 * appears in the share sheet: sharing a reel/video link to it opens `/?url=…` (or `?text=…`),
 * which fills the link in and starts checking it.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MediaDock',
    short_name: 'MediaDock',
    description: 'Save YouTube, Instagram, Facebook and TikTok videos as MP4 or MP3.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fafaf9',
    theme_color: '#16a34a',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    share_target: {
      action: '/',
      method: 'GET',
      params: { title: 'title', text: 'text', url: 'url' },
    },
  };
}
