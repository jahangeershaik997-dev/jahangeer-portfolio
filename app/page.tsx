import { preload } from "react-dom";
import CinematicIntro from "@/components/film/CinematicIntro";
import About from "@/components/site/About";
import ArchitectureSection from "@/components/site/ArchitectureSection";
import Contact from "@/components/site/Contact";
import Experience from "@/components/site/Experience";
import Footer from "@/components/site/Footer";
import Projects from "@/components/site/Projects";
import SiteNav from "@/components/site/SiteNav";
import Skills from "@/components/site/Skills";

export default function Home() {
  // Frame 01 is the first paint and the LCP image: fetch it before the CSS settles.
  preload("/film/frame-01-1672.avif", {
    as: "image",
    type: "image/avif",
    fetchPriority: "high",
    imageSrcSet: "/film/frame-01-960.avif 960w, /film/frame-01-1672.avif 1672w",
    imageSizes: "max(100vw, 178vh)",
  });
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
        <CinematicIntro />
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
