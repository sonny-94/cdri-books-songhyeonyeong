'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/shared/lib/cn'

const NAV = [
  { href: '/', label: '도서 검색' },
  { href: '/wishlist', label: '내가 찜한 책' },
] as const

/** 상단 헤더. 현재 화면의 메뉴에 밑줄을 긋는다. */
export function AppHeader() {
  const pathname = usePathname()

  return (
    <header className="h-header relative flex items-center px-40">
      <Link href="/" className="typo-title1 text-black">
        CERTICOS BOOKS
      </Link>
      <nav aria-label="주 메뉴" className="absolute left-1/2 -translate-x-1/2">
        <ul className="flex gap-14">
          {NAV.map(({ href, label }) => {
            const current = pathname === href
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'typo-body1 text-fg-primary border-b pb-1',
                    current ? 'border-primary' : 'border-transparent',
                  )}
                >
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </header>
  )
}
