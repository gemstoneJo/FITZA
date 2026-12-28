import SearchResults from "./SearchResults";
import { getBadgeRules } from "@/lib/badges";

type SearchPageProps = {
  searchParams: Promise<{
    q?: string;
  }>;
};

export const instant = false;

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = "" } = await searchParams;

  const badgeRules = await getBadgeRules();

  return <SearchResults initialQuery={q} badgeRules={badgeRules} />;
}
