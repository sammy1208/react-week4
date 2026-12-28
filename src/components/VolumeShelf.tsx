import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { SeriesStory, SeriesVolume } from "../types/series";
import "../assets/pages/volumeShelf.scss";
import { useBookshelf } from "../hooks/useBookshelf";

function lastChapter(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const number = (value: number) => String(value).padStart(3, "0");

export default function VolumeShelf({ story, volumes }: { story: SeriesStory; volumes: SeriesVolume[] }) {
  const key = story.seriesId + "/" + story.id;
  const path = "/series/" + key;
  const { preferences, finished } = useBookshelf();
  const images = import.meta.env.BASE_URL + "img/" + story.id + "/";
  const [saved] = useState(() => lastChapter("lastChapter:" + key));
  const published = story.chapters.filter(c => c.status === "published" && c.contentPath);
  const resume = published.find(c => c.id === saved);
  const [params] = useSearchParams();
  const requested = published.find(c => c.id === params.get("chapter"));
  const current = requested ?? resume;
  const currentLink = useRef<HTMLAnchorElement>(null);
  const [index, setIndex] = useState(() => current
    ? volumes.findIndex(v => +current.id >= v.start && +current.id <= v.end) : -1);
  useEffect(() => {
    if (!requested) return;
    currentLink.current?.focus({ preventScroll: true });
    currentLink.current?.scrollIntoView({ block: "center" });
  }, [requested]);
  const volume = volumes[index];
  const entries = volume ? story.chapters.filter(c => +c.id >= volume.start && +c.id <= volume.end) : [];
  const total = volume ? volume.end - volume.start + 1 : 0;
  const hasPublished = entries.some(c => c.status === "published" && c.contentPath);

  function showFirst() {
    setIndex(0);
    document.getElementById("volume-0")?.focus();
    document.getElementById("volume-shelf")?.scrollIntoView();
  }

  return (
    <main className="volume-page">
      <section className="volume-hero" style={{ backgroundImage: "url(" + images + "hero.jpg)" }}>
        <Link to="/">← 返回書庫</Link>
        <small>{story.seriesTitle}</small>
        <h1>{story.title}</h1>
        <p>{story.description}</p>
        <div>
          {resume && <Link to={path + "/" + resume.id}>繼續閱讀</Link>}
          {published[0]?.id === "001"
            ? <Link to={path + "/001"} state={{ fromStart: true }}>從頭開始</Link>
            : <button type="button" onClick={showFirst}>查看第一卷</button>}
        </div>
      </section>
      <section id="volume-shelf" aria-labelledby="volume-heading">
        <h2 id="volume-heading">分卷書架</h2>
        <div className="volume-grid">
          {volumes.map((v, i) => (
            <button key={v.start} id={"volume-" + i} type="button" className="volume-cover"
              aria-expanded={i === index} aria-controls={i === index ? "volume-panel" : undefined}
              aria-label={v.label + " " + v.title} onClick={() => setIndex(index === i ? -1 : i)}>
              <img src={images + v.cover + ".jpg"} alt="" />
              <span>{v.numeral}</span>{v.title}
            </button>
          ))}
          {volume && (
            <section id="volume-panel" style={{
              "--wide-row": Math.floor(index / 5) + 2,
              "--small-row": Math.floor(index / 2) + 2,
            } as CSSProperties}>
              <button type="button" aria-label="收合目錄" onClick={() => {
                document.getElementById("volume-" + index)?.focus();
                setIndex(-1);
              }}>
                <strong>{volume.label}　{volume.title}
                  {!hasPublished && entries.length > 0 && <small>尚未上架</small>}
                </strong>
                <span>{entries.length === total ? "共 " + total + " 章" : number(volume.start) + "–" + number(volume.end)}　⌃</span>
              </button>
              {entries.length > 0 && <ol>
                {entries.map(c => {
                  const done = finished.includes(path + "/" + c.id);
                  const text = <><span>{c.id}</span>{preferences.mask && !done && c !== current ? "未讀章節" : c.title}{done && " ✓"}</>;
                  return <li key={c.id}>
                    {c.status === "published" && c.contentPath
                      ? <Link ref={requested === c ? currentLink : undefined}
                          aria-current={current === c ? "location" : undefined}
                          to={path + "/" + c.id}>{text}{resume === c && <small>上次閱讀</small>}</Link>
                      : <div>{text}{hasPublished && <small>未上架</small>}</div>}
                  </li>;
                })}
              </ol>}
              {entries.length < total && <p>{entries.length ? "其餘章節尚未上架" : "本卷尚未上架"}</p>}
            </section>
          )}
        </div>
      </section>
      <footer className="volume-extras">
        {["人物介紹", "世界觀", "番外篇"].map((name,i) => (
          <span key={name}><i aria-hidden="true" className="material-symbols-outlined">
            {["menu_book","castle","history_edu"][i]}
          </i>{name}<small>籌備中</small></span>
        ))}
      </footer>
    </main>
  );
}
