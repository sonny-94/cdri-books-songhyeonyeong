import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex flex-col gap-3">
      <h1 className="text-xl font-bold">페이지를 찾을 수 없습니다</h1>
      <Link href="/" className="underline">
        처음으로
      </Link>
    </main>
  )
}
