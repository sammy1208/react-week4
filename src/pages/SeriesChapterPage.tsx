import { useEffect, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigationType, useParams } from "react-router-dom";
import { useReadingPosition } from "../hooks/useReadingPosition";
import "../assets/pages/volumeReader.scss";
import { fetchEncryptedNovel } from "../api/novels";
import { fetchSeriesStory } from "../api/series";
import Nav from "../components/Nav";
import MarkdownRenderer from "../components/MarkdownRenderer";
import { clearStoredPassword, getStoredPassword } from "../security/passwordSession";
import { SeriesChapter, SeriesStory } from "../types/series";
import { decryptContent, NovelDecryptionError } from "../utils/decrypt";

export default function SeriesChapterPage() {
  const { seriesId = "", storyId = "", chapterId = "" } = useParams();
  const seriesPath = `/series/${seriesId}`;
  const storyPath = `${seriesPath}/${storyId}`;
  const [story, setStory] = useState<SeriesStory | null>(null);
  const [chapters, setChapters] = useState<SeriesChapter[]>([]);
  const [chapter, setChapter] = useState<SeriesChapter | null>(null);
  const [content, setContent] = useState("");
  const [readerScale, setReaderScale] = useState(1);
  const [error, setError] = useState("");
  const [loadingStage, setLoadingStage] = useState("正在讀取章節目錄…");
  const [attempt, setAttempt] = useState(0);
  const location = useLocation();
  const navigation = useNavigationType();
  const volumes = story?.volumes;
  const volumeOf = (id: string) => volumes?.find(v => +id >= v.start && +id <= v.end);
  const volume = volumeOf(chapterId);
  const article = useReadingPosition(
    volume && content && chapter?.id === chapterId && story?.id === storyId && story.seriesId === seriesId
      ? `readingPosition:${seriesId}/${storyId}/${chapterId}` : null,
    navigation !== "POP" && location.state?.fromStart === true
  );
  const directory = volume ? storyPath + "?chapter=" + chapterId : storyPath;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStory(null);
    setChapters([]);
    setChapter(null);
    setContent("");
    setError("");
    setLoadingStage("正在讀取章節目錄…");

    async function loadChapter() {
      try {
        const story = await fetchSeriesStory(seriesId, storyId, controller.signal);
        if (!active) return;
        setStory(story);
        const available = story.chapters.filter((item) => item.status === "published" && item.contentPath);
        const selected = available.find((item) => item.id === chapterId);
        if (!selected?.contentPath) {
          throw new Error("這一章尚未上架或已移動，請返回章節目錄。");
        }
        setChapter(selected);

        const password = getStoredPassword();
        if (!password) {
          clearStoredPassword();
          return;
        }

        setLoadingStage("正在下載正文…");
        const encrypted = await fetchEncryptedNovel({
          id: `${story.id}-${selected.id}`,
          contentPath: selected.contentPath,
        }, controller.signal);
        if (!active) return;
        setLoadingStage("正在解密正文…");
        const text = await decryptContent(encrypted, password, controller.signal);
        if (!active) return;
        setChapters(available);
        setChapter(selected);
        setContent(text);
        if (story.volumes) {
          try {
            localStorage.setItem(`lastChapter:${seriesId}/${storyId}`, selected.id);
          } catch { /* Reading still works when storage is disabled. */ }
        }
        setLoadingStage("");
      } catch (reason) {
        if (!active) return;
        if (reason instanceof NovelDecryptionError) {
          clearStoredPassword();
          return;
        }
        setLoadingStage("");
        setError(reason instanceof Error ? reason.message : "章節載入失敗，請重試。");
      }
    }

    loadChapter();
    return () => {
      active = false;
      controller.abort();
    };
  }, [seriesId, storyId, chapterId, attempt]);

  const chapterIndex = chapters.findIndex((item) => item.id === chapterId);
  const previous = chapterIndex > 0 ? chapters[chapterIndex - 1] : null;
  const next = chapterIndex >= 0 ? chapters[chapterIndex + 1] : null;
  function adjacentLink(target: SeriesChapter | null, forward: boolean) {
    if (!target) return <span />;
    const destination = volumeOf(target.id);
    const crossing = destination && destination !== volume;
    const label = crossing ? destination.label : forward ? "下一章" : "上一章";
    return (
      <Link to={storyPath + "/" + target.id} state={{ fromStart: true }}>
        {forward ? label + " →" : "← " + label}
        {volume && <small>{target.id}　{target.title}</small>}
      </Link>
    );
  }

  return (
    <main className={`book-section aurelis-chapter-page${volumes ? " volume-reader" : ""}`}>
      <Nav
        variant="cp"
        items={[
          { label: "書庫首頁", icon: "home", to: "/" },
          { label: story?.seriesTitle ?? "系列", to: story?.volumes ? undefined : seriesPath },
          { label: story?.title ?? "作品", to: directory },
          { label: chapter ? `第 ${chapter.id} 章` : "章節", current: true },
        ]}
      />

      <article className="book-reader" style={{ "--book-reader-scale": readerScale } as CSSProperties}>
        <div className="book-reader__tools">
          {volume && <Link className="book-tool-btn" to={directory}>章節目錄</Link>}
          <button
            className="book-tool-btn"
            type="button"
            onClick={() => setReaderScale((value) => (value >= 1.12 ? 0.94 : value + 0.06))}
          >
            AA {Math.round(readerScale * 100)}%
          </button>
        </div>
        <header className="book-reader__header">
          <p className="aurelis-chapter-page__eyebrow">
            {volume ? [volume.label, volume.title].filter(Boolean).join("　") : story?.title ?? "作品"} · 第 {chapterId} 章
          </p>
          <h1 className="book-title">{chapter?.title ?? (error ? "章節無法閱讀" : "章節載入中")}</h1>
        </header>

        {error && (
          <div className="book-status" role="alert">
            <p className="book-status--error">{error}</p>
            <button className="book-tool-btn" type="button" onClick={() => setAttempt((value) => value + 1)}>重新載入</button>
            <Link className="book-tool-btn" to={storyPath}>返回目錄</Link>
          </div>
        )}
        {loadingStage && !error && <p className="book-status" role="status">{loadingStage}</p>}
        {content && !error && <div ref={article} className="book-article"><MarkdownRenderer content={content} /></div>}

        {content && !error && (
          <nav className="aurelis-chapter-nav" aria-label="章節導覽">
            {adjacentLink(previous, false)}
            <Link to={directory}>章節目錄</Link>
            {adjacentLink(next, true)}
          </nav>
        )}
      </article>
    </main>
  );
}
