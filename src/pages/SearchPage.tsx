import { useEffect, useState } from "react";
import { PageHeader } from "../components/ui";
import { SearchResults } from "../components/SearchResults";
import { setQuery, useRoute } from "../lib/router";
import Icon from "../components/Icon";

export default function SearchPage() {
  const route = useRoute();
  const initial = route.query.get("q") || "";
  const [q, setQ] = useState(initial);
  useEffect(() => { setQ(route.query.get("q") || ""); }, [route.query]);
  return (
    <div>
      <PageHeader kicker="Search" title="Search the whole library" sub="Topic pages are shown first, then news, schemes, chapters, recall questions and individual facts." />
      <form role="search" className="relative mb-6 max-w-2xl" onSubmit={(e) => e.preventDefault()}>
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setQuery("q", e.target.value || null); }} placeholder="Try: repo rate, NPCI, Rs 5,070, Tropic of Cancer" aria-label="Search" className="min-h-12 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-3 text-base outline-none focus:border-accent" />
      </form>
      <div className="max-w-3xl"><SearchResults q={q} /></div>
    </div>
  );
}
