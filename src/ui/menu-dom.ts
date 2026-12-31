/**
 * The menu's DOM adapter (research R8, plan.md "Adapters"): it creates the `#menu` layer's elements
 * once at load (the logo, every button of every screen and the volume's value), places them at the
 * rectangles of `menuLayout`, and on each frame writes `transform`, `opacity` and `filter` from
 * `buttonPose`, only when a value changed, so a settled menu costs no style write. It holds no rule:
 * the screen machine (`screens.ts`) decides what is on top, highlighted and pressed, and presses are
 * read on `window` and hit-tested on the layout (`src/input/menu-input.ts`), never on these elements.
 */
import { buttonPose, highlightShare, LEAVE_MS, menuLeaving, type ButtonPose } from './menu-anim';
import {
  menuLayout,
  type MenuLayout,
  type MenuScreen,
  type RaceArea,
  type Rect,
  roomAbove,
} from './menu-layout';
import { buttonsOf, type ButtonId, type ScreenState } from './screens';
import type { Settings } from './settings';
import { CAR_NAME, TEXT, type Language } from './text';
import { createTrophyMark } from './trophy';
import { MIN_LINE_PX } from './full-screen';

const MENU_SCREENS: readonly MenuScreen[] = [
  'first',
  'title',
  'options',
  'result',
  'pause',
  'giveUp',
  'achievements',
  'car',
];
/** The screens with no logo: their texts are in its place, or below the horizon. */
const NO_LOGO: ReadonlySet<MenuScreen | null> = new Set([
  null,
  'result',
  'pause',
  'giveUp',
  'achievements',
  'car',
]);

/** The logo's font size as a share of its plate's height, and at most its width over this. */
const LOGO_FONT_SHARE = 0.55;
const LOGO_WIDTH_EMS = 7.8;

/** A button as the debug snapshot reports it (contracts/debug-api.md, `menu.buttons`). */
export interface MenuButtonView {
  readonly id: ButtonId;
  /** As drawn, in the current language. */
  readonly label: string;
  /** `getBoundingClientRect()`, transforms included. */
  readonly rect: Rect;
  readonly highlighted: boolean;
  readonly settled: boolean;
}

export interface MenuRects {
  /** The buttons drawn now, in their order; [] when no menu is drawn. */
  readonly buttons: readonly MenuButtonView[];
  /** The logo's rectangle, or null when it is not drawn. */
  readonly logo: Rect | null;
  /** The title screen's best line as drawn, or null when it is not (spec 007). */
  readonly best: {
    readonly text: string;
    readonly rect: Rect;
    /** The trophy mark after the line, or null (spec 011 FR-006). */
    readonly trophy: { readonly rect: Rect } | null;
  } | null;
  /** The pause's heading or question (spec 017) or the car's name (spec 022) as drawn, or null. */
  readonly plate: {
    readonly text: string;
    readonly rect: Rect;
    readonly fontPx: number;
  } | null;
  /** The car screen's line under the name as drawn (spec 053 FR-007), or null. */
  readonly note?: { readonly text: string; readonly rect: Rect; readonly px: number } | null;
}

export interface MenuDom {
  /**
   * Places the elements of `screen` for a viewport of `width` × `height` CSS px (and on resize);
   * `area` is the race's, for the pause's screens.
   */
  layout(screen: MenuScreen, width: number, height: number, area: RaceArea): void;
  /** Turns on the touch controls' options (the sides button, spec 006); lays the menu out again. */
  setTouch(on: boolean): void;
  /**
   * Shows the screen on top and writes the poses at menu clock `nowMs`. On the race screen (after
   * Play) the last menu leaves over `LEAVE_MS`, then the layer hides.
   */
  update(state: ScreenState, nowMs: number, reducedMotion: boolean): void;
  /**
   * Writes every label in the settings' language: the language button names the other language,
   * the volume's value shows the volume, the mute button the sound's state, the car's name its car.
   */
  setLabels(settings: Settings): void;
  /** The state the standings' switch shows: the room is open to everyone (spec 015). */
  setSwitch(on: boolean): void;
  /** The standings' Rematch shows as pressed: this player is ready for the rematch (spec 051 FR-005). */
  setReady(on: boolean): void;
  /**
   * The full-screen button (spec 040): its label, whether it shows the share icon with the label as
   * the home-screen line, and the switch's state (null where it is no switch).
   */
  setFullScreen(label: string, line: boolean, checked: boolean | null): void;
  /** Share's label on the race of the day's result: "Share", or "Copied" for 2 s (spec 043 FR-007). */
  setShareLabel(label: string): void;
  /**
   * The invite's label (spec 051 FR-001): on one line, and on two where the layout says so; "Copied"
   * and the others are given the same on both.
   */
  setInviteLabel(oneLine: string, twoLines: string): void;
  /** The home-screen line's font size as laid out. */
  linePx(): number;
  rects(): MenuRects;
  /**
   * The title screen's best-result line, or null for none (spec 007 FR-006), with the trophy mark
   * after it when `trophy` (the best has 5 days or more, spec 011 FR-006).
   */
  setBest(text: string | null, trophy?: boolean): void;
  /** Every element drawn now has reached its end pose. */
  settled(): boolean;
}

interface Item {
  readonly element: HTMLElement;
  /** The style last written, so an unchanged pose writes nothing. */
  transform: string;
  opacity: string;
  filter: string;
  settled: boolean;
  /** How much of the highlight's lift and tilt it gets where it is placed (`highlightShare`). */
  share: number;
}

const OTHER: Readonly<Record<Language, Language>> = { en: 'pt', pt: 'en' };

function item(root: HTMLElement, className: string): Item {
  const element = document.createElement('div');
  element.className = `menu-item ${className}`;
  element.hidden = true;
  root.append(element);
  return { element, transform: '', opacity: '', filter: '', settled: true, share: 1 };
}

function place(element: HTMLElement, rect: Rect): void {
  const style = element.style;
  style.left = `${rect.x}px`;
  style.top = `${rect.y}px`;
  style.width = `${rect.width}px`;
  style.height = `${rect.height}px`;
}

function write(target: Item, pose: ButtonPose): void {
  const transform = `translateY(${-pose.liftPx}px) rotate(${pose.tiltDeg}deg) scale(${pose.scale})`;
  const opacity = String(pose.opacity);
  const filter = pose.brightness === 1 ? 'none' : `brightness(${pose.brightness})`;
  const style = target.element.style;
  if (transform !== target.transform) style.transform = target.transform = transform;
  if (opacity !== target.opacity) style.opacity = target.opacity = opacity;
  if (filter !== target.filter) style.filter = target.filter = filter;
  target.settled = pose.settled;
}

const SVG = 'http://www.w3.org/2000/svg';

/** The share icon of the home-screen line: a box open at the top with an arrow up, drawn by the game. */
function createShareIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('share-icon');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M5.5 6.5H3.5V14.5H12.5V6.5H10.5M8 10V1.5M5 4.5L8 1.5L11 4.5');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function rectOf(element: Element): Rect {
  const box = element.getBoundingClientRect();
  return { x: box.x, y: box.y, width: box.width, height: box.height };
}

/** Creates the menu's elements inside `root` (the page's `#menu`), all hidden until `update`. */
export function createMenuDom(root: HTMLElement): MenuDom {
  const logo = item(root, 'menu-logo');
  const buttons = new Map<MenuScreen, Map<ButtonId, Item>>();
  for (const screen of MENU_SCREENS) {
    const ofScreen = new Map<ButtonId, Item>();
    // Every button a screen can show; the options' sides button is shown only with touch on.
    for (const id of new Set([
      ...buttonsOf(screen, true, false, false, false, true),
      ...buttonsOf(screen, true, true, true, true),
      ...buttonsOf(screen, true, false, false, false, false, true),
    ])) {
      const button = item(root, 'menu-button');
      button.element.setAttribute('role', id === 'open' ? 'switch' : 'button');
      if (id === 'open') button.element.classList.add('is-switch');
      button.element.dataset['screen'] = screen;
      button.element.dataset['button'] = id;
      ofScreen.set(id, button);
    }
    buttons.set(screen, ofScreen);
  }
  const volume = item(root, 'menu-value');
  volume.element.setAttribute('aria-live', 'polite');
  const best = item(root, 'menu-best');
  const bestLabel = document.createElement('span');
  const bestTrophy = createTrophyMark('trophy-mark');
  bestTrophy.style.display = 'none';
  best.element.append(bestLabel, bestTrophy);
  /** The text over a screen's own buttons: the pause's heading and question, and the car's name. */
  const plate = item(root, 'menu-plate');
  plate.element.setAttribute('aria-live', 'polite');
  let plateTexts: Partial<Record<MenuScreen, string>> = {};
  let platePx = 0;
  /** The car screen's line under the name (spec 053 FR-007), read with the name. */
  const note = item(root, 'menu-note');
  note.element.id = 'menu-car-note';
  plate.element.setAttribute('aria-describedby', note.element.id);
  let noteText = '';
  let notePx = 0;
  let noteFrom = 0;
  /** The layout and language the line was last measured for. */
  let noteMeasured = '';
  let raceArea: RaceArea | undefined;
  let bestText: string | null = null;
  let bestHasTrophy = false;

  let size = { width: 0, height: 0 };
  let placed: MenuScreen | null = null;
  /** Whether the screen placed has a logo: the options go without it in a very low window. */
  let withLogo = true;
  /** The menu screen drawn now; it stays while it leaves after Play, then null. */
  let shown: MenuScreen | null = null;
  let highlighted: Item | null = null;
  let touch = false;
  let online = false;
  let rematch = false;
  let open = false;
  let daily = false;
  let fullScreen = false;
  let linePx = 0;
  let inviteLabels = { one: '', two: '' };
  let twoLine: ReadonlySet<ButtonId> = new Set();
  let fullScreenShown = { label: '', line: false, checked: null as boolean | null };
  /** The menu is leaving (`menuLeaving`): its layout and labels stand until it is gone. */
  let leaving = false;
  /** The share button's label to write once the menu no longer leaves. */
  let shareLabel: string | null = null;

  /** The buttons of the screen drawn now, in their order, without those it does not show. */
  function buttonsOfShown(): Map<ButtonId, Item> {
    const ofScreen = shown === null ? undefined : buttons.get(shown);
    const result = new Map<ButtonId, Item>();
    if (shown === null || ofScreen === undefined) return result;
    for (const id of buttonsOf(shown, touch, online, rematch, open, fullScreen, daily)) {
      const button = ofScreen.get(id);
      if (button) result.set(id, button);
    }
    return result;
  }

  function layout(screen: MenuScreen, width: number, height: number, area = raceArea): void {
    size = { width, height };
    raceArea = area;
    placed = screen;
    const rects: MenuLayout = menuLayout(
      screen,
      width,
      height,
      touch,
      online,
      open,
      area,
      fullScreen,
      daily,
    );
    linePx = rects.linePx;
    root.style.setProperty('--line-px', `${rects.linePx}px`);
    root.style.setProperty('--menu-font', `${rects.fontPx}px`);
    root.style.setProperty('--text-px', `${rects.textPx}px`);
    if (rects.best) place(best.element, rects.best);
    if (rects.panel && screen in plateTexts) {
      platePx = rects.textPx;
      place(plate.element, rects.panel);
    }
    if (rects.note && rects.notePx !== undefined) {
      place(note.element, rects.note);
      noteFrom = rects.notePx;
      noteMeasured = '';
      fitNote();
    }
    withLogo = rects.logo !== null;
    if (shown === screen) logo.element.hidden = !withLogo;
    if (rects.logo) {
      place(logo.element, rects.logo);
      const logoFont = Math.min(
        rects.logo.height * LOGO_FONT_SHARE,
        rects.logo.width / LOGO_WIDTH_EMS,
      );
      root.style.setProperty('--logo-font', `${Math.round(logoFont)}px`);
    }
    twoLine = new Set(rects.twoLine ?? []);
    writeInvite();
    for (const [id, button] of buttons.get(screen) ?? []) {
      const rect = rects.buttons[id];
      if (rect) {
        place(button.element, rect);
        button.share = highlightShare(rect.width, roomAbove(rects, id));
      }
      const px = rects.fonts?.[id];
      if (px === undefined) button.element.style.removeProperty('--menu-font');
      else button.element.style.setProperty('--menu-font', `${px}px`);
    }
    if (rects.volume) place(volume.element, rects.volume);
  }

  function show(screen: MenuScreen | null): void {
    shown = screen;
    root.hidden = screen === null;
    logo.element.hidden = !withLogo || NO_LOGO.has(screen);
    plate.element.hidden = screen === null || !(screen in plateTexts);
    writePlate();
    note.element.hidden = screen !== 'car';
    fitNote();
    best.element.hidden = screen !== 'title' || bestText === null;
    const visible = new Set(buttonsOfShown().values());
    for (const ofScreen of buttons.values())
      for (const button of ofScreen.values()) button.element.hidden = !visible.has(button);
    volume.element.hidden = screen !== 'options';
  }

  /**
   * The line at its laid-out size, stepped down 1 px at a time (never below `MIN_LINE_PX`) only if
   * it overflows; measured once per layout and language, while it is shown.
   */
  function fitNote(): void {
    if (note.element.textContent !== noteText) note.element.textContent = noteText;
    if (note.element.hidden || noteFrom === 0) return;
    const key = `${noteFrom} ${note.element.style.width} ${noteText}`;
    if (key === noteMeasured) return;
    noteMeasured = key;
    notePx = noteFrom;
    note.element.style.fontSize = `${notePx}px`;
    while (notePx > MIN_LINE_PX && note.element.scrollWidth > note.element.clientWidth) {
      notePx -= 1;
      note.element.style.fontSize = `${notePx}px`;
    }
  }

  function writePlate(): void {
    const text = shown && plateTexts[shown];
    if (text && plate.element.textContent !== text) plate.element.textContent = text;
  }

  function setHighlighted(next: Item | null): void {
    if (next === highlighted) return;
    highlighted?.element.classList.remove('is-highlighted');
    next?.element.classList.add('is-highlighted');
    highlighted = next;
  }

  function update(state: ScreenState, nowMs: number, reducedMotion: boolean): void {
    const sinceOpen = nowMs - state.openedAt;
    let leavingMs: number | null = null;
    leaving = menuLeaving(state.screen, shown);
    writeInvite();
    writeShare();
    if (leaving) {
      // Stands as it was: the new screen's buttons and labels wait until this one is gone.
    } else if (
      state.online !== online ||
      state.open !== open ||
      state.daily !== daily ||
      state.fullScreen !== fullScreen
    ) {
      online = state.online;
      open = state.open;
      daily = state.daily;
      fullScreen = state.fullScreen;
      if (placed !== null) layout(placed, size.width, size.height);
      if (shown !== null) show(shown);
    }
    if (!leaving && state.rematch !== rematch) {
      rematch = state.rematch;
      if (shown !== null) show(shown);
    }
    // The online screen draws its own overlay (spec 013): the menu leaves as for the race.
    if (state.screen === 'race' || state.screen === 'online') {
      if (shown === null) return;
      if (sinceOpen >= LEAVE_MS) {
        setHighlighted(null);
        show(null);
        leaving = false;
        update(state, nowMs, reducedMotion);
        return;
      }
      leavingMs = Math.max(0, sinceOpen);
    } else {
      if (state.screen !== placed) layout(state.screen, size.width, size.height);
      if (state.screen !== shown) show(state.screen);
    }

    const ofScreen = buttonsOfShown();
    const onTop = state.screen !== 'race' && state.screen !== 'online';
    setHighlighted(onTop && state.highlighted ? (ofScreen.get(state.highlighted) ?? null) : null);
    // The first screen is still (FR-001) and the logo stays put between the menu screens: neither
    // enters; both leave with the menu at Play.
    const still = shown === 'first' || leavingMs !== null;
    const entranceMs = still ? Number.POSITIVE_INFINITY : sinceOpen;
    const at = (since: number) => Math.max(0, nowMs - since);

    const atRest = buttonPose({
      index: 0,
      sinceOpenMs: Number.POSITIVE_INFINITY,
      sinceHighlightMs: null,
      sincePressMs: null,
      leavingMs,
      reducedMotion,
    });
    write(logo, atRest);
    write(best, atRest);
    write(plate, atRest);
    write(note, atRest);
    let index = 0;
    for (const [id, button] of ofScreen) {
      write(
        button,
        buttonPose({
          index,
          sinceOpenMs: entranceMs,
          sinceHighlightMs: onTop && state.highlighted === id ? at(state.highlightedAt) : null,
          highlightShare: button.share,
          sincePressMs: onTop && state.pressed?.button === id ? at(state.pressed.at) : null,
          leavingMs,
          reducedMotion,
        }),
      );
      // The volume's value enters with the − button beside it.
      if (id === 'volumeDown' && shown === 'options') {
        write(
          volume,
          buttonPose({
            index,
            sinceOpenMs: entranceMs,
            sinceHighlightMs: null,
            sincePressMs: null,
            leavingMs,
            reducedMotion,
          }),
        );
      }
      index += 1;
    }
  }

  function writeInvite(): void {
    if (leaving) return;
    for (const ofScreen of buttons.values()) {
      const button = ofScreen.get('invite');
      if (!button) continue;
      const two = twoLine.has('invite');
      const label = two ? inviteLabels.two : inviteLabels.one;
      if (button.element.textContent !== label) button.element.textContent = label;
      button.element.classList.toggle('is-two-line', two);
    }
  }

  // Both labels are written by `update`, once it knows whether the menu leaves.
  function setInviteLabel(one: string, two: string): void {
    inviteLabels = { one, two };
  }

  function setShareLabel(label: string): void {
    shareLabel = label;
  }

  function writeShare(): void {
    if (leaving || shareLabel === null) return;
    for (const ofScreen of buttons.values()) {
      const button = ofScreen.get('share');
      if (button && button.element.textContent !== shareLabel)
        button.element.textContent = shareLabel;
    }
  }

  function setLabels(settings: Settings): void {
    const text = TEXT[settings.language];
    const labels: Readonly<Record<ButtonId, string>> = {
      start: text.start,
      play: text.play,
      car: text.car,
      daily: text.daily,
      together: text.together,
      achievements: text.achievements,
      options: text.options,
      language: TEXT[OTHER[settings.language]].languageName,
      volumeDown: '−',
      volumeUp: '+',
      mute: settings.muted ? text.soundOff : text.soundOn,
      effects: settings.reduceEffects ? text.effectsReduced : text.effectsFull,
      // Written by `setFullScreen`.
      fullScreen: '',
      sides: settings.brakeSide === 'left' ? text.brakeLeft : text.brakeRight,
      previousCar: '‹',
      nextCar: '›',
      back: text.back,
      raceAgain: text.raceAgain,
      share: text.share,
      invite: text.invite,
      rematch: text.rematch,
      menu: text.menu,
      open: text.openSwitch,
      resume: text.resume,
      giveUp: text.giveUp,
    };
    plateTexts = {
      pause: text.paused,
      giveUp: text.askGiveUp,
      car: CAR_NAME[settings.language][settings.car],
    };
    writePlate();
    noteText = text.carNote;
    fitNote();
    for (const ofScreen of buttons.values())
      for (const [id, button] of ofScreen) {
        if (id === 'fullScreen' || id === 'invite') continue;
        if (button.element.textContent !== labels[id]) button.element.textContent = labels[id];
      }
    for (const ofScreen of buttons.values()) {
      ofScreen.get('volumeDown')?.element.setAttribute('aria-label', text.volumeDown);
      ofScreen.get('volumeUp')?.element.setAttribute('aria-label', text.volumeUp);
      ofScreen.get('previousCar')?.element.setAttribute('aria-label', text.previousCar);
      ofScreen.get('nextCar')?.element.setAttribute('aria-label', text.nextCar);
    }
    inviteLabels = { one: text.invite, two: text.inviteLines };
    writeInvite();
    logo.element.textContent = text.gameName;
    volume.element.textContent = text.volume.replace('{value}', String(settings.volume));
  }

  function rects(): MenuRects {
    if (shown === null) return { buttons: [], logo: null, best: null, plate: null };
    const views: MenuButtonView[] = [];
    for (const [id, button] of buttonsOfShown()) {
      views.push({
        id,
        label: button.element.textContent ?? '',
        rect: rectOf(button.element),
        highlighted: button === highlighted,
        settled: button.settled,
      });
    }
    return {
      buttons: views,
      logo: logo.element.hidden ? null : rectOf(logo.element),
      plate: plate.element.hidden
        ? null
        : {
            text: plate.element.textContent ?? '',
            rect: rectOf(plate.element),
            fontPx: platePx,
          },
      note: note.element.hidden
        ? null
        : { text: note.element.textContent ?? '', rect: rectOf(note.element), px: notePx },
      best:
        shown === 'title' && bestText !== null
          ? {
              text: bestText,
              rect: rectOf(best.element),
              trophy: bestHasTrophy ? { rect: rectOf(bestTrophy) } : null,
            }
          : null,
    };
  }

  function settled(): boolean {
    if (shown === null) return true;
    if (!logo.settled || (shown === 'options' && !volume.settled)) return false;
    for (const button of buttonsOfShown().values()) if (!button.settled) return false;
    return true;
  }

  function setTouch(on: boolean): void {
    if (on === touch) return;
    touch = on;
    if (placed !== null) layout(placed, size.width, size.height);
    if (shown !== null) show(shown);
  }

  function setBest(text: string | null, trophy = false): void {
    bestText = text;
    bestHasTrophy = text !== null && trophy;
    if (bestLabel.textContent !== (text ?? '')) bestLabel.textContent = text ?? '';
    bestTrophy.style.display = bestHasTrophy ? '' : 'none';
    best.element.hidden = shown !== 'title' || text === null;
  }

  function setSwitch(on: boolean): void {
    for (const ofScreen of buttons.values())
      ofScreen.get('open')?.element.setAttribute('aria-checked', String(on));
  }

  function setReady(on: boolean): void {
    for (const ofScreen of buttons.values()) {
      const element = ofScreen.get('rematch')?.element;
      if (!element || element.classList.contains('is-pressed') === on) continue;
      element.classList.toggle('is-pressed', on);
      element.setAttribute('aria-pressed', String(on));
    }
  }

  function setFullScreen(label: string, line: boolean, checked: boolean | null): void {
    const last = fullScreenShown;
    if (last.label === label && last.line === line && last.checked === checked) return;
    fullScreenShown = { label, line, checked };
    for (const ofScreen of buttons.values()) {
      const element = ofScreen.get('fullScreen')?.element;
      if (!element) continue;
      element.classList.toggle('is-line', line);
      element.setAttribute('role', checked === null ? 'button' : 'switch');
      if (checked === null) element.removeAttribute('aria-checked');
      else element.setAttribute('aria-checked', String(checked));
      element.replaceChildren();
      if (line) element.append(createShareIcon());
      const span = document.createElement('span');
      span.textContent = label;
      element.append(span);
    }
  }

  return {
    layout,
    setTouch,
    update,
    setLabels,
    setSwitch,
    setReady,
    setFullScreen,
    setShareLabel,
    setInviteLabel,
    linePx: () => linePx,
    rects,
    settled,
    setBest,
  };
}
