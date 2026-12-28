import { EncryptedContent, NovelsData } from "../types/theme";
import { fetchJson } from "./fetchJson";
import { fetchCatalog } from "./catalog";

const BASE_URL = import.meta.env.BASE_URL;

function assetUrl(path: string) {
  const cleanPath = path.replace(/^\/+/, "");
  return `${BASE_URL}${cleanPath}`;
}

export async function fetchNovelList(cpKey: string) {
  return fetchCatalog<NovelsData[]>(`data/novels/${encodeURIComponent(cpKey)}.json`);
}

export async function fetchEncryptedNovel(novel: Pick<NovelsData, "id" | "contentPath">, signal?: AbortSignal) {
  if (!novel.contentPath) {
    throw new Error(`Novel content path not found: ${novel.id}`);
  }

  const data = await fetchJson<{
    id: string;
    contentEnc?: EncryptedContent;
  }>(assetUrl(novel.contentPath), signal);

  if (data.id !== novel.id || !data.contentEnc) {
    throw new Error(`Novel encrypted content missing: ${novel.id}`);
  }

  return data.contentEnc;
}
