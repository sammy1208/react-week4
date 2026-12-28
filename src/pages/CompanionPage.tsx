import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useWordDataset } from "../hooks/useWordDataset";
import { toggleList, useBookshelf } from "../hooks/useBookshelf";
import { CollectionNav, cpPath, Heart, normalize, useFilters } from "../components/CollectionTools";
import { fetchNovelList } from "../api/novels";
import type { NovelsData } from "../types/theme";

export default function CompanionPage() {
  const { cpId } = useParams();
  const location = useLocation();
  const dataset = useWordDataset();
  const word = dataset.words.find(w => w.wordTitle.some(c => c.cpKey === cpId || c.name === cpId));
  const item = word?.wordTitle.find(c => c.cpKey === cpId || c.name === cpId);
  const key = item?.cpKey;
  const [list, setList] = useState<NovelsData[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { get, set, reset } = useFilters();
  const { progress, finished, recent, later } = useBookshelf();

  useEffect(() => {
    let active = true;
    setFailed(false);
    setList(undefined);
    if (key) fetchNovelList(key)
      .then(data => { if (active) setList(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [key, attempt]);

  if (dataset.error || failed) return <main className="collection"><p role="alert">無法載入書單。
    <button onClick={dataset.error ? dataset.retry : () => setAttempt(n => n + 1)}>重試</button></p></main>;
  if (dataset.loading || (key && !list)) return <main className="collection" role="status">書單載入中…</main>;
  if (!word || !item || !key || !list) return <main className="collection">此分類尚無文章。<Link to="/">返回首頁</Link></main>;

  const base = cpPath(key);
  const authors = [...new Set(list.map(n => n.author).filter(Boolean))].sort((a,b) => a.localeCompare(b,"zh-Hant"));
  const tags = [...new Set(list.flatMap(n => n.tags ?? []))];
  const rank = (tag: string) => dataset.tagOrder.includes(tag) ? dataset.tagOrder.indexOf(tag) : Infinity;
  tags.sort((a,b) => rank(a) - rank(b) || a.localeCompare(b,"zh-Hant"));
  const selected = get("tags").split("|").filter(Boolean);
  const grid = get("view") === "grid";
  const limit = Math.max(12,Number(get("limit")) || 12);
  const rows = list.map(n => {
    const path = base + "/" + encodeURIComponent(n.id);
    const status = finished.includes(path) ? "已讀完" :
      progress[path] !== undefined || recent.some(v => v.path === path) ? "閱讀中" : "未讀";
    return { ...n, path, status, percent: status === "已讀完" ? 100 : progress[path] ?? 0 };
  }).filter(n => normalize(n.title + " " + (n.author ?? "")).includes(normalize(get("q"))) &&
    (!get("author") || n.author === get("author")) && (!get("status") || get("status") === n.status) &&
    selected.every(tag => n.tags?.includes(tag)));
  if (get("sort") === "title") rows.sort((a,b) => a.title.localeCompare(b.title,"zh-Hant"));
  if (get("sort") === "progress") rows.sort((a,b) => b.percent - a.percent);
  const filtered = !!(selected.length || get("author") || get("status") || get("q"));

  return <main className="collection"><section>
    <CollectionNav word={word} name={item.name} />
    <h1>{item.name}<Heart path={base} title={item.name}/></h1>
    <div className="collection-tools">
      <input type="search" placeholder="搜尋篇名或作者" aria-label="搜尋篇名或作者" value={get("q")} onChange={e => set("q",e.target.value)} />
      <select aria-label="作者" value={get("author")} onChange={e => set("author",e.target.value)}>
        <option value="">全部作者</option>{authors.map(a => <option key={a}>{a}</option>)}
      </select>
      <select aria-label="閱讀狀態" value={get("status")} onChange={e => set("status",e.target.value)}>
        <option value="">閱讀狀態</option><option>未讀</option><option>閱讀中</option><option>已讀完</option>
      </select>
    </div>
    <div className="collection-filters">
      <div aria-label="符合全部所選標籤">
        <button aria-pressed={!selected.length} onClick={() => set("tags","")}>全部</button>
        {tags.map(tag => <button key={tag} aria-pressed={selected.includes(tag)} onClick={() =>
          set("tags",(selected.includes(tag) ? selected.filter(t => t !== tag) : [...selected,tag]).join("|"))}>{tag}</button>)}
        {filtered && <button onClick={reset}>清除篩選</button>}
      </div>
      <span role="status">共 {rows.length} 篇</span>
      <select aria-label="排序" value={get("sort")} onChange={e => set("sort",e.target.value)}>
        <option value="">預設排序</option><option value="title">篇名</option><option value="progress">閱讀進度</option>
      </select>
      <button aria-label="卡片模式" aria-pressed={grid} onClick={() => set("view","grid")}>⊞</button>
      <button aria-label="列表模式" aria-pressed={!grid} onClick={() => set("view","")}>☰</button>
    </div>
    {!grid && <div className="novel-columns" aria-hidden="true">
      <span>收藏</span><span>篇名與作者</span><span>標籤</span><span>閱讀進度</span><span>待讀</span>
    </div>}
    <ul className={grid ? "novel-grid" : "novel-list"}>
      {rows.slice(0,limit).map(n => <li key={n.path}>
        <Heart path={n.path} title={n.title}/>
        <Link to={n.path} state={{ listSearch: location.search }}>
          <h2>{n.title.replace(/^【[^】]+】/,"").trim() || n.title}</h2><small>{n.author || "未知作者"}</small>
          {grid && n.description && <p>{n.description}</p>}
        </Link>
        <div className="novel-tags">{n.tags?.map(t => <span key={t}>{t}</span>)}</div>
        <div className="novel-progress">{n.status === "閱讀中"
          ? <>{n.percent}% <progress value={n.percent} max="100" aria-label={n.title + " 閱讀進度"}/></>
          : n.status === "已讀完" ? "✓ 已讀完" : "未讀"}</div>
        <button className="queue-toggle" aria-label={"待讀 " + n.title} aria-pressed={later.includes(n.path)}
          onClick={() => toggleList("later",n.path)}>{later.includes(n.path) ? "✓" : "+"}</button>
      </li>)}
    </ul>
    {rows.length > limit && <button className="more-novels" onClick={() => set("limit",String(limit + 12))}>顯示更多 ⌄</button>}
    {!rows.length && <p className="collection-count">{list.length ? "沒有符合條件的文章。" : "此分類尚無文章上架。"}</p>}
  </section></main>;
}
