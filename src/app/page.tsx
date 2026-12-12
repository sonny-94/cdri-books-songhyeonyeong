import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">CERTICOS BOOKS</h1>
      <Link href="/todos" className="underline">
        예제: 할 일 목록
      </Link>
      <Link href="/me" className="underline">
        예제: 내 정보(인증 API)
      </Link>
    </main>
  )
}
