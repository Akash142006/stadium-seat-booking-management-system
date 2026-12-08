import type { Metadata } from 'next';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import './globals.css';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ToastProvider } from '@/components/layout/ToastProvider';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: 'StadiumX | Live Stadium Seat Booking & Arena Command',
  description:
    'Precision interactive stadium seating, real-time seat locks, and instant matchday pass delivery across world-class arenas.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col bg-[#07090d] text-[#f4f7fb] antialiased">
        <a
          href="#main-content"
          className="visually-hidden fixed left-4 top-4 z-[100] rounded-lg bg-[#c4ff0e] px-4 py-2 text-sm font-semibold text-[#07090d] shadow-lg"
        >
          Skip to main content
        </a>
        <AuthProvider>
          <ToastProvider>
            <Navbar />
            <main id="main-content" tabIndex={-1} className="flex-1">
              {children}
            </main>
            <Footer />
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
