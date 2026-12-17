/**
 * Registers the game's typeface from the asset manifest (research R9): Barlow Condensed 800 italic
 * for the logo and the buttons, 600 upright for smaller texts, both with `display: 'swap'`, so the
 * heavy system sans-serif named after it in the CSS shows while a file loads. A file that fails to
 * load is warned about and the fallback stays; nothing is fetched from another site.
 */
import { FONTS, type FontKey } from '../assets/manifest';

const KEYS: readonly FontKey[] = ['font.display', 'font.text'];

/** Adds both faces to `document.fonts` and starts their loads; resolves when both have settled. */
export function registerFonts(fonts: FontFaceSet = document.fonts): Promise<void> {
  const loads = KEYS.map((key) => {
    const source = FONTS[key];
    const face = new FontFace(source.family, `url(${JSON.stringify(source.url)}) format('woff2')`, {
      weight: String(source.weight),
      style: source.style,
      display: 'swap',
    });
    fonts.add(face);
    return face.load().then(
      () => undefined,
      (error: unknown) => console.warn(`Font ${key} did not load; using the fallback.`, error),
    );
  });
  return Promise.all(loads).then(() => undefined);
}
