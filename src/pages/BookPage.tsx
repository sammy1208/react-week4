import Reader from "../components/Reader";
import { Link, useLocation } from "react-router-dom";
import { useWordDataset } from "../hooks/useWordDataset";
import { recordVisit } from "../hooks/useBookshelf";
import ReactMarkdown from "react-markdown";
import { useState, useEffect } from "react";
import rehypeRaw from "rehype-raw";
import fm from "front-matter";
import { NovelsData, Meta, WordData, WordTitleData } from "../types/theme";
import { useParams } from "react-router";
import { decryptContent, NovelDecryptionError } from "../utils/decrypt";
import { fetchEncryptedNovel, fetchNovelList } from "../api/novels";
import {
  clearStoredPassword,
  getStoredPassword,
} from "../security/passwordSession";

type BookMeta = {
  themeName: string;
  wordId: string;
  wordName: string;
  cpName: string;
  item: WordTitleData;
};

function findBookMeta(words: WordData[], cpKey: string): BookMeta | null {
  for (const word of words) {
    const item = word.wordTitle.find((title) => title.cpKey === cpKey);
    if (!item) continue;

    return {
      themeName: word.themeName,
      wordId: word.id,
      wordName: word.wordName,
      cpName: item.name,
      item,
    };
  }

  return null;
}

function getDisplayTitle(title: string) {
  return title.replace(/^【([^】]+)】/, "").trim() || title;
}

function getWordCount(markdown: string) {
  return markdown
    .replace(/<[^>]+>/g, "")
    .replace(/[#>*_`~\-[\](){}]/g, "")
    .replace(/\s/g, "").length;
}

export default function BookPage() {
  const { cpId, bookId } = useParams();
  return <PrivateBook key={JSON.stringify([cpId,bookId])} />;
}

function PrivateBook() {
  const [content, setContent] = useState("");
  const { cpId, bookId } = useParams<{ cpId: string; bookId: string }>();
  const decodeCpId = cpId ?? "";
  const decodeBookId = bookId ?? "";
  const [novelData, setNovelData] = useState<NovelsData | null>(null);
  const { words: wordData } = useWordDataset();
  const [attempt, setAttempt] = useState(0);
  const [wordCount, setWordCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [meta, setMeta] = useState<Meta>({
    title: "",
    author: "",
    summary: "",
  });


  const bookMeta = findBookMeta(wordData, decodeCpId);
  const displayTitle = getDisplayTitle(meta.title || novelData?.title || decodeBookId);
  const path = "/CP/" + encodeURIComponent(decodeCpId) + "/" + encodeURIComponent(decodeBookId);


  useEffect(() => {
    const controller = new AbortController();
    loadBook(decodeCpId, decodeBookId, getStoredPassword(), controller.signal);
    return () => controller.abort();
  }, [decodeCpId, decodeBookId, attempt]);

  async function loadBook(cpKey: string, novelId: string, password: string, signal: AbortSignal) {
    setIsLoading(true);
    setLoadError("");
    setContent("");
    setNovelData(null);
    setWordCount(0);
    setMeta({ title: "", author: "", summary: "" });

    try {
      const list = await fetchNovelList(cpKey);
      if (signal.aborted) return;
      const novel = list.find((item: NovelsData) => item.id === novelId);

      if (!novel) {
        setLoadError("找不到指定小說，請確認書單資料是否已更新。");
        return;
      }

      setNovelData(novel);

      if (!password) {
        clearStoredPassword();
        return;
      }

      const contentEnc = await fetchEncryptedNovel(novel, signal);
      const decrypted = await decryptContent(contentEnc, password, signal);
      if (signal.aborted) return;

      // 2️⃣ 解析 front-matter
      const { attributes, body } = fm<Meta>(decrypted);
      setMeta(attributes as Meta);
      setContent(body);
      recordVisit("/CP/" + encodeURIComponent(cpKey) + "/" + encodeURIComponent(novelId));
      setWordCount(getWordCount(body));

    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof NovelDecryptionError) {
        clearStoredPassword();
        return;
      }

      console.error("解密或解析小說內容失敗:", error);
      setLoadError("小說載入失敗，請檢查連線後重試。");
    } finally {
      if (!signal.aborted) setIsLoading(false);
    }
  }

  const search = useLocation().state?.listSearch;
  const back = "/CP/" + encodeURIComponent(decodeCpId) + (typeof search === "string" && search.startsWith("?") ? search : "");
  if (!content || isLoading || loadError) return (
    <main className="book-section">
      <div className="book-status" role={loadError ? "alert" : "status"}>
        <p>{loadError || "正在開啟書頁…"}</p>
        {loadError && <button className="book-tool-btn" onClick={() => setAttempt(n => n + 1)}>重試</button>}
        <Link className="book-tool-btn" to={back}>返回書單</Link>
      </div>
    </main>
  );
  return <Reader path={path} title={meta.title || displayTitle} content={content}
    back={back} label={bookMeta?.cpName ?? decodeCpId}>
    <p>{meta.author || novelData?.author || "未知作者"} · {wordCount.toLocaleString()} 字</p>
    <p>{novelData?.tags?.join("　")}</p>
    {meta.summary && <details><summary>作品簡介</summary>
      <ReactMarkdown rehypePlugins={[rehypeRaw]}>{meta.summary}</ReactMarkdown>
    </details>}
  </Reader>;
}

