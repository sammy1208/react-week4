import { toggleBookmark, useBookshelf } from "../hooks/useBookshelf";

export default function BookmarkButton({ path }: { path: string }) {
  const saved = useBookshelf().bookmarks.includes(path);
  return <button type="button" className="book-tool-btn bookmark-btn" aria-pressed={saved}
    onClick={() => toggleBookmark(path)}>{saved ? "已收藏" : "收藏"}</button>;
}
