import { useEffect, useState } from "react";
import { fetchCatalog } from "../api/catalog";
import type { WordData, WordDataset } from "../types/theme";

const empty: WordDataset = { words: [], tagOrder: [] };

export function useWordDataset() {
  const [data, setData] = useState<WordDataset | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchCatalog<WordDataset | WordData[]>("data/word.json")
      .then(result => {
        const dataset = Array.isArray(result) ? { words: result, tagOrder: [] } : result;
        if (!Array.isArray(dataset.words)) throw new Error("無效的分類資料");
        if (active) setData(dataset);
      })
      .catch(() => {
        if (active) setError("分類資料暫時無法載入。");
      });
    return () => { active = false; };
  }, [attempt]);

  function retry() {
    setError("");
    setAttempt(n => n + 1);
  }
  return { ...(data ?? empty), loading: !data && !error, error, retry };
}
