import { aboutFacts, aboutPillars, profile } from "@/lib/content";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import { PinIcon } from "./icons";

export default function About() {
  return (
    <section id="about" className="section-pad relative" aria-labelledby="about-title">
      <div className="container-x">
        <SectionHeading
          index="01"
          eyebrow="About"
          id="about-title"
          title="Senior CRM developer focused on enterprise Dynamics 365 delivery"
        />

        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
          <Reveal className="relative">
            <figure className="relative mx-auto max-w-sm overflow-hidden rounded-[28px] border border-hairline bg-deep lg:mx-0">
              <picture>
                <source srcSet="/images/portrait.avif" type="image/avif" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/portrait.webp"
                  alt="Portrait of Shaik Jahangeer"
                  width={400}
                  height={520}
                  loading="lazy"
                  decoding="async"
                  className="block aspect-[400/520] h-auto w-full object-cover"
                />
              </picture>
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-void via-void/60 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-6">
                <p className="font-display text-xl font-semibold text-text">{profile.name}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-dim">
                  <PinIcon size={14} className="text-cyan" />
                  {profile.location}
                </p>
              </figcaption>
            </figure>
          </Reveal>

          <div>
            <Reveal>
              <p className="font-display text-[clamp(1.25rem,2.2vw,1.65rem)] leading-snug font-medium tracking-[-0.01em] text-text">
                I have spent 7+ years in IT specializing in Microsoft Dynamics CRM and Dynamics 365 development, working
                across Dynamics CRM 2013, 2015 and 2016, Dynamics 365 CE, Dynamics 365 On-Premise 9.1 and Dynamics 365
                Online.
              </p>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-dim md:text-lg">
                My work covers the full lifecycle of a CRM solution: design, customization, server-side and client-side
                logic, integration, deployment and production support. I&apos;m currently a {profile.role} at {profile.company}.
              </p>
            </Reveal>

            <Reveal delay={0.05}>
              <dl className="mt-10 grid grid-cols-2 border-y border-hairline sm:grid-cols-4">
                {aboutFacts.map((f, i) => (
                  <div key={f.label} className={`py-5 ${i % 2 ? "pl-5" : "pr-5"} sm:px-5 sm:first:pl-0 ${i > 0 ? "sm:border-l sm:border-hairline" : ""} ${i < 2 ? "border-b border-hairline sm:border-b-0" : ""}`}>
                    <dt className="kicker !text-[0.62rem]">{f.label}</dt>
                    <dd className="font-display mt-2 text-lg font-semibold text-text">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>

            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {aboutPillars.map((p, i) => (
                <Reveal as="li" key={p.title} delay={0.06 * i}>
                  <span className="font-mono text-xs text-cyan">0{i + 1}</span>
                  <h3 className="font-display mt-2 text-lg font-semibold text-text">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-dim">{p.body}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
