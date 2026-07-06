import type { Metadata } from 'next'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/context/AuthContext'
import { NotificationManager } from '@/components/notifications/NotificationManager'
import 'leaflet/dist/leaflet.css'
import './globals.css'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: 'WaterDrops — Water Delivered Easy',
  description: 'Order, deliver, and track fresh water locally.',
  manifest: '/manifest.webmanifest',
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    title: 'WaterDrops — Water Delivered Easy',
    description: 'Order, deliver, and track fresh water locally.',
    siteName: 'WaterDrops',
    images: [
      {
        url: '/brand/waterdrops-poster.png',
        width: 1200,
        height: 630,
        alt: 'WaterDrops water delivery',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WaterDrops — Water Delivered Easy',
    description: 'Order, deliver, and track fresh water locally.',
    images: ['/brand/waterdrops-poster.png'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased bg-water-50 text-navy-950">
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
