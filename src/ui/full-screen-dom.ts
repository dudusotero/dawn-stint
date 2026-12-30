/**
 * Full screen (spec 040), the adapter over `document` and `window`: reads what the browser supports
 * (`fullScreenOffer`), enters and leaves full screen on a press, asks again for a saved choice on
 * the first press of a visit and after the page is shown again, and reports every change of the
 * screen. It holds no setting: `main.ts` keeps the saved choice and saves it from `onChange`.
 * Nothing touches the DOM at import.
 */
import {
  fullScreenOffer,
  savedAfterChange,
  shouldRestore,
  type FullScreenFeatures,
  type FullScreenOffer,
} from './full-screen';

export interface FullScreenHooks {
  /** The saved choice now. */
  saved(): boolean;
  /** The saved choice to keep, after a change or a refused press. */
  setSaved(on: boolean): void;
  /** The page entered or left full screen (also by Esc, a gesture or the system). */
  onChange(): void;
}

export interface FullScreenView {
  readonly offer: FullScreenOffer;
  readonly active: boolean;
  readonly restorePending: boolean;
  readonly hiddenSinceEntry: boolean;
  readonly lineShown: boolean;
}

export interface FullScreen {
  offer(): FullScreenOffer;
  /** The page is in full screen by the API. */
  active(): boolean;
  /** A press of the options' button, called inside the gesture (plan D3, D4). */
  press(): void;
  /** Called inside every activating gesture: asks again for a saved "on" (plan D6). */
  restore(): void;
  /** Hides the home-screen line (the options screen closed). */
  hideLine(): void;
  view(): FullScreenView;
  dispose(): void;
}

type Target = Pick<Window, 'matchMedia' | 'navigator'> & { readonly document: Document };

/**
 * Keeps Chrome's automatic install bar from opening over the scoreboard and the brake in the middle
 * of a race: every `beforeinstallprompt` is cancelled and not kept, so the game shows no install
 * invite of its own (spec 040 FR-005); the browser menu's own install stays.
 */
export function blockInstallPrompt(target: Pick<EventTarget, 'addEventListener'>): void {
  target.addEventListener('beforeinstallprompt', (event) => event.preventDefault());
}

export function createFullScreen(target: Target, hooks: FullScreenHooks): FullScreen {
  const { document } = target;
  const root = document.documentElement;
  const standaloneQuery = target.matchMedia('(display-mode: standalone)');
  const fullscreenQuery = target.matchMedia('(display-mode: fullscreen)');
  let restorePending = true;
  let hiddenSinceEntry = false;
  let lineShown = false;
  let wasActive = document.fullscreenElement != null;

  const active = (): boolean => document.fullscreenElement != null;
  const features = (): FullScreenFeatures => ({
    api: typeof root.requestFullscreen === 'function',
    enabled: document.fullscreenEnabled === true,
    active: active(),
    standalone: (target.navigator as { standalone?: unknown }).standalone === true,
    standaloneMode: standaloneQuery.matches,
    fullscreenMode: fullscreenQuery.matches,
  });
  const offer = (): FullScreenOffer => fullScreenOffer(features());

  /** Asks for full screen; resolves false when the browser refuses. */
  const enter = (): Promise<boolean> => {
    try {
      return root.requestFullscreen({ navigationUI: 'hide' }).then(
        () => true,
        () => false,
      );
    } catch {
      return Promise.resolve(false);
    }
  };

  const onFullscreenChange = (): void => {
    const now = active();
    if (now === wasActive) return;
    wasActive = now;
    hooks.setSaved(savedAfterChange(hooks.saved(), now, hiddenSinceEntry));
    if (now) hiddenSinceEntry = false;
    hooks.onChange();
  };
  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      if (active() || wasActive) hiddenSinceEntry = true;
    } else {
      restorePending = true;
    }
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    offer,
    active,
    press() {
      const now = offer();
      if (now === 'addToHome') {
        lineShown = true;
        return;
      }
      if (now !== 'switch') return;
      if (active()) {
        void document.exitFullscreen().catch(() => undefined);
        return;
      }
      void enter().then((ok) => {
        if (!ok) hooks.setSaved(false);
      });
    },
    restore() {
      if (!shouldRestore(restorePending, hooks.saved(), offer(), active())) return;
      restorePending = false;
      void enter().then((ok) => {
        // A refusal changes nothing else: the next press tries again (FR-004).
        if (!ok) restorePending = true;
      });
    },
    hideLine() {
      lineShown = false;
    },
    view: () => ({
      offer: offer(),
      active: active(),
      restorePending,
      hiddenSinceEntry,
      lineShown,
    }),
    dispose() {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
