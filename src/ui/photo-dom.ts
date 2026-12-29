/**
 * The photo of the fine (spec 037 FR-005, plan D10): a print made once at load (a white border, the
 * picture's canvas, which the stage writes, and a caption with the speed and the overtakes added),
 * wiped in and out inside its own box so it never covers anything else on its way, still with Reduce
 * effects. A hidden live text reads "Fined: {speed} km/h, +{added}" once per fine. It takes no
 * pointer. Where it goes is `photo-layout.ts`'s decision, when it shows `radar-look.ts`'s.
 */
import type { Rect } from './menu-layout';
import { PHOTO_BORDER, captionHeight, captionWidth, type PhotoPlace } from './photo-layout';

/** The picture's backing size, px (3 : 2, the largest size shown). */
export const PHOTO_CANVAS = Object.freeze({ width: 336, height: 224 });

export interface PhotoView {
  readonly rect: Rect;
  readonly picture: Rect;
  readonly speed: string;
  readonly added: string;
  readonly text: string;
  readonly reveal: number;
}

export interface PhotoDom {
  /** The picture's 2D context, for the stage. */
  readonly context: CanvasRenderingContext2D | null;
  /**
   * Shows the print at `place` uncovered by `reveal` (0 to 1), or hides it with `place` null; `fine`
   * changes the texts and the live announcement once per fine.
   */
  set(
    place: PhotoPlace | null,
    reveal: number,
    fine: object | null,
    speed: string,
    added: string,
    accessible: string,
  ): void;
  view(): PhotoView | null;
}

export function createPhotoDom(root: HTMLElement): PhotoDom {
  const element = document.createElement('div');
  element.className = 'fine-photo';
  element.setAttribute('aria-hidden', 'true');
  element.hidden = true;
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_CANVAS.width;
  canvas.height = PHOTO_CANVAS.height;
  canvas.className = 'fine-photo-picture';
  const caption = document.createElement('div');
  caption.className = 'fine-photo-caption';
  const speedText = document.createElement('span');
  const addedText = document.createElement('span');
  addedText.className = 'fine-photo-added';
  caption.append(speedText, addedText);
  element.append(canvas, caption);
  // Read once per fine, never shown.
  const live = document.createElement('div');
  live.className = 'visually-hidden';
  live.setAttribute('aria-live', 'polite');
  root.append(element, live);

  const context = canvas.getContext('2d');
  let drawnFine: object | null = null;
  let drawnPlace: PhotoPlace | null = null;
  let drawnReveal = -1;
  let text = '';

  return {
    context,
    set(place, reveal, fine, speed, added, accessible) {
      if (place === null) {
        element.hidden = true;
        drawnPlace = null;
        return;
      }
      if (fine !== drawnFine) {
        drawnFine = fine;
        speedText.textContent = speed;
        addedText.textContent = added;
        text = accessible;
        live.textContent = accessible;
      }
      if (place !== drawnPlace) {
        drawnPlace = place;
        const { rect, picture, captionPx, form } = place;
        element.classList.toggle('is-beside', form === 'beside');
        element.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
        element.style.width = `${rect.width}px`;
        element.style.height = `${rect.height}px`;
        element.style.padding = `${PHOTO_BORDER}px`;
        canvas.style.width = `${picture.width}px`;
        canvas.style.height = `${picture.height}px`;
        caption.style.height = form === 'beside' ? '' : `${captionHeight(captionPx)}px`;
        caption.style.width = form === 'beside' ? `${captionWidth(captionPx)}px` : '';
        caption.style.fontSize = `${captionPx}px`;
      }
      element.hidden = false;
      if (reveal !== drawnReveal) {
        drawnReveal = reveal;
        element.style.clipPath = reveal >= 1 ? '' : `inset(0 ${(1 - reveal) * 100}% 0 0)`;
      }
    },
    view() {
      if (drawnPlace === null) return null;
      return {
        rect: { ...drawnPlace.rect },
        picture: { ...drawnPlace.picture },
        speed: speedText.textContent ?? '',
        added: addedText.textContent ?? '',
        text,
        reveal: drawnReveal,
      };
    },
  };
}
