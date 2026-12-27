import type { Metadata } from 'next';
import { IBM_Plex_Mono, Instrument_Sans, Lora } from 'next/font/google';
import { AuthProvider } from '@/lib/auth-context';
import './globals.css';

const sans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const serif = Lora({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
});

const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'CivicPulse — Every Voice Matters. Every Issue Gets a Voice.',
  description:
    'Global voice-first civic intelligence platform powered by Twilio Voice AI, ConversationRelay, and structured municipal routing.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable}`}>
      <body className="font-sans min-h-screen bg-paper-100 text-ink-950">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
