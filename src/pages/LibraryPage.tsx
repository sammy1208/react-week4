import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchCatalog } from "../api/catalog";
import BookmarkButton from "../components/BookmarkButton";
import { toggleList, useBookshelf } from "../hooks/useBookshelf";
import PersonalShelf, { type Entry } from "../components/PersonalShelf";
import "../assets/pages/library.scss";

const normalize = (text: string) => text.normalize("NFKC").toLocaleLowerCase();

export default function LibraryPage({ mode }: { mode: "search" | "recent" }) {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Entry[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(24);
  const { later, preferences, finished, recent } = useBookshelf();
  const query = params.get("q") ?? "";
  const search = mode === "search";
  useEffect(() => {
    let active = true;
    setStatus("loading");
    fetchCatalog<Entry[]>("data/library-index.json")
      .then(entries => {
        if (!active) return;
        setData(entries);
        setStatus("ready");
      })
      .catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [attempt]);

  const results = useMemo(() => {
    const terms = normalize(query).trim().split(/\s+/);
    return data.map(item => {
      const chapter = item.path.startsWith("/series/") && item.path.split("/").length === 5;
      return preferences.mask && chapter && !finished.includes(item.path) && !recent.some(v => v.path === item.path)
        ? { ...item, title: "未讀章節" } : item;
    }).filter(item => {
      const text = normalize([item.title, item.detail, ...item.tags].join(" "));
      return terms.every(term => text.includes(term));
    });
  }, [data, query, preferences.mask, finished, recent]);

  if (!search && status === "ready") return <PersonalShelf entries={results} />;
  return (
    <main className="library-page">
      <section>
        <h1>{search ? "搜尋書庫" : "我的書架"}</h1>
        {search && (
          <input type="search" value={query} aria-label="搜尋書庫" placeholder="書名、章名、作者、配對或標籤"
            onChange={e => {
              setParams(e.target.value ? { q: e.target.value } : {}, { replace: true });
              setLimit(24);
            }} />
        )}
        {status === "loading" && <p role="status">正在整理書目…</p>}
        {status === "error" && <p role="alert">無法載入書目。
          <button className="book-tool-btn" onClick={() => setAttempt(n => n + 1)}>重試</button></p>}
        {status === "ready" && <>
          <div className="library-info">
            <span role="status">共 {results.length} 筆</span>

          </div>
          {!results.length && <p>找不到符合的書目，試試其他關鍵字。</p>}
          <ul>
            {results.slice(0, limit).map(item => (
              <li key={item.path}>
                <Link to={item.path}>
                  <small>{item.detail}</small>
                  <h2>{item.title}</h2>
                  {search && <small>{item.tags.join("　")}</small>}
                </Link>
                <div className="search-actions">
                  <BookmarkButton path={item.path} />
                  {!item.category && <button className="book-tool-btn" aria-pressed={later.includes(item.path)}
                    onClick={() => toggleList("later",item.path)}>{later.includes(item.path) ? "移出待讀" : "加入待讀"}</button>}
                </div>
              </li>
            ))}
          </ul>
          {results.length > limit && <button className="book-tool-btn" onClick={() => setLimit(n => n + 24)}>顯示更多</button>}
        </>}
      </section>
    </main>
  );
}
