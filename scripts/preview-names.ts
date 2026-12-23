// The rules of the preview cleanup (spec 029), pure so they can be tested: which names may be deleted,
// how a `wrangler preview delete` call ended, and what of its output may be logged in this public repo.

/** The only names a cleanup run may delete: `pr-` and a pull request number from 1, no leading zero. */
const PREVIEW_NAME = /^pr-[1-9][0-9]*$/;

/** Cloudflare's answer for a preview that does not exist (wrangler's own `previewNotFoundMessage`). */
const NOT_FOUND = '[code: 10025]';

/** The longest error message logged for one name. */
const MESSAGE_LIMIT = 300;

export type Outcome = 'deleted' | 'already gone' | 'refused' | 'failed';

export type Counts = Record<Outcome, number>;

export function isPreviewName(name: string): boolean {
  return PREVIEW_NAME.test(name);
}

/** The preview name of a pull request number as given, unchanged: a stray argument is refused, never repaired. */
export function previewNameFor(arg: string): string {
  return `pr-${arg}`;
}

/** How one delete call ended, from its exit status (null when it was cut off) and its output. */
export function outcomeOf(
  status: number | null,
  output: string,
): 'deleted' | 'already gone' | 'failed' {
  if (status === 0) return 'deleted';
  if (status !== null && output.includes(NOT_FOUND)) return 'already gone';
  return 'failed';
}

/** Hides the account's id: in API paths and as any 32-digit hex string. */
export function redact(text: string): string {
  return text.replace(/\/accounts\/[^/\s)]+/g, '/accounts/***').replace(/[0-9a-f]{32}/gi, '***');
}

/** A failed call's error, from wrangler's `[ERROR]` line on, on one line, redacted and cut short. */
export function errorMessage(output: string): string {
  // eslint-disable-next-line no-control-regex
  const lines = output.replace(/\x1b\[[0-9;]*m/g, '').split('\n');
  const start = lines.findIndex((line) => line.includes('[ERROR]'));
  const text = lines
    .slice(Math.max(0, start))
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .slice(0, 5)
    .join(' ');
  const message = redact(text) || 'no output';
  return message.length > MESSAGE_LIMIT ? `${message.slice(0, MESSAGE_LIMIT - 3)}...` : message;
}

export function emptyCounts(): Counts {
  return { deleted: 0, 'already gone': 0, refused: 0, failed: 0 };
}

export function summaryLine(counts: Counts): string {
  return `deleted ${counts.deleted}, already gone ${counts['already gone']}, refused ${counts.refused}, failed ${counts.failed}`;
}
