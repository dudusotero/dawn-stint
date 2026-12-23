// Deletes the Cloudflare Worker Previews of closed pull requests (spec 029), run by
// .github/workflows/preview-cleanup.yml only, never from a machine:
//
//   node scripts/preview-cleanup.ts <pull request number> [...]
//
// Each argument becomes `pr-<argument>`; a name the rule refuses never reaches wrangler. It logs one
// line per name and the counts, never wrangler's raw output (it holds the account's id), and always
// exits 0, so a failed cleanup never fails a check.
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import {
  emptyCounts,
  errorMessage,
  isPreviewName,
  outcomeOf,
  previewNameFor,
  summaryLine,
} from './preview-names.ts';

const WORKER = 'dawn-stint';
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js';
const CALL_TIMEOUT_MS = 60_000;

function main(args: readonly string[]): void {
  if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID) {
    console.log('Cloudflare secrets are not set: nothing deleted.');
    return;
  }
  const counts = emptyCounts();
  for (const arg of args) {
    const name = previewNameFor(arg);
    if (!isPreviewName(name)) {
      counts.refused += 1;
      console.log(`${JSON.stringify(name)}: refused`);
      continue;
    }
    // Always --name (without it wrangler falls back to the git branch) and -y (else it prompts).
    const call = spawnSync(
      process.execPath,
      [WRANGLER, 'preview', 'delete', '--name', name, '--worker-name', WORKER, '-y'],
      {
        encoding: 'utf8',
        timeout: CALL_TIMEOUT_MS,
        env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
      },
    );
    const output = `${call.stdout ?? ''}\n${call.stderr ?? ''}`;
    const outcome = outcomeOf(call.error ? null : call.status, output);
    counts[outcome] += 1;
    console.log(
      outcome === 'failed'
        ? `${name}: failed: ${call.error ? 'no answer within 60 s' : errorMessage(output)}`
        : `${name}: ${outcome}`,
    );
  }
  const summary = summaryLine(counts);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Preview cleanup: ${summary}\n`);
  }
}

main(process.argv.slice(2));
