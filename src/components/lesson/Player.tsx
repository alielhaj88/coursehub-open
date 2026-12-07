"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useOnline } from "@/components/shell/OfflineBanner";
import { fmtClock } from "@/lib/domain/format";
import { useHydrated } from "@/lib/store/hooks";

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

export const watchUrl = (id: string, start?: number) => `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ""}`;

/** A poster until clicked, then the nocookie embed; "can't be played" when blocked or offline. Shared by video lessons and inline MDX videos. */
export function Player({ id, title, by, start, then = "come back" }: { id: string; title: string; by: string; start?: number; then?: string }) {
  const online = useOnline();
  const hydrated = useHydrated(); // the poster image mounts after hydration so its load event is never missed
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // The real thumbnail, treated to sit in the dark frame: maxres when the video has one, else hq; none offline.
  const [thumb, setThumb] = useState<"maxresdefault" | "hqdefault" | null>("maxresdefault");
  const [thumbShown, setThumbShown] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const yt = watchUrl(id, start);
  const embed = `https://www.youtube-nocookie.com/embed/${id}?${start ? `start=${start}&` : ""}rel=0&modestbranding=1&autoplay=1&playsinline=1&enablejsapi=1`;

  // The embed reports blocked playback (error 101/150) over postMessage once it is told we are listening.
  useEffect(() => {
    if (!loaded) return;
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      try { if (JSON.parse(e.data).event === "onError") setFailed(true); } catch { /* not ours */ }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [loaded]);

  const unavailable = failed || (!online && !loaded);

  if (unavailable) {
    return (
      <div className="player" role="group" aria-label="Video unavailable">
        <div className="player-in">
          <Icon name={online ? "videoOff" : "wifiOff"} />
          <h3>This video can’t be played here</h3>
          <p>{online ? `The creator turned off playback outside YouTube. Watch it there, then ${then}.` : "You’re offline. Reconnect to watch, or open it on YouTube later."}</p>
          <a className="btn" href={yt} target="_blank" rel="noopener noreferrer">Open on YouTube<Icon name="external" className="ic-sm" /></a>
        </div>
      </div>
    );
  }

  return (
    <div className="vid" role="region" aria-label={`Video: ${title}`}>
      {loaded ? (
        <iframe
          ref={frame}
          src={embed}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1 }), "*")}
          onError={() => setFailed(true)}
        />
      ) : (
        <button type="button" className="vid-poster" onClick={() => setLoaded(true)} aria-label={`Play${start ? ` from ${fmtClock(start)}` : ""}`}>
          {hydrated && thumb && (
            // eslint-disable-next-line @next/next/no-img-element -- a remote poster that falls back by hand; next/image would proxy it
            <img
              key={thumb}
              className="vid-thumb"
              src={`https://i.ytimg.com/vi/${id}/${thumb}.jpg`}
              alt=""
              decoding="async"
              data-shown={thumbShown || undefined}
              onLoad={e => {
                // YouTube answers a missing maxres with a 120×90 placeholder rather than an error.
                if (e.currentTarget.naturalWidth <= 120) setThumb(thumb === "maxresdefault" ? "hqdefault" : null);
                else setThumbShown(true);
              }}
              onError={() => setThumb(thumb === "maxresdefault" ? "hqdefault" : null)}
            />
          )}
          <svg className="vid-grid" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <path d={Array.from({ length: 15 }, (_, i) => `M${(i + 1) * 10} 0V90`).join("") + Array.from({ length: 8 }, (_, i) => `M0 ${(i + 1) * 10}H160`).join("")} />
          </svg>
          <span className="vid-top"><span className="vid-av">{initials(by)}</span><div><b>{title}</b><span>{by}</span></div></span>
          <span className="vid-play"><Icon name="play" /></span>
        </button>
      )}
    </div>
  );
}
