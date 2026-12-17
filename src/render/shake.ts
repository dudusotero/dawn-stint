/**
 * The car's shake while a crash takes control away (research R10): a lateral offset and a yaw that
 * fade linearly to 0 over the 30 ticks. Presentation only: applied to the drawn car, never to the
 * pose's place or the camera.
 */
import { TICKS_PER_SECOND } from '../core/car';
import { CONTROL_LOSS_TICKS } from '../core/crash';

export const SHAKE_OFFSET = 0.12;
export const SHAKE_YAW = (2.5 * Math.PI) / 180;
const OFFSET_HZ = 9;
const YAW_HZ = 7;

/** The shake `ticks` after a crash (fractional ticks allowed); zero for −1 and from tick 30 on. */
export function shakeAt(ticks: number): { offset: number; yaw: number } {
  if (!(ticks >= 0) || ticks >= CONTROL_LOSS_TICKS) return { offset: 0, yaw: 0 };
  const fade = 1 - ticks / CONTROL_LOSS_TICKS;
  const s = ticks / TICKS_PER_SECOND;
  return {
    offset: SHAKE_OFFSET * fade * Math.sin(2 * Math.PI * OFFSET_HZ * s),
    yaw: SHAKE_YAW * fade * Math.sin(2 * Math.PI * YAW_HZ * s),
  };
}
