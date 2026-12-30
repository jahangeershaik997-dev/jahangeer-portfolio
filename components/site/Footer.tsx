import { GITHUB_URL, LINKEDIN_URL, profile, RESUME_PATH } from "@/lib/content";
import ReplayLink from "./ReplayLink";
import { GitHubIcon, LinkedInIcon } from "./icons";

export default function Footer() {
  return (
    <footer className="border-t border-hairline py-10">
      <div className="container-x flex flex-col gap-6 text-sm text-dim md:flex-row md:items-center md:justify-between">
        <p>
          © {new Date().getFullYear()} {profile.name}. {profile.title}.
        </p>
        <div className="flex flex-wrap items-center gap-5">
          <ReplayLink />
          <a href={RESUME_PATH} download className="no-underline hover:text-text">
            Resume
          </a>
          <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="hover:text-text">
            <LinkedInIcon />
          </a>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-text">
            <GitHubIcon />
          </a>
        </div>
      </div>
    </footer>
  );
}
