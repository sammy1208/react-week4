import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { clearHistory, exportShelf, importShelf, removeVisit, toggleBookmark, toggleList, useBookshelf } from "../hooks/useBookshelf";
import "../assets/pages/personalShelf.scss";

export type Entry = { path: string; title: string; detail: string; tags: string[]; cover: string; collection: string; category?: boolean };
const tabs = { reading: "閱讀中", saved: "我的收藏", later: "待讀清單", finished: "已讀完", history: "閱讀紀錄" };

function Cover({ item }: { item: Entry }) {
  return <div className="personal-cover" aria-hidden="true">
    <img src={import.meta.env.BASE_URL + "img/shelf/" + item.cover + ".webp"} alt="" />
    <span>{item.collection}</span>
  </div>;
}

export default function PersonalShelf({ entries }: { entries: Entry[] }) {
  const [params] = useSearchParams();
  const selected = params.get("tab") ?? "reading";
  const [grid, setGrid] = useState(true);
  const [sort, setSort] = useState("latest");
  const [notice, setNotice] = useState("");
  const [limit, setLimit] = useState(20);
  const file = useRef<HTMLInputElement>(null);
  const { recent, bookmarks, later, finished, progress } = useBookshelf();
  const byPath = new Map(entries.map(e => [e.path, e]));
  const visits = recent.map(v => v.path);
  const paths = {
    reading: visits.filter(p => !finished.includes(p)),
    saved: bookmarks, later, finished, history: visits,
  };
  const tab = Object.hasOwn(paths, selected) ? selected as keyof typeof paths : "reading";
  const rows = paths[tab].map(path => byPath.get(path)).filter((e): e is Entry => Boolean(e));
  if (sort === "title") rows.sort((a,b) => a.title.localeCompare(b.title, "zh-Hant"));
  if (sort === "progress") rows.sort((a,b) => (progress[b.path] ?? 0) - (progress[a.path] ?? 0));
  const resume = paths.reading.map(p => byPath.get(p)).find(Boolean);
  const percent = resume && progress[resume.path];

  return <main className="personal"><section>
    <h1>我的書架</h1>
    {resume && <div className={"resume-card " + resume.cover}>
      <Cover item={resume}/>
      <div>
        <small>繼續閱讀</small>
        <h2>{resume.collection}</h2>
        <p>{resume.detail.replace(resume.collection + " · ", "")}</p>
        <p>{resume.title}</p>
        {percent !== undefined && <div><progress max={100} value={percent}/>　{percent}%</div>}
      </div>
      <Link to={resume.path}>繼續閱讀 →</Link>
    </div>}
    <nav aria-label="個人書架">
      {Object.entries(tabs).map(([id,name]) => <Link to={"/shelf?tab=" + id} key={id} onClick={() => setLimit(20)}
        aria-current={id === tab ? "page" : undefined}>{name}</Link>)}
    </nav>
    <div className="personal-tools">
      <span>共 {rows.length} 筆</span>
      <select aria-label="排序" value={sort} onChange={e => setSort(e.target.value)}>
        <option value="latest">{tab === "saved" ? "最近收藏" : "最新優先"}</option>
        <option value="title">依篇名</option><option value="progress">閱讀進度</option>
      </select>
      <button aria-label="書封檢視" aria-pressed={grid} onClick={() => setGrid(true)}>⊞</button>
      <button aria-label="列表檢視" aria-pressed={!grid} onClick={() => setGrid(false)}>☰</button>
    </div>
    {!rows.length && <div className="personal-empty">
      <p>{tab === "reading" ? "目前沒有閱讀中的文章。" : "這裡還沒有書目。"}</p>
      <Link to="/search">探索書庫 →</Link>
    </div>}
    <ul className={grid ? "personal-grid" : "personal-list"}>
      {rows.slice(0,limit).map(item => {
        const p = item.path;
        const saved = bookmarks.includes(p);
        const done = finished.includes(p);
        return <li key={p}>
          <Link to={p}><Cover item={item}/><div>
            <h3>{item.title}</h3><small>{item.detail}</small>
            {tab === "history" && <small>{new Date(recent.find(v => v.path === p)!.time).toLocaleDateString("zh-TW")}</small>}
            {done ? <small>✓ 已讀完</small> : progress[p] !== undefined && <small>進度 {progress[p]}%</small>}
          </div></Link>
          <button className="ribbon" aria-label={"收藏 " + item.title} aria-pressed={saved} onClick={() => toggleBookmark(p)}>{saved ? "★" : "☆"}</button>
          {!item.category && <div className="personal-actions">
            <button onClick={() => toggleList("later",p)}>{later.includes(p) ? "移出待讀" : "加入待讀"}</button>
            <button onClick={() => toggleList("finished",p)}>{done ? "標為未讀" : "標為已讀"}</button>
            {tab === "history" && <button onClick={() => removeVisit(p)}>移除紀錄</button>}
          </div>}
        </li>;
      })}
    </ul>
    {rows.length > limit && <button onClick={() => setLimit(n => n + 20)}>顯示更多</button>}
    <footer>
      {tab === "history" && recent.length > 0 && <button onClick={() => {
        if (confirm("清除最近閱讀清單？收藏和續讀位置會保留。")) clearHistory();
      }}>清除紀錄</button>}
      <button onClick={() => {
        try { exportShelf(); setNotice("已建立本機書架備份，請妥善保管。"); }
        catch { setNotice("無法匯出，請檢查瀏覽器儲存權限。"); }
      }}>⇩　匯出備份</button>
      <button onClick={() => file.current?.click()}>⇧　匯入備份</button>
      <input hidden type="file" accept=".json" ref={file} onChange={async e => {
        const backup = e.target.files?.[0];
        e.target.value = "";
        if (!backup) return;
        try { if (await importShelf(backup)) setNotice("已合併書架、閱讀進度與偏好。"); }
        catch { setNotice("匯入失敗，請檢查備份格式及儲存空間。"); }
      }}/>
    </footer>
    <p role="status">{notice || "收藏與閱讀進度只儲存在目前的瀏覽器。"}</p>
  </section></main>;
}
