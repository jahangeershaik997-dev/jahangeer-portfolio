/**
 * The film's storyboard: seven five-second chapters. Timings drive the GSAP
 * timeline, the captions, the progress bar and the chapter buttons, so they
 * never drift apart.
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
    title: "Hyderabad",
    description: "The city after dark, and one lit office.",
    caption: "Hyderabad, India",
    subtitle: "Shaik Jahangeer",
  },
  {
    index: 1,
    start: 5,
    end: 10,
    title: "Workspace",
    description: "Through the window to the desk.",
    caption: "My workspace",
    subtitle: "Dynamics 365 development",
  },
  {
    index: 2,
    start: 10,
    end: 15,
    title: "Business logic",
    description: "Into the cube on the monitor.",
    caption: "Business logic",
    subtitle: "C# plugins and JavaScript",
  },
  {
    index: 3,
    start: 15,
    end: 20,
    title: "CRM ecosystem",
    description: "Customer records and the sales pipeline.",
    caption: "Customer journeys",
    subtitle: "From first contact to opportunity",
  },
  {
    index: 4,
    start: 20,
    end: 25,
    title: "Automation",
    description: "Light travelling through the circuits.",
    caption: "Automation",
    subtitle: "Power Automate and Azure Functions",
  },
  {
    index: 5,
    start: 25,
    end: 30,
    title: "Architecture",
    description: "The connected technology ecosystem.",
    caption: "Integration",
    subtitle: "Connecting CRM to external systems",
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
