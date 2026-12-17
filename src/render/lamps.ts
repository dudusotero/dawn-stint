/**
 * The lamps (spec 008, FR-001, FR-005, research R6, R7): where they sit on a vehicle's drawn
 * footprint, their colours by the night share and the brake, and when the player's brake lights are
 * on. Pure, no Three.js. Presentation only. Colours are sRGB, 0..1.
 */

import type { Rgb } from './day-sky';

/** A lamp's centre in the vehicle's own frame (x to its left, y up, z forward) and its size. */
export interface LampPlace {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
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
});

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
