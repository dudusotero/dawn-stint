/**
 * The invite (spec 051 FR-002; research R2): the message a press sends and what became of it. The
 * share runs inside the press's gesture in `main.ts`; this module only names the outcome, so the
 * result, the standings and the lobby show the same thing for the same path.
 */
import { TEXT, type Language } from './text';

/** How long "Copied", "Not shared" and "Link copied" show: spec 043's 2 000 ms. */
export const INVITE_LABEL_MS = 2000;

export type InviteFrom = 'result' | 'daily' | 'standings' | 'lobby';

export type InvitePath = 'pending' | 'sheet' | 'cancelled' | 'copied' | 'failed' | 'refused';

export interface InviteShare {
  readonly from: InviteFrom;
  readonly code: string;
  readonly text: string;
  path: InvitePath;
  /** `performance.now()` of the outcome, or of the lobby's arrival for an invite from a result. */
  at: number;
}

/** "Race me in Dawn Stint 🏁 Room {code}: {link}" in `language`. */
export function inviteText(language: Language, code: string, link: string): string {
  return TEXT[language].inviteMessage.replace('{code}', code).replace('{link}', link);
}

/** The step after the share sheet rejected with `error`: nothing (cancelled), or the clipboard. */
export function afterSheet(error: unknown): 'cancelled' | 'copy' {
  return error instanceof Error && error.name === 'AbortError' ? 'cancelled' : 'copy';
}

/** The path when the clipboard failed too: `refused` after a sheet the browser refused. */
export function failedPath(sheetError: unknown): 'failed' | 'refused' {
  return sheetError instanceof Error && sheetError.name === 'NotAllowedError'
    ? 'refused'
    : 'failed';
}

/** Ms left of the label that confirms `share` at `now` (0 when none shows). */
export function labelMsLeft(share: InviteShare | null, now: number): number {
  if (share === null || !isShown(share.path)) return 0;
  return Math.max(0, INVITE_LABEL_MS - (now - share.at));
}

const isShown = (path: InvitePath): boolean =>
  path === 'copied' || path === 'failed' || path === 'refused';

/** Whether `path` is an invite that went out: the clipboard took it, or the share sheet did. */
export function wasSent(path: InvitePath): boolean {
  return path === 'copied' || path === 'sheet';
}

/**
 * Whether a player alone in their room reads "Nobody else is here yet…" rather than "Share the
 * link…" (spec 051 FR-003): their page made the room again, or an invite of this room went out.
 */
export function aloneAfter(remade: boolean, sentTo: string | null, code: string): boolean {
  return remade || sentTo === code;
}

/** Whether the lobby's Share is to be highlighted after `share`: nothing reached anyone. */
export function needsShare(share: InviteShare | null): boolean {
  return share !== null && (share.path === 'failed' || share.path === 'refused');
}

/** The label of a pressed button after `share`: "Copied", "Not shared", or `label` itself. */
export function pressedLabel(
  share: InviteShare | null,
  now: number,
  language: Language,
  label: string,
): string {
  if (labelMsLeft(share, now) <= 0 || share === null) return label;
  return share.path === 'copied' ? TEXT[language].copied : TEXT[language].notShared;
}
