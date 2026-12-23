import { describe, expect, it } from 'vitest';
import {
  emptyCounts,
  errorMessage,
  isPreviewName,
  outcomeOf,
  previewNameFor,
  redact,
  summaryLine,
} from '../../scripts/preview-names';

const ACCOUNT = '0123456789abcdef0123456789abcdef';

/** A failed delete as wrangler 4.173.1 prints it (`throwFetchError`), with colours. */
function wranglerError(code: number, message: string): string {
  return [
    '',
    '\x1b[31m✘ [ERROR]\x1b[0m \x1b[1mA request to the Cloudflare API ' +
      `(/accounts/${ACCOUNT}/workers/workers/dawn-stint/previews/pr-7) failed.\x1b[0m`,
    '',
    `  ${message} [code: ${code}]`,
    '',
    '  If you think this is a bug, please open an issue at: https://github.com/cloudflare/workers-sdk/issues/new/choose',
  ].join('\n');
}

describe('the preview name rule (spec 029, User Story 3)', () => {
  it.each(['pr-1', 'pr-132'])('allows %j', (name) => {
    expect(isPreviewName(name)).toBe(true);
  });

  it.each([
    'dawn-stint',
    '',
    'pr-',
    'pr-0',
    'pr-01',
    'pr-1a',
    'PR-1',
    'pr--1',
    ' pr-1',
    'pr-1 ',
    'pr-1 dawn-stint',
  ])('refuses %j', (name) => {
    expect(isPreviewName(name)).toBe(false);
  });

  it('builds the name from the argument as given, so a stray one is refused', () => {
    expect(previewNameFor('132')).toBe('pr-132');
    expect(isPreviewName(previewNameFor('132'))).toBe(true);
    for (const arg of ['', '0', '07', '-1', '1 ', 'x']) {
      expect(isPreviewName(previewNameFor(arg))).toBe(false);
    }
  });
});

describe('the outcome of a delete', () => {
  it('is deleted when wrangler exits 0', () => {
    expect(outcomeOf(0, '✨ Preview "pr-7" deleted successfully.')).toBe('deleted');
  });

  it("is already gone on Cloudflare's not-found answer, code 10025", () => {
    expect(outcomeOf(1, wranglerError(10025, 'Preview not found'))).toBe('already gone');
  });

  it('is failed on any other answer or when cut off', () => {
    expect(outcomeOf(1, wranglerError(10007, 'Worker not found'))).toBe('failed');
    expect(outcomeOf(1, wranglerError(10000, 'Authentication error'))).toBe('failed');
    expect(outcomeOf(null, '')).toBe('failed');
    expect(outcomeOf(null, wranglerError(10025, 'Preview not found'))).toBe('failed');
  });
});

describe('what is logged', () => {
  it("never shows the account's id", () => {
    expect(redact(`/accounts/${ACCOUNT}/workers`)).toBe('/accounts/***/workers');
    expect(redact(`id ${ACCOUNT.toUpperCase()} here`)).toBe('id *** here');
    const message = errorMessage(wranglerError(10000, 'Authentication error'));
    expect(message).not.toContain(ACCOUNT);
    expect(message).toContain('Authentication error [code: 10000]');
    expect(message).not.toContain('\x1b');
  });

  it('keeps a message short', () => {
    expect(errorMessage(`[ERROR] ${'x'.repeat(1000)}`).length).toBe(300);
    expect(errorMessage('')).toBe('no output');
  });

  it('counts the four outcomes', () => {
    const counts = emptyCounts();
    counts.deleted = 3;
    counts['already gone'] = 120;
    expect(summaryLine(counts)).toBe('deleted 3, already gone 120, refused 0, failed 0');
  });
});
