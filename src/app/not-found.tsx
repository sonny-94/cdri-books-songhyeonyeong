import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="content-container flex flex-col items-center gap-4 py-40 text-center">
      <h1 className="typo-title2 text-fg-primary">페이지를 찾을 수 없습니다</h1>
      <Link href="/" className="typo-caption text-primary underline">
        도서 검색으로 돌아가기
      </Link>
    </main>
  )
}
