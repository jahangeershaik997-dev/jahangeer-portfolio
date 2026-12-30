"use client";
import { useEffect, useState } from "react";
import { projects, projectCountWord, type Project } from "@/lib/content";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { CheckIcon } from "./icons";

function Detail({ p }: { p: Project }) {
  return (
    <div className="caption-in">
      <div className="flex flex-wrap items-center gap-2">
        {p.environment.map((e) => (
          <span key={e} className="rounded-full border border-blue/40 bg-blue/10 px-3 py-1 text-xs font-medium text-text/90">
            {e}
          </span>
        ))}
        {p.teamSize !== undefined && (
          <span className="rounded-full border border-hairline px-3 py-1 text-xs font-medium text-dim">
            {p.teamSize === 1 ? "Solo build" : `Team of ${p.teamSize}`}
          </span>
        )}
      </div>

      <div className="mt-8 grid gap-8">
        <div>
          <p className="kicker !text-[0.62rem]">Business context</p>
          <p className="mt-3 text-lg leading-relaxed text-text/90">{p.context}</p>
        </div>
        <div>
          <p className="kicker !text-[0.62rem]">Technical approach</p>
          <ul className="mt-4 grid gap-3">
            {p.responsibilities.map((r) => (
              <li key={r} className="flex gap-3 text-[0.95rem] leading-relaxed text-dim">
                <CheckIcon size={15} className="mt-1 shrink-0 text-cyan" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="kicker !text-[0.62rem]">Technologies</p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {p.technology.map((t) => (
              <li key={t} className="tag">
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function Projects() {
  const [sel, setSel] = useState(0);

  // Deep links such as #project-hw (used by the experience section) select the project.
  useEffect(() => {
    const fromHash = () => {
      const i = projects.findIndex((p) => `#project-${p.id}` === window.location.hash);
      if (i >= 0) setSel(i);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  const active = projects[sel];

  return (
    <section id="projects" className="section-pad relative" aria-labelledby="projects-title">
      <div className="container-x">
        <SectionHeading
          index="03"
          eyebrow="Featured projects"
          id="projects-title"
          title="Enterprise CRM project case studies"
          description={`${projectCountWord} Dynamics 365, Dataverse and Power Platform implementations, covering customization, plugins, integrations, low-code apps, AI, reporting and deployment.`}
        />

        <Reveal className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <ol className="border-t border-hairline">
            {projects.map((p, i) => {
              const on = i === sel;
              return (
                <li key={p.id} id={`project-${p.id}`} className="scroll-mt-24 border-b border-hairline">
                  <button
                    type="button"
                    onClick={() => setSel(i)}
                    aria-expanded={on}
                    aria-controls={`project-detail-${p.id}`}
                    className="group flex w-full cursor-pointer items-baseline gap-5 py-6 text-left"
                  >
                    <span className={`font-mono text-sm transition-colors ${on ? "text-cyan" : "text-faint"}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={`font-display flex-1 text-xl leading-snug font-semibold tracking-[-0.015em] transition-colors md:text-2xl ${
                        on ? "text-text" : "text-dim group-hover:text-text"
                      }`}
                    >
                      {p.name}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`hidden h-px self-center transition-all duration-500 lg:block ${on ? "w-10 bg-cyan" : "w-4 bg-hairline-strong"}`}
                    />
                  </button>
                  {on && (
                    <div id={`project-detail-${p.id}`} className="pb-8 lg:hidden">
                      <Detail p={p} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="hidden lg:block">
            <div className="glass sticky top-24 rounded-[28px] p-9" aria-live="polite">
              <p className="font-mono text-xs text-faint">
                CASE {String(sel + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
              </p>
              <h3 className="font-display mt-3 mb-6 text-3xl font-semibold tracking-[-0.025em] text-text">{active.name}</h3>
              <Detail key={active.id} p={active} />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
