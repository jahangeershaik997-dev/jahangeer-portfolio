import Reveal from "./Reveal";

export default function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  id,
}: {
  index: string;
  eyebrow: string;
  title: string;
  description?: string;
  id: string;
}) {
  return (
    <Reveal className="mb-14 grid gap-6 md:mb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-end lg:gap-16">
      <div>
        <p className="kicker">
          <span className="text-cyan">{index}</span>
          <span aria-hidden="true" className="h-px w-8 bg-hairline-strong" />
          {eyebrow}
        </p>
        <h2 id={id} className="font-display mt-5 text-[clamp(2rem,4.6vw,3.6rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance text-text">
          {title}
        </h2>
      </div>
      {description && <p className="max-w-xl text-base leading-relaxed text-dim md:text-lg lg:pb-2">{description}</p>}
    </Reveal>
  );
}
