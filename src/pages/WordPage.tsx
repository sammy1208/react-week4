import { useEffect, useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { CollectionNav, cpPath, Heart, normalize, useFilters } from "../components/CollectionTools";
import { useWordDataset } from "../hooks/useWordDataset";
import { useBookshelf } from "../hooks/useBookshelf";
import { fetchCatalog } from "../api/catalog";

type RecordPath = { path: string };

export default function WordPage() {
  const { id } = useParams();
  const location = useLocation();
  const { words, loading, error, retry } = useWordDataset();
  const word = words.find(w => w.id === id);
  const { bookmarks, finished } = useBookshelf();
  const [entries, setEntries] = useState<RecordPath[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { get, set, reset } = useFilters();
  useEffect(() => {
    let active = true;
    setFailed(false);
    fetchCatalog<RecordPath[]>("data/library-index.json")
      .then(data => { if (active) setEntries(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  if (error || failed) return <main className="collection"><p role="alert">無法載入分類。
    <button onClick={error ? retry : () => setAttempt(n => n + 1)}>重試</button></p></main>;
  if (loading || !entries) return <main className="collection" role="status">分類載入中…</main>;
  if (!word) return <main className="collection">找不到分類。<Link to="/">返回首頁</Link></main>;

  const done = new Set(finished);
  const all = word.wordTitle.map((item, i) => {
    const path = cpPath(item.cpKey ?? "");
    const articles = item.cpKey ? entries.filter(e => e.path.startsWith(path + "/")) : [];
    const count = articles.length;
    const art = item.art ?? (count ? ["quill","feather","wheat"][i % 3] : i % 2 ? "moon" : "cat");
    return { ...item, art, path, count, read: articles.filter(e => done.has(e.path)).length };
  });
  const cards = all.filter(c => normalize(c.name).includes(normalize(get("q"))) &&
    (!get("saved") || bookmarks.includes(c.path)));
  cards.sort((a,b) => get("sort") === "name" ? a.name.localeCompare(b.name,"zh-Hant")
    : get("sort") === "read" ? b.read - a.read : b.count - a.count);

  return <main className="collection"><section>
    <CollectionNav word={word} />
    <h1>{word.wordName}</h1>
    <p className="collection-count" role="status">{cards.length} 個分類　·　{cards.reduce((n,c) => n + c.count,0)} 篇文章</p>
    <div className="collection-tools">
      <input type="search" aria-label="搜尋配對或角色" placeholder="搜尋配對或角色" value={get("q")} onChange={e => set("q", e.target.value)} />
      <button aria-pressed={!!get("saved")} onClick={() => set("saved",get("saved") ? "" : "1")}>
        {get("saved") ? "♥" : "♡"} 只看收藏
      </button>
      <select aria-label="排序" value={get("sort")} onChange={e => set("sort",e.target.value)}>
        <option value="">文章數量 ↓</option><option value="name">分類名稱</option><option value="read">已讀篇數 ↓</option>
      </select>
    </div>
    <ul className="index-grid">
      {cards.map(c => <li key={c.name} style={{backgroundImage: "url(" + import.meta.env.BASE_URL + "img/private/" + c.art + ".webp)"}}>
        {c.count ? <>
          <Link to={c.path} state={{ categorySearch: location.search }}>
            <h2>{c.name}</h2><span>{c.count} 篇</span>
            <small>已讀 {c.read} / {c.count}</small>
            <progress aria-label={c.name + " 已讀篇數"} value={c.read} max={c.count} />
          </Link>
          <Heart path={c.path} title={c.name} />
        </> : <div><h2>{c.name}</h2>尚未上架</div>}
      </li>)}
    </ul>
    {!cards.length && <p className="collection-count">沒有符合條件的分類。 <button onClick={reset}>清除篩選</button></p>}
    <div className="collection-end" aria-hidden="true">✦</div>
  </section></main>;
}
