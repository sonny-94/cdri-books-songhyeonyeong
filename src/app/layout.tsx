import './globals.css'

import type { Metadata } from 'next'

import { AppProviders } from '@/shared/providers/AppProviders'

export const metadata: Metadata = {
  title: 'App',
  description: 'CERTICOS BOOKS',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko">
      <body className="mx-auto min-h-full max-w-2xl p-6">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
