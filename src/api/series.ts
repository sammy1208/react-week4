import { SeriesCatalog, SeriesStory } from "../types/series";
import { fetchJson } from "./fetchJson";

function safeId(id: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error("無效的系列或作品代號");
  }
  return id;
}

async function fetchSeriesData<T>(path: string, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(`${import.meta.env.BASE_URL}data/series/${path}`, signal);
}

export async function fetchSeriesCatalog(seriesId: string) {
  return fetchSeriesData<SeriesCatalog>(`${safeId(seriesId)}/index.json`);
}

export async function fetchSeriesStory(seriesId: string, storyId: string, signal?: AbortSignal) {
  return fetchSeriesData<SeriesStory>(`${safeId(seriesId)}/${safeId(storyId)}.json`, signal);
}
