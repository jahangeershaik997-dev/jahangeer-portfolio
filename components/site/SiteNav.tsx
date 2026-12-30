"use client";
import { useEffect, useState } from "react";
import { navSections, RESUME_PATH } from "@/lib/content";
import { CloseIcon, DownloadIcon, MenuIcon } from "./icons";

/**
 * Site navigation. Hidden while the film fills the screen (the film has its
 * own top bar), it slides in once the visitor scrolls into the portfolio.
 */
export default function SiteNav() {
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > window.innerHeight * 0.75);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const els = navSections
      .map((l) => document.getElementById(l.href.slice(1)))
      .filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const v = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (v) setActive(`#${v.target.id}`);
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: [0, 0.25, 0.5] },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const visible = shown || open;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-[90] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0"
      }`}
      // Hidden from keyboard and screen readers while the film shows its own bar.
      inert={!visible}
    >
      <div className="border-b border-hairline bg-void/75 backdrop-blur-xl">
        <nav aria-label="Primary" className="container-x flex h-16 items-center justify-between gap-4">
          <a href="#home" className="flex items-center gap-3 no-underline">
            <span className="font-display grid h-9 w-9 place-items-center rounded-full border border-hairline-strong text-[0.72rem] font-bold text-text">
              SJ
            </span>
            <span className="hidden text-sm font-semibold text-text sm:block">Shaik Jahangeer</span>
          </a>
          <ul className="hidden items-center gap-1 lg:flex">
            {navSections.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  aria-current={active === l.href ? "location" : undefined}
                  className={`rounded-full px-3.5 py-2 text-[0.84rem] font-medium no-underline transition-colors ${
                    active === l.href ? "bg-text/8 text-text" : "text-dim hover:text-text"
                  }`}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <a href={RESUME_PATH} download className="btn btn-primary !min-h-10 !px-4 !py-2 text-[0.8rem]">
              <DownloadIcon size={15} />
              <span>Resume</span>
            </a>
            <button
              type="button"
              className="ctl lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
            >
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </nav>
        {open && (
          <ul id="mobile-nav" className="container-x grid gap-1 pb-4 lg:hidden">
            {navSections.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-12 items-center rounded-xl px-4 text-base font-medium no-underline ${
                    active === l.href ? "bg-blue/15 text-text" : "text-dim hover:bg-text/5 hover:text-text"
                  }`}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}
