import type { Metadata, Viewport } from 'next';
import { DM_Serif_Display, Fraunces, Manrope } from 'next/font/google';
import './tailwind.css';

const display = DM_Serif_Display({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-dm-serif', display: 'swap' });
// Customer site display face (the staff screens keep DM Serif Display).
const shopDisplay = Fraunces({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-fraunces', display: 'swap' });
const body = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Bite & Sips', template: '%s | Bite & Sips' },
  description: 'Good food. Good mood. Order for pickup or delivery from Bite & Sips.',
};

export const viewport: Viewport = {
  themeColor: '#292d29',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GH" data-scroll-behavior="smooth" className={`${display.variable} ${shopDisplay.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
