import Image from "next/image";
import { certification, education, skillCategories } from "@/lib/content";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { ExternalIcon } from "./icons";

export default function Skills() {
  return (
    <section id="skills" className="section-pad relative border-t border-hairline bg-deep" aria-labelledby="skills-title">
      <div className="container-x">
        <SectionHeading
          index="05"
          eyebrow="Skills"
          id="skills-title"
          title="Technical skills"
          description="The platforms, languages and tools I use across Dynamics 365, Dataverse, Power Platform and Azure."
        />

        <div className="grid gap-px overflow-hidden rounded-[28px] border border-hairline bg-hairline sm:grid-cols-2 xl:grid-cols-3">
          {skillCategories.map((c, i) => (
            <Reveal key={c.title} delay={0.03 * (i % 3)} className="bg-deep p-6 sm:p-7">
              <h3 className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-cyan">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-display text-base font-semibold text-text">{c.title}</span>
              </h3>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {c.items.map((s) => (
                  <li key={s} className="tag">
                    {s}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>

        {/* certification + education */}
        <div id="certifications" className="mt-20 scroll-mt-24 grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Reveal className="glass grid overflow-hidden rounded-[28px] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="relative bg-void/60 p-5">
              <Image
                src={certification.image}
                alt="PL-400 Microsoft Power Platform Developer Associate certificate"
                width={1039}
                height={636}
                sizes="(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 90vw"
                className="h-auto w-full rounded-xl"
              />
            </div>
            <div className="flex flex-col justify-center p-7 sm:p-9">
              <p className="kicker !text-[0.62rem]">Certification</p>
              <h3 className="font-display mt-3 text-2xl leading-tight font-semibold tracking-[-0.02em] text-text">
                {certification.name}
              </h3>
              <p className="mt-2 text-sm text-dim">{certification.issuer}</p>
              <a
                href={certification.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost mt-7 self-start"
              >
                Verify on Microsoft Learn
                <ExternalIcon />
              </a>
            </div>
          </Reveal>
          <Reveal delay={0.06} className="glass flex flex-col justify-center rounded-[28px] p-7 sm:p-9">
            <p className="kicker !text-[0.62rem]">Education</p>
            <h3 className="font-display mt-3 text-2xl font-semibold tracking-[-0.02em] text-text">{education.degree}</h3>
            <p className="mt-2 text-sm text-dim">{education.institution}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
