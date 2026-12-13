'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { lastSearchStore } from '@/features/search-books'
import { useStorageStore } from '@/shared/hooks/use-storage-store'
import { cn } from '@/shared/lib/cn'

const NAV = [
  { href: '/', label: '도서 검색' },
  { href: '/wishlist', label: '내가 찜한 책' },
] as const

/**
 * 상단 헤더. 현재 화면의 메뉴에 밑줄을 긋는다.
 * "도서 검색" 메뉴는 마지막 검색 주소로 간다(탭을 옮기거나 새로고침해도 검색 유지, sessionStorage). 로고는 빈 검색 화면(`/`)으로 간다.
 */
export function AppHeader() {
  const pathname = usePathname()
  const lastSearchHref = useStorageStore(lastSearchStore)

  return (
    <header className="min-h-header flex flex-wrap items-center justify-between gap-x-10 gap-y-3 px-5 pt-3 pb-5 md:px-10 xl:justify-start xl:gap-x-[400px] xl:px-40">
      <Link href="/" className="typo-title1 text-fg-primary">
        CERTICOS BOOKS
      </Link>
      <nav aria-label="주 메뉴">
        <ul className="flex gap-8 md:gap-14">
          {NAV.map(({ href, label }) => {
            const current = pathname === href
            return (
              <li key={href}>
                <Link
                  href={href === '/' ? lastSearchHref : href}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'typo-body1 text-fg-primary border-b pb-1.5',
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
