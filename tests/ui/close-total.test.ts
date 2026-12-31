/**
 * The chain as seen (spec 052 FR-004 to FR-006): the word's chain number and size per link, and the
 * total's timeline after a chain ends by time, with Reduce effects and on an ended race.
 */
import { describe, expect, it } from 'vitest';
import { chainStep } from '../../src/core/close-chain';
import { chargeClose, createClose, type CloseState } from '../../src/core/close-passes';
import { createNitro } from '../../src/core/nitro';
import {
  TOTAL_PX,
  TOTAL_TICKS,
  WORD_FADE_TICKS,
  closeTotalLook,
  closeWordLook,
  createCloseTotalLook,
  createCloseWordLook,
  wordPx,
} from '../../src/render/close-look';
import { TEXT } from '../../src/ui/text';

/** A close state after links on `ticks`, then `crash` on its tick if given. */
function chainOf(ticks: readonly number[], crash?: number): CloseState {
  let close = createClose();
  for (const tick of ticks) {
    const found = [{ vehicleId: tick, side: 'right' as const }];
    close = chainStep(chargeClose(close, createNitro(), found, tick).close, found, tick, false);
  }
  return crash === undefined ? close : chainStep(close, [], crash, true);
}

const links = (n: number) => Array.from({ length: n }, (_, i) => 100 + i * 100);

describe('the word with the chain (FR-004)', () => {
  it('shows the chain number at 20, 22, 24, 26, 28, 28 px for links 1 to 6', () => {
    const look = createCloseWordLook();
    const sizes = [1, 2, 3, 4, 5, 6].map((n) => {
      const close = chainOf(links(n));
      closeWordLook(look, close, close.last!.tick + 1, false, false);
      expect(look.chain).toBe(n);
      return look.px;
    });
    expect(sizes).toEqual([20, 22, 24, 26, 28, 28]);
    expect(wordPx(12, false)).toBe(28);
  });

  it('is always 20 px with Reduce effects', () => {
    const look = createCloseWordLook();
    const close = chainOf(links(5));
    closeWordLook(look, close, close.last!.tick, true, false);
    expect(look).toMatchObject({ chain: 5, px: 20, opacity: 1 });
  });

  it('keeps its ×n when a crash ends the chain right after the link', () => {
    const look = createCloseWordLook();
    const close = chainOf(links(4), 410);
    expect(close.chain.length).toBe(0);
    closeWordLook(look, close, 412, false, false);
    expect(look).toMatchObject({ shown: true, chain: 4, px: 26 });
  });

  it('reads "Close! ×n" / "Fino! ×n" from 2 in both languages', () => {
    expect(TEXT.en.closeWord).toBe('Close!');
    expect(TEXT.en.closeChain.replace('{n}', '3')).toBe('Close! ×3');
    expect(TEXT.pt.closeChain.replace('{n}', '3')).toBe('Fino! ×3');
    expect(TEXT.en.closeTotal.replace('{n}', '5')).toBe('5 in a row');
    expect(TEXT.pt.closeTotal.replace('{n}', '5')).toBe('5 seguidos');
  });
});

describe('the total (FR-005, FR-006)', () => {
  const ended = (n: number) => {
    const close = chainOf(links(n));
    return chainStep(close, [], close.chain.last! + 241, false);
  };

  it('shows "{n} in a row" for 60 ticks from the end by time, fading over the last 18', () => {
    const close = ended(3);
    const end = close.ended!.tick;
    const look = createCloseTotalLook();
    expect(TOTAL_TICKS).toBe(60);
    expect(TOTAL_PX).toBe(16);
    closeTotalLook(look, close, end, false, false);
    expect(look).toMatchObject({ shown: true, chain: 3, side: 'right', ticksLeft: 60, opacity: 1 });
    closeTotalLook(look, close, end + TOTAL_TICKS - WORD_FADE_TICKS, false, false);
    expect(look.opacity).toBe(1);
    closeTotalLook(look, close, end + TOTAL_TICKS - 9, false, false);
    expect(look.opacity).toBeCloseTo(0.5, 9);
    closeTotalLook(look, close, end + TOTAL_TICKS - 1, false, false);
    expect(look.ticksLeft).toBe(1);
    closeTotalLook(look, close, end + TOTAL_TICKS, false, false);
    expect(look.shown).toBe(false);
  });

  it('goes at once with Reduce effects', () => {
    const close = ended(4);
    const look = createCloseTotalLook();
    closeTotalLook(look, close, close.ended!.tick + TOTAL_TICKS - 1, true, false);
    expect(look).toMatchObject({ shown: true, opacity: 1 });
  });

  it('hides when a new link comes or the race ends', () => {
    const close = ended(3);
    const end = close.ended!.tick;
    const look = createCloseTotalLook();
    closeTotalLook(look, close, end + 5, false, true);
    expect(look.shown).toBe(false);
    const found = [{ vehicleId: 1, side: 'left' as const }];
    const again = chainStep(
      chargeClose(close, createNitro(), found, end + 5).close,
      found,
      end + 5,
      false,
    );
    closeTotalLook(look, again, end + 6, false, false);
    expect(look.shown).toBe(false);
    const word = createCloseWordLook();
    closeWordLook(word, again, end + 6, false, false);
    expect(word).toMatchObject({ shown: true, chain: 1 });
  });

  it('shows nothing after a crash or for a chain of 2', () => {
    const look = createCloseTotalLook();
    const crashed = chainOf(links(4), 500);
    closeTotalLook(look, crashed, 501, false, false);
    expect(look.shown).toBe(false);
    const short = ended(2);
    closeTotalLook(look, short, short.ended!.tick, false, false);
    expect(look.shown).toBe(false);
  });
});
