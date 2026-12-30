"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { chapterAt, chapters, FILM_DURATION, formatTime } from "@/lib/film/chapters";
import { DEFAULT_FILM_MODE, readUrlOverrides, SEEN_KEY, type FilmMode, type Quality } from "@/lib/film/config";
import { detectCapabilities, type Capabilities } from "@/lib/film/capabilities";
import type { FilmManifest } from "@/lib/film/manifest";
import type { FilmEngine } from "@/lib/film/engine";
import type { Ambient } from "@/lib/film/ambient";
import { profile, RESUME_PATH } from "@/lib/content";
import StaticBackdrop from "./StaticBackdrop";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  DownloadIcon,
  MailIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  ReplayIcon,
  SoundOffIcon,
  SoundOnIcon,
} from "../site/icons";

type Resolved = { mode: FilmMode; quality: Quality; caps: Capabilities | null };

declare global {
  interface Window {
    /** Test/automation hook: seek(t), play(), pause(), state(). */
    __film?: {
      seek: (t: number) => void;
      play: () => void;
      pause: () => void;
      state: () => { mode: FilmMode; quality: Quality; time: number; playing: boolean; ready: boolean };
    };
  }
}

const safeStorage = {
  get(k: string) {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};

function pickVideo(manifest: FilmManifest, caps: Capabilities): string | null {
  const v = manifest.videos;
  const portrait = window.innerHeight > window.innerWidth;
  if (caps.slow || caps.constrained) return v.light ?? v.mobile ?? v.laptop ?? null;
  if (portrait && v.mobile) return v.mobile;
  if (window.innerWidth * (window.devicePixelRatio || 1) >= 1700 && v.desktop) return v.desktop;
  return v.laptop ?? v.desktop ?? v.mobile ?? v.light ?? null;
}

export default function CinematicIntro({ manifest }: { manifest: FilmManifest }) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const engineRef = useRef<FilmEngine | null>(null);
  const ambientRef = useRef<Ambient | null>(null);
  const timeRef = useRef(0);
  const playingRef = useRef(false);
  const visibleRef = useRef(true);
  const autoPausedRef = useRef(false);
  const segRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const timeLabelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const chapterRef = useRef(0);

  const [resolved, setResolved] = useState<Resolved | null>(null);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [ended, setEnded] = useState(false);
  const [sound, setSound] = useState(false);

  const mode = resolved?.mode ?? "static";

  // ------------------------------------------------------------ UI sync
  const syncUi = useCallback((t: number) => {
    chapters.forEach((c, i) => {
      const el = segRefs.current[i];
      if (el) el.style.transform = `scaleX(${Math.min(1, Math.max(0, (t - c.start) / (c.end - c.start)))})`;
    });
    timeLabelRefs.current.forEach((el) => el && (el.textContent = formatTime(t)));
    const idx = chapterAt(t).index;
    if (idx !== chapterRef.current) {
      chapterRef.current = idx;
      setChapter(idx);
      ambientRef.current?.chime(idx);
    }
    setEnded(t >= FILM_DURATION - 0.05);
  }, []);

  const drawOnce = useCallback(() => {
    engineRef.current?.render(timeRef.current);
  }, []);

  const setPlay = useCallback((p: boolean) => {
    playingRef.current = p;
    setPlaying(p);
    const v = videoRef.current;
    if (v && mode === "video") {
      if (p) v.play().catch(() => setPlay(false));
      else v.pause();
    }
    engineRef.current?.resetClock();
  }, [mode]);

  const markSeen = useCallback(() => safeStorage.set(SEEN_KEY, "1"), []);

  const seek = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(FILM_DURATION, t));
      timeRef.current = clamped;
      if (videoRef.current && mode === "video") videoRef.current.currentTime = clamped;
      syncUi(clamped);
      if (!playingRef.current) drawOnce();
    },
    [drawOnce, mode, syncUi],
  );

  // ------------------------------------------------------------ resolve mode
  useEffect(() => {
    const caps = detectCapabilities();
    const o = readUrlOverrides();
    let m: FilmMode = o.mode ?? DEFAULT_FILM_MODE;
    if (m === "video" && !pickVideo(manifest, caps)) m = "realtime-3d";
    if (m === "realtime-3d" && (!caps.webgl || (caps.constrained && !o.mode))) m = "static";
    const quality = o.quality ?? caps.quality;
    if (m === "video") setVideoSrc(pickVideo(manifest, caps));
    setResolved({ mode: m, quality, caps });

    // First visit with motion allowed: play from the start. Returning visitors
    // and reduced-motion users land on the final frame with a Replay button.
    const seen = safeStorage.get(SEEN_KEY) === "1";
    const autoplay = !seen && !caps.reducedMotion && m !== "static";
    timeRef.current = autoplay ? 0 : FILM_DURATION;
    syncUi(timeRef.current);
    playingRef.current = false;
    if (autoplay) autoPausedRef.current = true; // start as soon as the renderer is ready
    if (!autoplay && m === "static") setReady(true);
  }, [manifest, syncUi]);

  // ------------------------------------------------------------ 3D engine
  useEffect(() => {
    if (!resolved || resolved.mode !== "realtime-3d") return;
    let cancelled = false;
    let engine: FilmEngine | null = null;
    const canvas = canvasRef.current!;
    const start = async () => {
      try {
        const { FilmEngine } = await import("@/lib/film/engine");
        if (cancelled) return;
        engine = await FilmEngine.create(canvas, {
          quality: resolved.quality,
          reducedMotion: resolved.caps?.reducedMotion ?? false,
          onContextLost: () => setResolved((r) => (r ? { ...r, mode: "static" } : r)),
        });
        if (cancelled) {
          engine.dispose();
          return;
        }
        engineRef.current = engine;
        const rect = canvas.getBoundingClientRect();
        engine.resize(rect.width, rect.height);
        engine.render(timeRef.current);
        setReady(true);
        if (autoPausedRef.current) {
          autoPausedRef.current = false;
          if (visibleRef.current && document.visibilityState === "visible") setPlay(true);
          else autoPausedRef.current = true;
        }
      } catch (err) {
        console.warn("[film] 3D unavailable, using static mode", err);
        if (!cancelled) setResolved((r) => (r ? { ...r, mode: "static" } : r));
      }
    };
    // Let the page paint and become interactive before building the scene.
    const idle = (cb: () => void) => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout: 900 });
      else setTimeout(cb, 200);
    };
    idle(() => void start());
    const ro = new ResizeObserver(([e]) => {
      engineRef.current?.resize(e.contentRect.width, e.contentRect.height);
      if (!playingRef.current) drawOnce();
    });
    ro.observe(canvas);
    return () => {
      cancelled = true;
      ro.disconnect();
      engineRef.current = null;
      engine?.dispose();
    };
  }, [resolved, setPlay, drawOnce]);

  // static mode that should autoplay: captions advance over the poster
  useEffect(() => {
    if (resolved?.mode === "static" && autoPausedRef.current) {
      autoPausedRef.current = false;
      setReady(true);
      setPlay(true);
    }
    if (resolved?.mode === "static") setReady(true);
  }, [resolved, setPlay]);

  // ------------------------------------------------------------ clock
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (mode === "video" && videoRef.current) timeRef.current = videoRef.current.currentTime;
      else timeRef.current = Math.min(FILM_DURATION, timeRef.current + dt);
      engineRef.current?.render(timeRef.current);
      syncUi(timeRef.current);
      if (timeRef.current >= FILM_DURATION) {
        markSeen();
        setPlay(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, mode, syncUi, setPlay, markSeen]);

  // ------------------------------------------------------------ pause when hidden / offscreen
  useEffect(() => {
    const suspend = () => {
      if (playingRef.current) {
        autoPausedRef.current = true;
        setPlay(false);
      }
    };
    const resume = () => {
      if (autoPausedRef.current && ready && visibleRef.current && document.visibilityState === "visible") {
        autoPausedRef.current = false;
        setPlay(true);
      }
    };
    const onVis = () => (document.visibilityState === "hidden" ? suspend() : resume());
    document.addEventListener("visibilitychange", onVis);
    const io = new IntersectionObserver(
      ([e]) => {
        visibleRef.current = e.intersectionRatio > 0.2;
        if (visibleRef.current) resume();
        else suspend();
      },
      { threshold: [0, 0.2, 0.5] },
    );
    if (sectionRef.current) io.observe(sectionRef.current);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      io.disconnect();
    };
  }, [ready, setPlay]);

  // ------------------------------------------------------------ actions
  const togglePlay = useCallback(() => {
    autoPausedRef.current = false;
    if (timeRef.current >= FILM_DURATION - 0.05) seek(0);
    setPlay(!playingRef.current);
  }, [seek, setPlay]);

  const replay = useCallback(() => {
    autoPausedRef.current = false;
    seek(0);
    setPlay(true);
  }, [seek, setPlay]);

  const goChapter = useCallback(
    (i: number) => {
      const idx = Math.max(0, Math.min(chapters.length - 1, i));
      seek(chapters[idx].start + (idx === 0 ? 0 : 0.02));
    },
    [seek],
  );

  const next = useCallback(() => goChapter(chapterRef.current + 1), [goChapter]);
  const prev = useCallback(() => {
    const c = chapters[chapterRef.current];
    if (timeRef.current - c.start > 1.2) goChapter(c.index);
    else goChapter(c.index - 1);
  }, [goChapter]);

  const skip = useCallback(() => {
    autoPausedRef.current = false;
    setPlay(false);
    markSeen();
    document.getElementById("about")?.scrollIntoView({ behavior: resolved?.caps?.reducedMotion ? "auto" : "smooth" });
  }, [markSeen, resolved, setPlay]);

  const toggleSound = useCallback(async () => {
    const on = !sound;
    setSound(on);
    if (mode === "video") {
      if (videoRef.current) videoRef.current.muted = !on;
      return;
    }
    if (on) {
      if (!ambientRef.current) {
        const { Ambient } = await import("@/lib/film/ambient");
        ambientRef.current = new Ambient();
      }
      await ambientRef.current.start();
    } else ambientRef.current?.stop();
  }, [mode, sound]);

  useEffect(() => () => ambientRef.current?.dispose(), []);
  useEffect(() => {
    if (!playing) ambientRef.current?.stop();
    else if (sound && mode !== "video") void ambientRef.current?.start();
  }, [playing, sound, mode]);

  // keyboard: only while the intro is on screen, never inside form fields
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!visibleRef.current || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === " " || e.key === "Spacebar") {
        if (el.closest("button, a")) return;
        e.preventDefault();
        togglePlay();
      } else if (e.key === "Escape") {
        skip();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, skip, togglePlay]);

  // automation hook
  useEffect(() => {
    window.__film = {
      seek,
      play: () => setPlay(true),
      pause: () => setPlay(false),
      state: () => ({
        mode,
        quality: resolved?.quality ?? "low",
        time: timeRef.current,
        playing: playingRef.current,
        ready,
      }),
    };
  }, [seek, setPlay, mode, resolved, ready]);

  // video element events
  const onVideoError = useCallback(() => {
    setVideoSrc(null);
    setResolved((r) => (r ? { ...r, mode: r.caps?.webgl ? "realtime-3d" : "static" } : r));
  }, []);
  const onVideoReady = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = timeRef.current;
    setReady(true);
    if (autoPausedRef.current && visibleRef.current) {
      autoPausedRef.current = false;
      setPlay(true);
    }
  }, [setPlay]);

  // ------------------------------------------------------------ render
  const cur = chapters[chapter];
  const identity = chapter === chapters.length - 1;
  const total = formatTime(FILM_DURATION);

  return (
    <section
      id="home"
      ref={sectionRef}
      aria-label="Introduction film"
      aria-roledescription="film"
      className="relative isolate h-[100svh] min-h-[560px] w-full overflow-hidden bg-void text-text"
      data-film-mode={mode}
      data-film-ready={ready ? "true" : "false"}
    >
      {/* layer 1: instant poster (also static mode and fallback) */}
      <StaticBackdrop poster={manifest.poster} />

      {/* layer 2: the film */}
      {mode === "realtime-3d" && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full transition-opacity duration-[1200ms] ${ready ? "opacity-100" : "opacity-0"}`}
        />
      )}
      {mode === "video" && videoSrc && (
        <video
          ref={videoRef}
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
          src={videoSrc}
          poster={manifest.poster ?? undefined}
          muted={!sound}
          playsInline
          preload="auto"
          onLoadedData={onVideoReady}
          onError={onVideoError}
          onEnded={() => {
            markSeen();
            setPlay(false);
          }}
        />
      )}

      {/* layer 3: grading */}
      <div aria-hidden="true" className="vignette pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-void via-void/70 to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-void/80 to-transparent" />

      {/* captions */}
      {/* Captions sit in the lower third so the 3D subject stays readable. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[clamp(11rem,25vh,15rem)] flex justify-center px-4 lg:bottom-[clamp(8.5rem,21vh,13rem)]">
        {!identity && cur.caption && (
          <div key={cur.index} className="caption-in relative max-w-4xl text-center" aria-live="polite">
            <span aria-hidden="true" className="absolute -inset-x-16 -inset-y-10 -z-10 bg-[radial-gradient(closest-side,rgba(3,5,8,0.72),transparent)]" />
            <p className="font-display text-[clamp(1.9rem,5vw,4.4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance text-text [text-shadow:0_4px_40px_rgba(3,5,8,0.85)]">
              {cur.caption}
            </p>
            {cur.subtitle && (
              <p className="mt-4 text-[clamp(1rem,1.8vw,1.35rem)] font-medium text-dim [text-shadow:0_2px_20px_rgba(3,5,8,0.9)]">
                {cur.subtitle}
              </p>
            )}
          </div>
        )}
      </div>

      {/* identity — always in the DOM for SEO and screen readers */}
      {identity && (
        <div
          aria-hidden="true"
          className="caption-in pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(3,5,8,0.55),rgba(3,5,8,0.2)_60%,transparent)] lg:bg-[linear-gradient(90deg,rgba(3,5,8,0.82),rgba(3,5,8,0.45)_42%,transparent_68%)]"
        />
      )}
      <div className={`absolute inset-0 flex items-center ${identity ? "" : "pointer-events-none"}`}>
        <div className="w-full px-5 sm:px-8 lg:px-[max(2.5rem,7vw)]">
          <div className={identity ? "caption-in max-w-3xl" : "sr-only"}>
            <p className="kicker text-cyan">
              <span aria-hidden="true" className="h-px w-8 bg-cyan" />
              Portfolio
            </p>
            <h1 className="font-display mt-5 text-[clamp(2.6rem,8vw,6.5rem)] leading-[0.95] font-semibold tracking-[-0.04em] text-text">
              Shaik Jahangeer
            </h1>
            <p className="mt-5 text-[clamp(1.05rem,2vw,1.5rem)] font-medium text-text/90">{profile.title}</p>
            <p className="mt-2 font-mono text-sm tracking-wide text-dim">7+ Years of Enterprise CRM Experience</p>
            {identity && (
            <>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#about" className="btn btn-primary" onClick={markSeen}>
                Explore Portfolio
                <ArrowRightIcon size={15} />
              </a>
              <a href={RESUME_PATH} download className="btn btn-ghost">
                <DownloadIcon size={15} />
                Download Resume
              </a>
              <a href="#contact" className="btn btn-ghost" onClick={markSeen}>
                <MailIcon size={15} />
                Contact Me
              </a>
            </div>
            <button type="button" onClick={replay} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-dim transition-colors hover:text-text">
              <ReplayIcon size={14} />
              Replay Experience
            </button>
            </>
            )}
          </div>
        </div>
      </div>

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-10">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5 lg:px-10">
          <a href="#home" className="flex items-center gap-3 no-underline" aria-label="Shaik Jahangeer, home">
            <span className="font-display grid h-10 w-10 place-items-center rounded-full border border-hairline-strong text-[0.8rem] font-bold tracking-tight text-text">
              SJ
            </span>
            <span className="hidden leading-tight md:block">
              <span className="block text-sm font-semibold text-text">Shaik Jahangeer</span>
              <span className="block text-xs text-dim">Senior Dynamics 365 CE/CRM Developer</span>
            </span>
          </a>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="ctl"
              onClick={toggleSound}
              aria-pressed={sound}
              aria-label={sound ? "Turn sound off" : "Turn sound on"}
              title={sound ? "Sound on" : "Sound off"}
            >
              {sound ? <SoundOnIcon size={17} /> : <SoundOffIcon size={17} />}
            </button>
            <button type="button" onClick={skip} className="btn btn-ghost !min-h-10 !px-4 !py-2 text-[0.8rem]">
              Skip Intro
            </button>
            <a href={RESUME_PATH} download className="btn btn-primary !min-h-10 !px-4 !py-2 text-[0.8rem]" aria-label="Download Resume (PDF)">
              <DownloadIcon size={15} />
              <span className="hidden sm:inline">Download Resume</span>
            </a>
          </div>
        </div>
      </div>

      {/* bottom bar */}
      <div className="absolute inset-x-0 bottom-0 z-10 px-4 pb-4 sm:px-6 sm:pb-6 lg:px-10">
        <div className="grid grid-cols-1 items-end gap-4 lg:grid-cols-[1fr_auto_1fr]">
          {/* chapter info */}
          <div className="min-w-0" aria-live="polite">
            <p className="font-mono text-xs tracking-[0.2em] text-cyan">
              {String(cur.index + 1).padStart(2, "0")} <span className="text-faint">/ {String(chapters.length).padStart(2, "0")}</span>
            </p>
            <p className="font-display mt-1 text-base font-semibold text-text sm:text-lg">{cur.title}</p>
            <p className="hidden text-sm text-dim sm:block">{cur.description}</p>
          </div>

          {/* progress + transport */}
          <div className="flex flex-col items-stretch gap-3 lg:w-[min(36rem,42vw)]">
            <div className="flex gap-1.5" role="group" aria-label="Chapters">
              {chapters.map((c, i) => (
                <button
                  key={c.index}
                  type="button"
                  onClick={() => goChapter(i)}
                  className="group relative h-6 flex-1 cursor-pointer"
                  aria-label={`Chapter ${i + 1}: ${c.title}`}
                  aria-current={i === chapter ? "step" : undefined}
                >
                  <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-text/15 transition-[height] group-hover:h-[5px]">
                    <span
                      ref={(el) => {
                        segRefs.current[i] = el;
                      }}
                      style={{ transform: "scaleX(0)" }}
                      className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-blue to-cyan"
                    />
                  </span>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 lg:justify-center">
              <div className="flex items-center gap-2">
                <button type="button" className="ctl" onClick={prev} aria-label="Previous chapter">
                  <PrevIcon size={17} />
                </button>
                <button
                  type="button"
                  className="ctl !h-12 !w-12 !border-blue/60 !bg-blue/20"
                  onClick={ended ? replay : togglePlay}
                  aria-label={ended ? "Replay experience" : playing ? "Pause" : "Play"}
                >
                  {ended ? <ReplayIcon size={18} /> : playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
                </button>
                <button type="button" className="ctl" onClick={next} aria-label="Next chapter">
                  <NextIcon size={17} />
                </button>
              </div>
              <p className="font-mono text-xs tabular-nums text-dim lg:hidden">
                <span ref={(el) => { timeLabelRefs.current[1] = el; }}>0:00</span> / {total}
              </p>
            </div>
          </div>

          {/* time + explore */}
          <div className="hidden items-center justify-end gap-5 lg:flex">
            <p className="font-mono text-xs tabular-nums text-dim">
              <span ref={(el) => { timeLabelRefs.current[0] = el; }}>0:00</span> <span className="text-faint">/ {total}</span>
            </p>
            <a href="#about" className="btn btn-ghost" onClick={markSeen}>
              Explore Portfolio
              <ArrowDownIcon size={15} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
