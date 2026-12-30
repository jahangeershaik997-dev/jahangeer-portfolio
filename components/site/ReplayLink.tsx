"use client";

/** Footer link that scrolls back up and replays the intro film. */
export default function ReplayLink() {
  return (
    <a
      href="#home"
      className="no-underline hover:text-text"
      onClick={() => {
        // Let the scroll start, then replay once the film is back on screen.
        setTimeout(() => window.__film?.seek(0), 50);
        setTimeout(() => window.__film?.play(), 700);
      }}
    >
      Replay intro
    </a>
  );
}
