/**
 * The lamps (spec 008, FR-001, FR-005, research R6, R7): where they sit on a vehicle's drawn
 * footprint, their colours by the night share and the brake, and when the player's brake lights are
 * on. Pure, no Three.js. Presentation only. Colours are sRGB, 0..1.
 */

import { swatch } from '../assets/palette';
import type { Rgb } from './day-sky';

/** A lamp's centre in the vehicle's own frame (x to its left, y up, z forward) and its size. */
export interface LampPlace {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  /** Its size along the vehicle; `LAMP_DEPTH` when absent. */
  readonly depth?: number;
}

/** A lamp's depth, and how far it stands in from the footprint's side. */
export const LAMP_DEPTH = 0.06;
const SIDE_INSET = 0.22;
const TAIL_SIZE = { width: 0.3, height: 0.12 } as const;
const HEAD_SIZE = { width: 0.32, height: 0.12 } as const;

/** Tail light off (by day), on, braking; headlight off and on (research R6). */
export const LAMP_COLOURS = Object.freeze({
  tailOff: hex(0x4a0d0b),
  tailOn: hex(0xe0140c),
  brake: hex(0xff4a3a),
  headOff: hex(0x8c8a80),
  headOn: hex(0xfff4dc),
  /** A turn signal (spec 025): the palette's amber when lit, a dark amber when not. */
  signalOff: hex(0x5a3a12),
  signalOn: hex(swatch('amber')),
  /**
   * A police light bar (spec 026): its red and blue halves when lit, and the bar's dark grey. Light,
   * like the other lamps, so not in the palette (which is full at 32 swatches).
   */
  policeRed: hex(0xff2b2b),
  policeBlue: hex(0x2f6bff),
  lightBarDark: hex(0x30323a),
  /**
   * The places' lights at night (spec 042): the windows of the houses, the blocks and the skyline,
   * the street lamps' pools on the pavement and the lighthouse's lamp.
   */
  windowLight: hex(0xffd58a),
  lampPool: hex(0xffb765),
  lighthouse: hex(0xffdf9a),
});

/** A lamp colour as an sRGB hex number. */
export function lampHex(colour: Rgb): number {
  const c = (v: number): number => Math.round(Math.min(Math.max(v, 0), 1) * 255);
  return (c(colour.r) << 16) | (c(colour.g) << 8) | c(colour.b);
}

/** A light bar half's colour: its own colour when `lit`, else the bar's dark grey. */
export function lightBarColour(
  half: 'red' | 'blue',
  lit: boolean,
  out: { r: number; g: number; b: number },
): Rgb {
  if (!lit) return copy(LAMP_COLOURS.lightBarDark, out);
  return copy(half === 'red' ? LAMP_COLOURS.policeRed : LAMP_COLOURS.policeBlue, out);
}

const SIGNAL_SIZE = { width: 0.22, height: 0.12 } as const;
/** How far in from the footprint's front and rear a signal lamp stands, on the side. */
const SIGNAL_INSET = 0.35;
/** How far in from the footprint's side face a signal lamp's centre stands. */
const SIGNAL_SIDE_IN = 0.2;

/**
 * The FR-005 rule: the brake lights are on while the race's command brakes and the car has control
 * (during a crash's 0.5 s without control the brake does nothing).
 */
export function brakeLightsOn(brake: boolean, control: boolean): boolean {
  return brake && control;
}

/**
 * The two lamps at the `end` corners of a footprint `length` × `width` and `height` tall: in from
 * the sides, just outside the end face, at 0.38 of the height, kept between 0.5 m and 1 m.
 */
export function lampPlaces(
  length: number,
  width: number,
  height: number,
  end: 'front' | 'rear',
): readonly [LampPlace, LampPlace] {
  const size = end === 'front' ? HEAD_SIZE : TAIL_SIZE;
  const y = Math.min(1, Math.max(0.5, 0.38 * height));
  const z = (end === 'front' ? 1 : -1) * (length / 2 + LAMP_DEPTH / 2);
  const x = width / 2 - SIDE_INSET - size.width / 2;
  return [
    { x, y, z, width: size.width, height: size.height },
    { x: -x, y, z, width: size.width, height: size.height },
  ];
}

/**
 * The two turn-signal lamps (spec 025 FR-006) on the `side` of a footprint `length` × `width` and
 * `height` tall: on the side face, a little in, near the front and the rear corners, at the tail
 * lights' height; front first. The vehicle's own x points to its left.
 */
export function signalPlaces(
  length: number,
  width: number,
  height: number,
  side: 'left' | 'right',
): readonly [LampPlace, LampPlace] {
  const y = Math.min(1, Math.max(0.5, 0.38 * height));
  // On the side face, a little in: the models' bodies are narrower than their boxes at the lamps.
  const x = (side === 'left' ? 1 : -1) * (width / 2 - SIGNAL_SIDE_IN);
  const z = length / 2 - SIGNAL_INSET;
  // The lamp's width runs along the side, so its box is turned: the depth across, the width along.
  return [
    { x, y, z, width: LAMP_DEPTH, height: SIGNAL_SIZE.height, depth: SIGNAL_SIZE.width },
    { x, y, z: -z, width: LAMP_DEPTH, height: SIGNAL_SIZE.height, depth: SIGNAL_SIZE.width },
  ];
}

/** A turn signal's lamp colour, lit or not, by day and night alike. */
export function signalColour(lit: boolean, out: { r: number; g: number; b: number }): Rgb {
  return copy(lit ? LAMP_COLOURS.signalOn : LAMP_COLOURS.signalOff, out);
}

/** A tail light's colour: off to on by the night share, the brake's colour while braking. */
export function tailColour(
  share: number,
  braking: boolean,
  out: { r: number; g: number; b: number },
): Rgb {
  if (braking) return copy(LAMP_COLOURS.brake, out);
  return mix(LAMP_COLOURS.tailOff, LAMP_COLOURS.tailOn, share, out);
}

/** A headlight's colour: off to on by the night share. */
export function headColour(share: number, out: { r: number; g: number; b: number }): Rgb {
  return mix(LAMP_COLOURS.headOff, LAMP_COLOURS.headOn, share, out);
}

/**
 * A lamp's glow colour (additive): its on colour × its brightness. A brake light glows at full
 * brightness by day too.
 */
export function glowColour(
  kind: 'tail' | 'head',
  share: number,
  braking: boolean,
  out: { r: number; g: number; b: number },
): Rgb {
  const on =
    kind === 'head' ? LAMP_COLOURS.headOn : braking ? LAMP_COLOURS.brake : LAMP_COLOURS.tailOn;
  const k = braking ? 1 : share;
  out.r = on.r * k;
  out.g = on.g * k;
  out.b = on.b * k;
  return out;
}

/** Luminance of an sRGB colour, for comparing lamps. */
export function brightness(c: Rgb): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

function mix(a: Rgb, b: Rgb, w: number, out: { r: number; g: number; b: number }): Rgb {
  out.r = a.r + (b.r - a.r) * w;
  out.g = a.g + (b.g - a.g) * w;
  out.b = a.b + (b.b - a.b) * w;
  return out;
}

function copy(a: Rgb, out: { r: number; g: number; b: number }): Rgb {
  out.r = a.r;
  out.g = a.g;
  out.b = a.b;
  return out;
}

function hex(value: number): Rgb {
  return { r: ((value >> 16) & 255) / 255, g: ((value >> 8) & 255) / 255, b: (value & 255) / 255 };
}
