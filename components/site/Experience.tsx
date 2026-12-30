"use client";
import { useRef, useState } from "react";
import { experience, projects } from "@/lib/content";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { CheckIcon, PinIcon } from "./icons";

export default function Experience() {
  const [sel, setSel] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const job = experience[sel];
  const delivered = projects.filter((p) => job.projectIds?.includes(p.id));

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = experience.length;
    let to = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") to = (i + 1) % n;
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") to = (i - 1 + n) % n;
    if (e.key === "Home") to = 0;
    if (e.key === "End") to = n - 1;
    if (to >= 0) {
      e.preventDefault();
      setSel(to);
      tabs.current[to]?.focus();
    }
  };

  return (
    <section id="experience" className="section-pad relative border-t border-hairline bg-deep" aria-labelledby="experience-title">
      <div className="container-x">
        <SectionHeading
          index="02"
          eyebrow="Experience"
          id="experience-title"
          title="Career timeline"
          description="Professional experience in Microsoft Dynamics CRM and Dynamics 365 development, from 2019 to today."
        />

        <Reveal className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
          {/* timeline / tabs */}
          <div role="tablist" aria-label="Roles" aria-orientation="vertical" className="relative flex gap-3 overflow-x-auto pb-2 lg:flex-col lg:gap-0 lg:overflow-visible lg:pb-0">
            <span aria-hidden="true" className="absolute top-3 bottom-3 left-[7px] hidden w-px bg-hairline-strong lg:block" />
            {experience.map((r, i) => {
              const on = i === sel;
              return (
                <button
                  key={r.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  role="tab"
                  id={`role-tab-${r.id}`}
                  aria-selected={on}
                  aria-controls={`role-panel-${r.id}`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setSel(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={`group relative min-w-[15rem] shrink-0 cursor-pointer rounded-2xl border px-5 py-4 text-left transition-colors lg:min-w-0 lg:rounded-none lg:border-0 lg:py-6 lg:pr-0 lg:pl-10 ${
                    on ? "border-blue/50 bg-blue/10 lg:bg-transparent" : "border-hairline hover:border-hairline-strong"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-[1.85rem] left-0 hidden h-[15px] w-[15px] rounded-full border-2 transition-colors lg:block ${
                      on ? "border-cyan bg-cyan shadow-[0_0_0_6px_rgba(0,212,255,0.15)]" : "border-hairline-strong bg-deep group-hover:border-dim"
                    }`}
                  />
                  <span className="font-mono text-xs tracking-wide text-dim">{r.period}</span>
                  <span className={`font-display mt-1.5 block text-lg font-semibold transition-colors ${on ? "text-text" : "text-dim group-hover:text-text"}`}>
                    {r.company}
                  </span>
                  <span className="mt-0.5 block text-sm text-faint">{r.role}</span>
                  {r.current && (
                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-cyan/10 px-2.5 py-1 text-[0.7rem] font-semibold text-cyan">
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan [animation:film-pulse_2s_ease-in-out_infinite]" />
                      Current
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* panel */}
          <div
            key={job.id}
            role="tabpanel"
            id={`role-panel-${job.id}`}
            aria-labelledby={`role-tab-${job.id}`}
            className="caption-in glass rounded-[28px] p-6 sm:p-9"
          >
            <header className="flex flex-col gap-3 border-b border-hairline pb-6 md:flex-row md:items-start md:justify-between">
              <div>
                <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-text md:text-3xl">{job.role}</h3>
                <p className="mt-1.5 text-base text-dim">
                  {job.company}
                  {job.engagement && <span className="text-faint"> · {job.engagement}</span>}
                </p>
              </div>
              <div className="shrink-0 text-sm text-dim md:text-right">
                <p className="font-mono text-text">{job.period}</p>
                <p className="mt-1 flex items-center gap-1.5 md:justify-end">
                  <PinIcon size={13} className="text-cyan" />
                  {job.location}
                </p>
              </div>
            </header>

            <ul className="mt-7 grid gap-4">
              {job.highlights.map((h) => (
                <li key={h} className="flex gap-3.5 text-[0.95rem] leading-relaxed text-text/85">
                  <CheckIcon size={16} className="mt-1 shrink-0 text-cyan" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>

            {delivered.length > 0 && (
              <div className="mt-8">
                <p className="kicker !text-[0.62rem]">Projects delivered</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {delivered.map((p) => (
                    <li key={p.id}>
                      <a href={`#project-${p.id}`} className="tag no-underline transition-colors hover:border-blue/60 hover:text-text">
                        {p.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6">
              <p className="kicker !text-[0.62rem]">Technology</p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {job.badges.map((b) => (
                  <li key={b} className="tag">
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
