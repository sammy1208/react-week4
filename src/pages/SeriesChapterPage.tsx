import Reader from "../components/Reader";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { recordVisit } from "../hooks/useBookshelf";
import { fetchEncryptedNovel } from "../api/novels";
import { fetchSeriesStory } from "../api/series";
import { clearStoredPassword, getStoredPassword } from "../security/passwordSession";
import { SeriesChapter, SeriesStory } from "../types/series";
import { decryptContent, NovelDecryptionError } from "../utils/decrypt";

export default function SeriesChapterPage() {
  const { seriesId = "", storyId = "", chapterId = "" } = useParams();
  const seriesPath = `/series/${seriesId}`;
  const storyPath = `${seriesPath}/${storyId}`;
  const [story, setStory] = useState<SeriesStory | null>(null);
  const [chapter, setChapter] = useState<SeriesChapter | null>(null);
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [loadingStage, setLoadingStage] = useState("正在讀取章節目錄…");
  const [attempt, setAttempt] = useState(0);
  const directory = story?.volumes ? storyPath + "?chapter=" + chapterId : storyPath;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStory(null);
    setChapter(null);
    setContent("");
    setError("");
    setLoadingStage("正在讀取章節目錄…");

    async function loadChapter() {
      try {
        const story = await fetchSeriesStory(seriesId, storyId);
        if (!active) return;
        setStory(story);
        const available = story.chapters.filter((item) => item.status === "published" && item.contentPath);
        const selected = available.find((item) => item.id === chapterId);
        if (!selected?.contentPath) {
          throw new Error("這一章尚未上架或已移動，請返回章節目錄。");
        }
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
        setChapter(selected);
        setContent(text);
        recordVisit(`/series/${seriesId}/${storyId}/${selected.id}`);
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

  if (story && chapter && chapter.id === chapterId && story.id === storyId && story.seriesId === seriesId && content) {
    const path = storyPath + "/" + chapterId;
    return <Reader key={path} path={path} title={chapter.title} content={content}
      back={directory} label={story.title} story={story} chapterId={chapterId} />;
  }
  return <main className="book-section">
    <div className="book-status" role={error ? "alert" : "status"}>
      <p>{error || loadingStage || "正在開啟書頁…"}</p>
      {error && <button className="book-tool-btn" onClick={() => setAttempt(n => n + 1)}>重新載入</button>}
      <Link className="book-tool-btn" to={storyPath}>返回目錄</Link>
    </div>
  </main>;
}
