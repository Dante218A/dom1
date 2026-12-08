import { Analytics } from '@vercel/analytics/next'
import { PageViewTracker } from '@/components/page-view-tracker'
import { Snowfall } from '@/components/snowfall'
import Script from 'next/script'
import { ViewTransition } from 'react'
import type { Metadata, Viewport } from 'next'
import './globals.css'

const SITE_TITLE = 'huge world of design — студія інтер’єру в Одесі'
const SITE_DESCRIPTION =
  'huge world of design — студія інтер’єру з Одеси. Створюємо простори в Україні й працюємо всюди.'
const OG_IMAGE = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'huge world of design — простір, у якому живе затишок',
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://dom1-eight.vercel.app'),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  generator: 'v0.app',
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'huge world of design',
    locale: 'uk_UA',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#3b2a20',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="uk" suppressHydrationWarning>
      <head>
        <Script src="/theme-init.js" strategy="beforeInteractive" />
      </head>
      <body className="antialiased">
        <ViewTransition>{children}</ViewTransition>
        <PageViewTracker />
        <Snowfall />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
