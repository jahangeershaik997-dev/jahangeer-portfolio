import CinematicIntro from "@/components/film/CinematicIntro";
import About from "@/components/site/About";
import ArchitectureSection from "@/components/site/ArchitectureSection";
import Contact from "@/components/site/Contact";
import Experience from "@/components/site/Experience";
import Footer from "@/components/site/Footer";
import Projects from "@/components/site/Projects";
import SiteNav from "@/components/site/SiteNav";
import Skills from "@/components/site/Skills";
import { getFilmManifest } from "@/lib/film/manifest";

export default function Home() {
  const manifest = getFilmManifest();
  return (
    <>
      <a
        href="#about"
        className="sr-only z-[100] rounded-full bg-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <SiteNav />
      <main id="main">
        <CinematicIntro manifest={manifest} />
        <About />
        <Experience />
        <Projects />
        <ArchitectureSection />
        <Skills />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
