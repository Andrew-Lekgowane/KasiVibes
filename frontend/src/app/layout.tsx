import type { Metadata } from 'next'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/context/AuthContext'
import { NotificationManager } from '@/components/notifications/NotificationManager'
import 'leaflet/dist/leaflet.css'
import './globals.css'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'KasiVibes — Local Marketplace & Delivery',
  description: 'Order local essentials, connect with nearby suppliers, and track deliveries in your community.',
  manifest: '/manifest.webmanifest',
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    title: 'KasiVibes — Local Marketplace & Delivery',
    description: 'Order local essentials, connect with nearby suppliers, and track deliveries in your community.',
    siteName: 'KasiVibes',
    images: [
      {
        url: '/icon.svg',
        width: 1200,
        height: 630,
        alt: 'KasiVibes local marketplace',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KasiVibes — Local Marketplace & Delivery',
    description: 'Order local essentials, connect with nearby suppliers, and track deliveries in your community.',
    images: ['/icon.svg'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased bg-water-surface text-navy-950">
        <AuthProvider>
          {children}
          <NotificationManager />
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: { borderRadius: '10px', fontSize: '14px' },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  )
}
