import type { MetadataRoute } from 'next';

/** Lets players add the app to their home screen, which iPhones need for notifications. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Parlay of Princes',
    short_name: 'Princes',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#141415',
    theme_color: '#141415',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
