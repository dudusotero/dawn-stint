import './style.css';
import { installDebugApi } from './debug/api';
import { readUrlFlags } from './debug/flags';
import { createStage } from './render/stage';
import { TEXT, pickLanguage } from './ui/text';

const flags = readUrlFlags(window.location.search);
// Randomness is picked here, in the adapter; the game rules only ever receive the seed.
const seed = flags.seed ?? crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
const language = pickLanguage(navigator.languages);
const text = TEXT[language];

document.documentElement.lang = language;
document.querySelector('#title-name')!.textContent = text.gameName;
document.querySelector('#title-note')!.textContent = text.titleNote;

try {
  const stage = createStage(document.querySelector<HTMLCanvasElement>('#stage')!);
  window.addEventListener('resize', stage.resize);
} catch (error) {
  // A browser without WebGL still shows the title over the page background.
  console.warn('3D is not available in this browser.', error);
}

if (flags.debug) {
  installDebugApi(() => ({ scene: 'title', seed, language, ready: false }));
}
