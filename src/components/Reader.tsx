import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import type { SeriesStory } from "../types/series";
import { useReadingPosition } from "../hooks/useReadingPosition";
import { useBookshelf, setPreferences, toggleBookmark, toggleList, saveProgress } from "../hooks/useBookshelf";
import { clearStoredPassword } from "../security/passwordSession";
import MarkdownRenderer from "./MarkdownRenderer";
import "../assets/pages/reader.scss";

const Body = memo(MarkdownRenderer);
const themes = ["forest", "night", "paper", "slate"];
const choices = [
  ["line", "行距", "緊湊", "舒適", "寬鬆"],
  ["space", "段落間距", "小", "中", "大"],
  ["width", "正文寬度", "窄", "標準", "寬"],
  ["font", "字體", "明體", "黑體"],
];
type Props = {
  path: string; title: string; content: string; back: string; label: string;
  story?: SeriesStory; chapterId?: string; children?: ReactNode;
};

export default function Reader({ path, title, content, back, label, story, chapterId, children }: Props) {
  const shelf = useBookshelf();
  const { preferences: prefs, finished, bookmarks } = shelf;
  const set = (key: string, n: number) => setPreferences({ ...prefs, [key]: n });
  const theme = themes[prefs.theme] ?? (story?.volumes ? "night" : "forest");
  const size = prefs.size >= 16 && prefs.size <= 32 ? prefs.size : 20;
  const location = useLocation();
  const navigation = useNavigationType();
  const fromStart = navigation !== "POP" && location.state?.fromStart === true;
  const article = useReadingPosition("readingPosition:" + path.replace(/^\/series\//, ""), fromStart);
  const [panel, setPanel] = useState<"toc" | "settings" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [hidden, hide] = useState(false);
  const [query, search] = useState("");
  const [percent, showPercent] = useState(0);
  const [expanded, expand] = useState(false);
  const chapters = story?.chapters.filter(c => c.status === "published" && c.contentPath) ?? [];
  const current = chapters.findIndex(c => c.id === chapterId);
  const base = path.slice(0, path.lastIndexOf("/"));
  const groups = story?.volumes ?? [{ start: 0, end: Infinity, label, title: "" }];
  const groupOf = (id: string) => groups.find(v => +id >= v.start && +id <= v.end);
  const volume = chapterId ? groupOf(chapterId) : null;
  const marked = bookmarks.includes(path);
  const complete = finished.includes(path);
  const mask = prefs.mask === 1;
  const [headings, setHeadings] = useState<Element[]>([]);

  useEffect(() => {
    if (!story) setHeadings(Array.from(article.current?.querySelectorAll("h1,h2,h3") ?? []));
  }, [story, article]);

  useEffect(() => {
    const node = article.current;
    if (!node) return;
    let last = window.scrollY;
    let value = 0;
    let timer = 0;
    let moved = false;
    function save() {
      if (moved) saveProgress(path, value);
      moved = false;
    }
    function measure() {
      const rect = node!.getBoundingClientRect();
      const distance = rect.height - window.innerHeight + 110;
      value = distance > 0 ? Math.max(0, Math.min(100, Math.round((56 - rect.top) * 100 / distance))) : 100;
      showPercent(value);
    }
    function scroll() {
      measure();
      moved = true;
      if (Math.abs(window.scrollY - last) > 24 || window.scrollY < 10) {
        hide(window.scrollY > last && window.scrollY > 140 && value < 100);
        last = window.scrollY;
      }
      clearTimeout(timer);
      timer = window.setTimeout(save, 200);
    }
    if (fromStart) saveProgress(path, 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pagehide", save);
      clearTimeout(timer);
      save();
    };
  }, [path, article, fromStart]);

  useEffect(() => {
    if (!panel) return;
    const el = dialog.current!;
    el.showModal();
    el.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
    return () => el.close();
  }, [panel]);

  useEffect(() => {
    const change = () => expand(Boolean(document.fullscreenElement));
    change();
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  function adjacent(i: number) {
    const c = chapters[i];
    if (!c) return <span />;
    const next = i > current;
    const target = groupOf(c.id);
    const text = target && target !== volume ? target.label : next ? "下一章" : "上一章";
    return <Link to={base + "/" + c.id} state={{ fromStart: true }}>
      {next ? text + " →" : "← " + text}
      <small>{c.id}　{mask && !finished.includes(base + "/" + c.id) ? "" : c.title}</small>
    </Link>;
  }

  function close() { setPanel(null); search(""); }
  const style = {
    "--size": size + "px", "--line": [1.6,1.9,2.2][prefs.line] ?? 1.9,
    "--space": [.55,1,1.6][prefs.space] ?? 1,
    "--measure": [28,36,44][prefs.width] ?? 36,
    "--face": prefs.font === 1 ? '"Noto Sans TC", sans-serif' : "var(--font-family-serif)"
  } as CSSProperties;
  const term = query.trim().toLowerCase();
  const chapterGroups = groups.map(v => ({ v, items: chapters.filter(c =>
    groupOf(c.id) === v && (c.id.includes(term) ||
      ((!mask || c.id === chapterId || finished.includes(base + "/" + c.id)) && c.title.toLowerCase().includes(term)))) }))
    .filter(g => g.items.length);
  const matches = headings.filter(h => h.textContent?.toLowerCase().includes(term));

  return <main className={"reader " + theme + (hidden ? " quiet" : "")} style={style}>
    <header className="reading-bar" onFocus={() => hide(false)}>
      <Link to={back}>←　{label}</Link>
      <Link to="/" className="reader-cat" aria-label="書庫首頁"><img src={import.meta.env.BASE_URL + "img/favicon.png"} alt="" /></Link>
      <div>
        <button onClick={() => setPanel("toc")} aria-label="章節目錄">☷ <span>目錄</span></button>
        <button aria-label="收藏" aria-pressed={marked} onClick={() => toggleBookmark(path)}>{marked ? "★" : "☆"}</button>
        <button aria-label="閱讀設定" onClick={() => setPanel("settings")}>Aa</button>
        {document.fullscreenEnabled && <button aria-label="全螢幕" aria-pressed={expanded} onClick={async () => {
          try { if (expanded) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
          catch { window.alert("此瀏覽器目前無法切換全螢幕。"); }
        }}>⛶</button>}
      </div>
      <progress value={percent} max="100" aria-label="本篇進度" />
    </header>
    <article onClick={e => {
      if (!(e.target as Element).closest("a,button,input,summary") && !window.getSelection()?.toString()) hide(!hidden);
    }}>
      <header>
        {chapterId && <p>{story?.volumes && volume ? volume.label + "　" + volume.title : label}</p>}
        <h1>{chapterId && <span>{chapterId}　</span>}{title}</h1>
        <div aria-hidden="true">✦</div>
        {children}
      </header>
      <div className="reader-text" ref={article}><Body content={content} /></div>
      <button className="mark-done" aria-pressed={complete} onClick={() => toggleList("finished",path)}>
        {complete ? "✓ 已讀完" : "標記已讀完"}
      </button>
      <nav aria-label="篇末導覽">
        {adjacent(current - 1)}
        <Link to={back}>{story ? "章節目錄" : "返回書單"}</Link>
        {adjacent(current + 1)}
      </nav>
    </article>
    <footer className="reading-status">
      {story && <span>{chapterId} / {String(chapters.length).padStart(3,"0")}</span>}
      <button onClick={() => { hide(false); window.scrollTo(0,0); }}>回到章首 ↑</button>
      <span>{percent}%</span>
    </footer>
    {panel && <dialog ref={dialog} className={"reader-panel " + panel} aria-label={panel === "toc" ? "章節目錄" : "閱讀設定"}
      onCancel={close} onClick={e => { if (e.target === dialog.current) close(); }}>
      <div>
        <header><h2>{panel === "toc" ? "章節目錄" : "閱讀設定"}</h2><button aria-label="關閉" onClick={close}>×</button></header>
        {panel === "settings" ? <>
          <h3>閱讀主題</h3>
          <div className="theme-options">{["墨綠","午夜","羊皮紙","深灰"].map((name,i) =>
            <button key={name} className={themes[i]} aria-pressed={theme === themes[i]} onClick={() => set("theme",i)}>
              <span>Aa</span>{name}</button>)}</div>
          <label>文字大小　{size} px<input type="range" min="16" max="32" value={size} onChange={e => set("size",+e.target.value)} /></label>
          {choices.map(([key,name,...options]) => <div className="reader-choice" key={key}>
            <span>{name}</span>{options.map((option,i) => <button key={option}
              aria-pressed={(prefs[key] ?? (key === "font" ? 0 : 1)) === i}
              onClick={() => set(key,i)}>{option}</button>)}
          </div>)}
          <button className="reset-reader" onClick={() => setPreferences({mask: prefs.mask ?? 0})}>恢復預設設定</button>
          <button className="reset-reader" onClick={clearStoredPassword}>鎖定書庫</button>
        </> : <>
          <h3>{label}</h3>
          <input type="search" aria-label="搜尋章節" placeholder="搜尋章號或章名" value={query} onChange={e => search(e.target.value)} />
          {story ? chapterGroups.map(({v,items}) =>
            <details key={v.start} open={Boolean(term) || volume === v}>
              <summary>{v.label}　{v.title} <small>{items.length} 章</small></summary>
              {items.map(c => {
                const to = base + "/" + c.id;
                const done = finished.includes(to);
                return <Link key={to} to={to} aria-current={to === path ? "page" : undefined} onClick={close}>
                  <span>{c.id}</span>{mask && !done && to !== path ? "未讀章節" : c.title}
                  <small>{to === path ? "閱讀中" : done ? "✓" : ""}</small>
                </Link>;
              })}
            </details>) : matches.map((h,i) => <button className="reader-heading" key={i} onClick={() => {
              close(); requestAnimationFrame(() => h.scrollIntoView());
            }}>{h.textContent}</button>)}
          {!(story ? chapterGroups.length : matches.length) && <p>{term ? "沒有符合的章節" : "本篇沒有分節"}</p>}
          <Link className="reset-reader" to="/shelf">我的書架</Link>
          <Link className="reset-reader" to="/">返回書庫</Link>
          {story && <label className="mask-control">隱藏未讀章名 <input type="checkbox" checked={mask} onChange={e => set("mask",+e.target.checked)} /></label>}
        </>}
      </div>
    </dialog>}
  </main>;
}
