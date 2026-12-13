import './globals.css'

import type { Metadata } from 'next'
import { Noto_Sans_KR } from 'next/font/google'

import { AppProviders } from '@/shared/providers/AppProviders'
import { AppHeader } from '@/widgets/app-header'

// 피그마 타이포그래피 폰트. design-tokens/theme.css 의 --font-sans 가 이 변수를 쓴다.
const notoSansKr = Noto_Sans_KR({
  subsets: ['latin'],
  weight: ['300', '500', '700'],
  variable: '--font-noto-sans-kr',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'CERTICOS BOOKS',
  description: '카카오 책 검색 API 로 책을 찾고 찜하는 도서 검색 서비스',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko" className={notoSansKr.variable}>
      <body className="min-h-full">
        <AppProviders>
          <AppHeader />
          {children}
        </AppProviders>
      </body>
    </html>
  )
}
