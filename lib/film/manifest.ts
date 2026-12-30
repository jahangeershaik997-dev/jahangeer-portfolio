import fs from "node:fs";
import path from "node:path";
import { filmAssets } from "./config";

/**
 * Which film assets exist in /public, checked at build time on the server so
 * the browser never requests a file that isn't there (no 404s, no broken
 * <video> elements). Drop files into public/assets/film and rebuild.
 */
export type FilmManifest = {
  poster: string | null;
  videos: Partial<Record<"desktop" | "laptop" | "mobile" | "light", string>>;
};

export function getFilmManifest(): FilmManifest {
  const exists = (url: string) => {
    try {
      return fs.statSync(path.join(process.cwd(), "public", url)).size > 0;
    } catch {
      return false;
    }
  };
  const videos: FilmManifest["videos"] = {};
  (["desktop", "laptop", "mobile", "light"] as const).forEach((k) => {
    if (exists(filmAssets[k])) videos[k] = filmAssets[k];
  });
  return { poster: exists(filmAssets.poster) ? filmAssets.poster : null, videos };
}
