import { describe, expect, it } from 'vitest';
import {
  INVITE_LABEL_MS,
  afterSheet,
  aloneAfter,
  failedPath,
  inviteText,
  labelMsLeft,
  needsShare,
  pressedLabel,
  wasSent,
  type InviteShare,
} from '../../src/ui/invite';
import { TEXT } from '../../src/ui/text';

const LINK = 'https://example.test/dawn/?room=NUSM';
const error = (name: string) => Object.assign(new Error(name), { name });
const share = (path: InviteShare['path'], at = 1000): InviteShare => ({
  from: 'standings',
  code: 'NUSM',
  text: inviteText('en', 'NUSM', LINK),
  path,
  at,
});

describe('the invite (spec 051 FR-001, FR-002, SC-001)', () => {
  it('says the same in both languages, the link once inside the text', () => {
    expect(inviteText('en', 'NUSM', LINK)).toBe(`Race me in Dawn Stint 🏁 Room NUSM: ${LINK}`);
    expect(inviteText('pt', 'NUSM', LINK)).toBe(`Corre comigo no Dawn Stint 🏁 Sala NUSM: ${LINK}`);
    expect([TEXT.en.invite, TEXT.pt.invite]).toEqual(['Invite a friend', 'Chamar um amigo']);
    expect([TEXT.en.copied, TEXT.pt.copied]).toEqual(['Copied', 'Copiado']);
    expect([TEXT.en.notShared, TEXT.pt.notShared]).toEqual(['Not shared', 'Não enviado']);
  });

  it('a cancelled sheet does nothing else; any other failure tries the clipboard', () => {
    expect(afterSheet(error('AbortError'))).toBe('cancelled');
    expect(afterSheet(error('NotAllowedError'))).toBe('copy');
    expect(afterSheet(new TypeError('no'))).toBe('copy');
    expect(failedPath(error('NotAllowedError'))).toBe('refused');
    expect(failedPath(null)).toBe('failed');
  });

  it('“Copied” or “Not shared” for 2 s, then the label again', () => {
    expect(INVITE_LABEL_MS).toBe(2000);
    const invite = TEXT.en.invite;
    expect(pressedLabel(share('copied'), 1000, 'en', invite)).toBe('Copied');
    expect(pressedLabel(share('copied'), 2999, 'pt', invite)).toBe('Copiado');
    expect(pressedLabel(share('copied'), 3000, 'en', invite)).toBe(invite);
    expect(pressedLabel(share('failed'), 1500, 'en', invite)).toBe('Not shared');
    expect(pressedLabel(share('sheet'), 1500, 'en', invite)).toBe(invite);
    expect(pressedLabel(share('cancelled'), 1500, 'en', invite)).toBe(invite);
    expect(labelMsLeft(share('copied'), 1500)).toBe(1500);
  });

  it('the lobby highlights Share only when the message reached nobody', () => {
    expect(needsShare(share('refused'))).toBe(true);
    expect(needsShare(share('failed'))).toBe(true);
    for (const path of ['sheet', 'copied', 'cancelled', 'pending'] as const)
      expect(needsShare(share(path))).toBe(false);
    expect(needsShare(null)).toBe(false);
  });

  it('an invite went out when the clipboard or the share sheet took it (issue #212, point 3)', () => {
    for (const path of ['copied', 'sheet'] as const) expect(wasSent(path)).toBe(true);
    for (const path of ['pending', 'cancelled', 'failed', 'refused'] as const)
      expect(wasSent(path)).toBe(false);
  });

  it('a player alone reads the alone line once the room was made again or its invite went out', () => {
    expect(aloneAfter(false, null, 'NUSM')).toBe(false);
    expect(aloneAfter(true, null, 'NUSM')).toBe(true);
    expect(aloneAfter(false, 'NUSM', 'NUSM')).toBe(true);
    // An invite of another room does not count.
    expect(aloneAfter(false, 'KQWZ', 'NUSM')).toBe(false);
  });
});
