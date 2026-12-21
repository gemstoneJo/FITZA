import SearchResults from "./SearchResults";

type SearchPageProps = {
  searchParams: Promise<{
    q?: string;
  }>;
};

export const instant = false;

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = "" } = await searchParams;

  return <SearchResults initialQuery={q} />;
}
