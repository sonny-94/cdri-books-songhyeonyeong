import { BookSearchView } from '@/views/book-search'

export default function BookSearchPage({ searchParams }: PageProps<'/'>) {
  return <BookSearchView searchParams={searchParams} />
}
