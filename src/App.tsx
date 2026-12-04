import { useEffect } from "react";
import { ModelProvider, useModel } from "./lib/useModel";
import { Shell } from "./components/Shell";
import { useRoute, useScrollReset } from "./lib/router";
import { useApplySettings } from "./lib/view";
import Home from "./pages/Home";
import Daily from "./pages/Daily";
import Monthly from "./pages/Monthly";
import Topics from "./pages/Topics";
import TopicPage from "./pages/Topic";
import ArticlePage from "./pages/Article";
import SectionPage from "./pages/Section";
import Static from "./pages/Static";
import Banking from "./pages/Banking";
import Revision from "./pages/Revision";
import Bookmarks from "./pages/Bookmarks";
import Manage from "./pages/Manage";
import SearchPage from "./pages/SearchPage";
import { Empty, A } from "./components/ui";

const TITLES: Record<string, string> = { "": "Home", daily: "Daily Current Affairs", monthly: "Monthly Current Affairs", topics: "Important Topics", static: "Static General Awareness", banking: "Banking Awareness", revision: "Revision Library", bookmarks: "Bookmarks", manage: "Content Manager", search: "Search" };

function Router() {
  const route = useRoute();
  const m = useModel();
  const [p0, p1] = route.path;
  useScrollReset(route.path.join("/"));
  useEffect(() => {
    let t = TITLES[p0 || ""] || "GA Mains Desk";
    if (p0 === "article" && p1) t = m.articleMap.get(p1)?.title || t;
    if (p0 === "topic" && p1) t = m.topicMap.get(p1)?.name || t;
    if (p0 === "section" && p1) t = m.sectionMap.get(p1)?.title || t;
    document.title = `${t} · GA Mains Desk`;
  }, [route.raw, m, p0, p1]);
  switch (p0) {
    case undefined: return <Home />;
    case "daily": return <Daily />;
    case "monthly": return <Monthly />;
    case "topics": return <Topics />;
    case "topic": return <TopicPage id={p1} key={p1} />;
    case "article": return <ArticlePage id={p1} key={p1} />;
    case "section": return <SectionPage id={p1} key={p1} />;
    case "static": return <Static />;
    case "banking": return <Banking />;
    case "revision": return <Revision />;
    case "bookmarks": return <Bookmarks />;
    case "manage": return <Manage />;
    case "search": return <SearchPage />;
    default: return <Empty title="Page not found" icon="search"><A to="/" className="topic-link">Back to Home</A></Empty>;
  }
}

export default function App() {
  useApplySettings();
  return (
    <ModelProvider>
      <Shell><Router /></Shell>
    </ModelProvider>
  );
}
