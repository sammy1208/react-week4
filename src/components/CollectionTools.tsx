import { Link, useLocation, useSearchParams } from "react-router-dom";
import { toggleBookmark, useBookshelf } from "../hooks/useBookshelf";
import type { WordData } from "../types/theme";

export const normalize = (s: string) => s.normalize("NFKC").trim().toLocaleLowerCase();
export const cpPath = (key: string) => "/CP/" + encodeURIComponent(key);

export function useFilters() {
  const [params, update] = useSearchParams();
  const { state } = useLocation();
  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "limit" && key !== "view") next.delete("limit");
    update(next, { replace: true, state });
  }
  return { get: (key: string) => params.get(key) ?? "", set, reset: () => update({}, { replace: true, state }) };
}

export function Heart({ path, title }: { path: string; title: string }) {
  const active = useBookshelf().bookmarks.includes(path);
  return <button type="button" className="collection-heart" aria-label={"收藏 " + title}
    aria-pressed={active} onClick={() => toggleBookmark(path)}>{active ? "♥" : "♡"}</button>;
}

export function CollectionNav({ word, name }: { word: WordData; name?: string }) {
  const search = useLocation().state?.categorySearch ?? "";
  return <nav aria-label="書庫導覽" className="collection-nav">
    <Link to="/">書庫首頁</Link><span>›</span>
    <Link to={"/?theme=" + encodeURIComponent(word.themeId)}>{word.themeName}</Link><span>›</span>
    {name ? <><Link to={"/word/" + encodeURIComponent(word.id) + search}>{word.wordName}</Link><span>›</span>{name}</> : word.wordName}
  </nav>;
}
