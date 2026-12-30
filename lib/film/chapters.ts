/**
 * The film's storyboard. Shared by every playback mode (real-time 3D, video,
 * static), so timings, captions and controls never drift apart.
 *
 * Captions are rendered as HTML overlays, never baked into the film.
 */
export type Chapter = {
  index: number;
  /** Seconds from the start of the film. */
  start: number;
  end: number;
  /** Short name shown in the chapter indicator and progress bar. */
  title: string;
  /** One-line description shown under the chapter title. */
  description: string;
  /** Large caption over the film. Chapter 7 renders the identity block instead. */
  caption?: string;
  subtitle?: string;
};

export const FILM_DURATION = 35;

export const chapters: Chapter[] = [
  {
    index: 0,
    start: 0,
    end: 5,
    title: "The Beginning",
    description: "Scattered records, documents and signals.",
    caption: "Every business starts with data.",
  },
  {
    index: 1,
    start: 5,
    end: 10,
    title: "Connection",
    description: "Disconnected data organises into one network.",
    caption: "I bring it together.",
  },
  {
    index: 2,
    start: 10,
    end: 15,
    title: "Dynamics 365",
    description: "Records, pipelines, process flows and relationships.",
    caption: "Microsoft Dynamics 365",
    subtitle: "Turning complexity into clarity.",
  },
  {
    index: 3,
    start: 15,
    end: 20,
    title: "Engineering",
    description: "C# plugins, JavaScript and business rules.",
    caption: "Engineering business logic.",
  },
  {
    index: 4,
    start: 20,
    end: 25,
    title: "Integration",
    description: "Azure Functions, Power Automate and REST APIs.",
    caption: "Connecting systems.",
  },
  {
    index: 5,
    start: 25,
    end: 30,
    title: "Architecture",
    description: "Every layer working as one platform.",
    caption: "Building scalable solutions.",
  },
  {
    index: 6,
    start: 30,
    end: 35,
    title: "Identity",
    description: "Senior Microsoft Dynamics 365 CE/CRM Developer.",
  },
];

export function chapterAt(t: number): Chapter {
  for (let i = chapters.length - 1; i >= 0; i--) {
    if (t >= chapters[i].start) return chapters[i];
  }
  return chapters[0];
}

export function formatTime(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `0:${String(s).padStart(2, "0")}`;
}
