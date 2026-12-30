import { gsap } from "gsap";
import { FILM_DURATION, chapters } from "./chapters";

/**
 * The cinematic sequence as one paused GSAP timeline, 35 seconds long.
 *
 * The player owns the clock and calls render(t), which seeks the timeline,
 * so the picture is a pure function of time: chapter jumps, pause, replay and
 * resize always land on the exact frame.
 *
 * Camera language per chapter: a slow push or pull on the frame (transform
 * origin = the frame's focal point), masked foreground copies moving at a
 * different rate for depth, light layers breathing, then a motivated
 * transition into the next frame (zoom-through with motion blur, a window
 * mullion wipe, a tilt, a pull-back into a reflection).
 */

export type Film = {
  render: (t: number) => void;
  dispose: () => void;
};

export type FilmOptions = {
  /** prefers-reduced-motion: crossfades only, no zooms, blur or pulses. */
  reduced: boolean;
  /** Weak device: keep the camera moves, drop blur filters. */
  lite: boolean;
};

export function createFilm(stage: HTMLElement, { reduced, lite }: FilmOptions): Film {
  const q = <T extends Element = HTMLElement>(sel: string) => stage.querySelector<T>(sel)!;
  const scenes = Array.from(stage.querySelectorAll<HTMLElement>("[data-scene]"));
  const plates = scenes.map((s) => s.querySelector<HTMLElement>("[data-plate]")!);
  const depth = (name: string) => stage.querySelector<HTMLElement>(`[data-depth="${name}"]`);
  const glow = (name: string) => stage.querySelector<HTMLElement>(`[data-glow="${name}"]`);
  const mullion = q("[data-mullion]");
  const flash = q("[data-flash]");

  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });

  /** Camera state helper: scale, offsets and a filter (motion blur + exposure). */
  const cam = (scale: number, blur = 0, bright = 1, extra: gsap.TweenVars = {}): gsap.TweenVars => ({
    scale,
    ...(lite || (blur === 0 && bright === 1) ? {} : { filter: `blur(${blur}px) brightness(${bright})` }),
    ...extra,
  });
  /** Same, always carrying a filter: used by transitions so blur eases both ways. */
  const camF = (scale: number, blur = 0, bright = 1, extra: gsap.TweenVars = {}): gsap.TweenVars => ({
    scale,
    ...(lite ? {} : { filter: `blur(${blur}px) brightness(${bright})` }),
    ...extra,
  });
  /** fromTo that never renders early, so seeking in any order is exact. */
  const ft = (target: gsap.TweenTarget | null, from: gsap.TweenVars, to: gsap.TweenVars, at: number, duration: number, ease = "none") =>
    target ? tl.fromTo(target, from, { ...to, duration, ease, immediateRender: false }, at) : tl;
  // autoAlpha: hidden scenes also get visibility:hidden, so they cost nothing to composite.
  const fade = (i: number, from: number, to: number, at: number, duration: number) =>
    ft(scenes[i], { autoAlpha: from }, { autoAlpha: to }, at, duration, "sine.inOut");
  /** Drop the filter once a transition settles: an idle filter still costs a layer. */
  const settle = (target: Element, at: number) => {
    if (!lite) tl.set(target, { filter: "none" }, at);
  };

  // Base state at t = 0.
  gsap.set(scenes, { autoAlpha: 0 });
  gsap.set(scenes[0], { autoAlpha: 1 });
  gsap.set(plates, { scale: 1, xPercent: 0, yPercent: 0, filter: "none" });
  gsap.set(mullion, { opacity: 0, x: "-60vw" });
  gsap.set(flash, { opacity: 0 });

  if (reduced) {
    // Gentle crossfades between still frames; no movement.
    chapters.slice(1).forEach((c, i) => {
      fade(i, 1, 0, c.start - 0.6, 1.2);
      fade(i + 1, 0, 1, c.start - 0.6, 1.2);
    });
    tl.set({}, {}, FILM_DURATION);
    return finish();
  }

  const [p0, p1, p2, p3, p4, p5, p6] = plates;

  // 01 Hyderabad skyline: drift toward the lit corner office.
  ft(p0, cam(1.04), cam(1.32), 0, 4.3, "power1.inOut");
  ft(depth("tower"), { xPercent: 0, scale: 1 }, { xPercent: -1.1, scale: 1.02 }, 0, 4.4, "power1.inOut");
  ft(glow("office"), { opacity: 0.25 }, { opacity: 0.85 }, 0.6, 1.4, "sine.inOut").to(glow("office"), { opacity: 0.45, duration: 1.2, ease: "sine.inOut" }, 2.0).to(glow("office"), { opacity: 0.9, duration: 1.4, ease: "sine.inOut" }, 3.2);
  // → 02 through the window: accelerate in, a mullion wipes the cut.
  ft(p0, camF(1.32), camF(2.7, 12, 1.25), 4.3, 1.1, "power2.in");
  ft(mullion, { opacity: 0, x: "110vw" }, { opacity: 1, x: "-40vw" }, 4.45, 1.0, "power2.inOut");
  fade(0, 1, 0, 4.9, 0.4);
  fade(1, 0, 1, 4.8, 0.45);
  ft(p1, camF(1.32, 14, 1.3), camF(1.06), 4.8, 1.5, "power3.out");
  settle(p1, 6.3);

  // 02 Developer workspace: push past the shoulder toward the cube.
  ft(p1, cam(1.06), cam(1.24), 6.3, 2.8, "power1.inOut");
  ft(depth("desk"), { yPercent: 0 }, { yPercent: 1.2 }, 5.2, 3.9, "power1.inOut");
  ft(glow("lamp"), { opacity: 0.35 }, { opacity: 0.75 }, 5.4, 1.8, "sine.inOut").to(glow("lamp"), { opacity: 0.5, duration: 1.6, ease: "sine.inOut" }, 7.2);
  ft(glow("screen"), { opacity: 0.2, scale: 0.8 }, { opacity: 0.9, scale: 1.3 }, 7.2, 2.0, "sine.in");
  // → 03 zoom into the cube on the monitor.
  ft(p1, camF(1.24), camF(7.2, 9, 1.6), 9.1, 1.15, "power3.in");
  ft(flash, { opacity: 0 }, { opacity: 0.6 }, 9.85, 0.25, "sine.in").to(flash, { opacity: 0, duration: 0.7, ease: "sine.out" }, 10.1);
  fade(1, 1, 0, 9.95, 0.35);
  fade(2, 0, 1, 9.95, 0.3);
  ft(p2, camF(1.3, 10, 1.4), camF(1.02), 9.95, 1.35, "power3.out");
  settle(p2, 11.3);

  // 03 Monitor close-up: slow push into the cube, a scan line reads the grid.
  ft(p2, cam(1.02), cam(1.3), 11.3, 2.9, "power1.inOut");
  ft(q("[data-scan]"), { top: "12%", opacity: 0 }, { top: "84%", opacity: 1 }, 11.0, 2.2, "power1.inOut").to(q("[data-scan]"), { opacity: 0, duration: 0.4 }, 13.2);
  ft(glow("cube"), { opacity: 0.25, scale: 0.9 }, { opacity: 0.8, scale: 1.15 }, 10.6, 3.4, "sine.inOut");
  // → 04 through the cube; frame 04's cube starts matched in size and place.
  ft(p2, camF(1.3), camF(3.4, 8, 1.5), 14.2, 0.95, "power3.in");
  ft(flash, { opacity: 0 }, { opacity: 0.5 }, 14.8, 0.2, "sine.in").to(flash, { opacity: 0, duration: 0.8, ease: "sine.out" }, 15.0);
  fade(2, 1, 0, 14.85, 0.3);
  fade(3, 0, 1, 14.8, 0.3);
  ft(p3, camF(2.25, 8, 1.35, { yPercent: 11 }), camF(1.04, 0, 1, { yPercent: 0 }), 14.8, 1.9, "power3.out");
  settle(p3, 16.7);

  // 04 CRM ecosystem: dashboards float apart in depth, light glides across glass.
  ft(p3, cam(1.04), cam(1.12, 0, 1, { rotationY: -2.5, transformPerspective: 1400 }), 16.7, 2.4, "power1.inOut");
  ft(depth("left"), { xPercent: 0, yPercent: 0 }, { xPercent: -1.4, yPercent: -0.6 }, 15.2, 3.9, "power1.inOut");
  ft(depth("right"), { xPercent: 0, yPercent: 0 }, { xPercent: 1.4, yPercent: -0.6 }, 15.2, 3.9, "power1.inOut");
  ft(q("[data-sweep]"), { xPercent: -120 }, { xPercent: 620 }, 16.4, 2.4, "power2.inOut");
  ft(glow("beam"), { opacity: 0.3 }, { opacity: 0.85 }, 15.4, 1.2, "sine.inOut").to(glow("beam"), { opacity: 0.4, duration: 1.4, ease: "sine.inOut" }, 16.6).to(glow("beam"), { opacity: 0.8, duration: 1.4, ease: "sine.inOut" }, 18.0);
  // → 05 tilt down to the illuminated base and into the circuitry.
  ft(p3, camF(1.12, 0, 1, { yPercent: 0, rotationY: -2.5 }), camF(1.3, 7, 1.15, { yPercent: -16, rotationY: -2.5 }), 19.1, 1.0, "power2.in");
  fade(3, 1, 0, 19.75, 0.4);
  fade(4, 0, 1, 19.7, 0.4);
  ft(p4, camF(1.22, 9, 1.2, { yPercent: 12 }), camF(1.05, 0, 1, { yPercent: 0 }), 19.7, 1.4, "power3.out");
  settle(p4, 21.1);

  // 05 Automation: follow pulses along the branching circuit.
  ft(p4, cam(1.05, 0, 1, { xPercent: 0 }), cam(1.17, 0, 1, { xPercent: -2.2 }), 21.1, 3.0, "power1.inOut");
  const circuits = stage.querySelectorAll('[data-paths="circuits"] [data-pulse]');
  ft(circuits, { strokeDashoffset: 100 }, { strokeDashoffset: -7, repeat: 2, stagger: { each: 0.12, from: "random" } }, 19.9, 1.6, "power1.inOut");
  // → 06 rise and ease backward above the circuitry.
  ft(p4, camF(1.17, 0, 1, { xPercent: -2.2, yPercent: 0 }), camF(0.9, 7, 0.9, { xPercent: -2.2, yPercent: 7 }), 24.1, 1.0, "power2.in");
  fade(4, 1, 0, 24.75, 0.4);
  fade(5, 0, 1, 24.7, 0.4);
  ft(p5, camF(1.6, 8, 1.2), camF(1.1), 24.7, 1.6, "power3.out");
  settle(p5, 26.3);

  // 06 Enterprise architecture: keep pulling back to reveal the ecosystem.
  ft(p5, cam(1.1), cam(1.0), 26.3, 2.8, "power1.inOut");
  const network = stage.querySelectorAll('[data-paths="network"] [data-pulse]');
  ft(network, { strokeDashoffset: 100 }, { strokeDashoffset: -7, repeat: 2, stagger: { each: 0.1, from: "center" } }, 25.2, 1.4, "power1.inOut");
  ft(glow("core"), { opacity: 0.3, scale: 0.9 }, { opacity: 0.9, scale: 1.15 }, 25.4, 1.6, "sine.inOut").to(glow("core"), { opacity: 0.45, scale: 1, duration: 1.6, ease: "sine.inOut" }, 27.0);
  // → 07 pull back until the network becomes a reflection in the office glass.
  ft(p5, camF(1.0), camF(0.74, 4, 1.1), 29.0, 1.6, "power2.inOut");
  tl.set(scenes[5], { mixBlendMode: "screen", zIndex: 2 }, 29.3);
  fade(5, 1, 0, 29.5, 1.1);
  fade(6, 0, 1, 29.3, 0.8);
  ft(p6, camF(1.14, 3, 0.7), camF(1.03), 29.3, 1.9, "power2.out");
  settle(p6, 31.2);

  // 07 Identity: settle in the office with space on the left for the title.
  ft(p6, cam(1.03), cam(1.075), 31.2, 3.8, "sine.inOut");
  ft(depth("room"), { xPercent: 0 }, { xPercent: -0.9 }, 30.2, 4.8, "sine.inOut");
  ft(glow("desk-lamp"), { opacity: 0.2 }, { opacity: 0.7 }, 30.4, 2.0, "sine.inOut");

  tl.set({}, {}, FILM_DURATION);
  return finish();

  function finish(): Film {
    return {
      render: (t) => {
        tl.time(Math.max(0, Math.min(FILM_DURATION, t)), false);
      },
      dispose: () => {
        tl.kill();
        // Only the properties the timeline wrote; the focal-point variables stay.
        gsap.set([...scenes, ...plates, mullion, flash], { clearProps: "opacity,visibility,transform,filter,mixBlendMode,zIndex" });
        gsap.set(scenes[0], { opacity: 1 });
      },
    };
  }
}

/** Waits until the frames are decoded (or a timeout), so playback never shows a half-loaded image. */
export async function framesReady(stage: HTMLElement, timeoutMs = 5000): Promise<void> {
  const imgs = Array.from(stage.querySelectorAll<HTMLImageElement>("[data-scene] > [data-plate] > picture img"));
  const decode = (img: HTMLImageElement) =>
    img.complete && img.naturalWidth > 0
      ? img.decode().catch(() => undefined)
      : new Promise<void>((res) => {
          img.addEventListener("load", () => void img.decode().catch(() => undefined).then(() => res()), { once: true });
          img.addEventListener("error", () => res(), { once: true });
        });
  await Promise.race([Promise.all(imgs.map(decode)), new Promise((r) => setTimeout(r, timeoutMs))]);
}

/** Paints each parallax canvas from its scene's decoded frame. */
export function paintDepth(stage: HTMLElement): void {
  stage.querySelectorAll<HTMLCanvasElement>("canvas[data-depth]").forEach((c) => {
    const img = c.closest("[data-plate]")?.querySelector<HTMLImageElement>("picture img");
    if (!img || !img.naturalWidth) return;
    const w = Math.min(1280, img.naturalWidth);
    c.width = w;
    c.height = Math.round((w * 941) / 1672);
    c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  });
}
