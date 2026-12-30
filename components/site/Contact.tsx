import { EMAIL, GITHUB_URL, LINKEDIN_URL, PHONE_DISPLAY, PHONE_TEL, profile, RESUME_PATH } from "@/lib/content";
import Reveal from "./Reveal";
import { DownloadIcon, GitHubIcon, LinkedInIcon, MailIcon, PhoneIcon, PinIcon } from "./icons";

const subject = encodeURIComponent("Dynamics 365 opportunity");

const row =
  "group flex min-h-[4.5rem] items-center gap-4 border-b border-hairline py-4 no-underline transition-colors last:border-b-0 hover:text-text";

export default function Contact() {
  return (
    <section id="contact" className="section-pad relative overflow-hidden border-t border-hairline" aria-labelledby="contact-title">
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 left-1/2 h-[34rem] w-[60rem] -translate-x-1/2 rounded-full bg-blue/15 blur-[120px]" />
      <div className="container-x relative grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-20">
        <Reveal>
          <p className="kicker">
            <span className="text-cyan">06</span>
            <span aria-hidden="true" className="h-px w-8 bg-hairline-strong" />
            Contact
          </p>
          <h2 id="contact-title" className="font-display mt-5 text-[clamp(2.4rem,6vw,4.8rem)] leading-[1] font-semibold tracking-[-0.04em] text-balance text-text">
            Let&apos;s talk about your Dynamics 365 work
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-dim md:text-lg">
            Open to conversations about senior Dynamics 365 CE/CRM development, integrations and Power Platform delivery.
            Email is the fastest way to reach me.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href={`mailto:${EMAIL}?subject=${subject}`} className="btn btn-primary">
              <MailIcon size={16} />
              Send an email
            </a>
            <a href={RESUME_PATH} download className="btn btn-ghost">
              <DownloadIcon size={15} />
              Download Resume
            </a>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="glass self-end rounded-[28px] px-6 sm:px-8">
          <ul className="text-dim">
            <li>
              <a href={`mailto:${EMAIL}`} className={row}>
                <MailIcon className="shrink-0 text-cyan" />
                <span className="min-w-0">
                  <span className="kicker block !text-[0.6rem]">Email</span>
                  <span className="mt-1 block truncate text-[0.95rem] font-medium text-text">{EMAIL}</span>
                </span>
              </a>
            </li>
            <li>
              <a href={`tel:${PHONE_TEL}`} className={row}>
                <PhoneIcon className="shrink-0 text-cyan" />
                <span>
                  <span className="kicker block !text-[0.6rem]">Mobile</span>
                  <span className="mt-1 block text-[0.95rem] font-medium text-text">{PHONE_DISPLAY}</span>
                </span>
              </a>
            </li>
            <li>
              <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" className={row}>
                <LinkedInIcon className="shrink-0 text-cyan" />
                <span>
                  <span className="kicker block !text-[0.6rem]">LinkedIn</span>
                  <span className="mt-1 block text-[0.95rem] font-medium text-text">Connect on LinkedIn</span>
                </span>
              </a>
            </li>
            <li>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={row}>
                <GitHubIcon className="shrink-0 text-cyan" />
                <span>
                  <span className="kicker block !text-[0.6rem]">GitHub</span>
                  <span className="mt-1 block text-[0.95rem] font-medium text-text">View on GitHub</span>
                </span>
              </a>
            </li>
            <li className={row}>
              <PinIcon size={18} className="shrink-0 text-cyan" />
              <span>
                <span className="kicker block !text-[0.6rem]">Location</span>
                <span className="mt-1 block text-[0.95rem] font-medium text-text">{profile.location}</span>
              </span>
            </li>
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
