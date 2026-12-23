# Contract: the cleanup run

## Workflow `Preview cleanup` (`.github/workflows/preview-cleanup.yml`)

| Trigger | Runs when | Names tried | Concurrency group |
|---|---|---|---|
| `pull_request` `closed` | the head repo is this repo | `pr-<that number>` | `ci-<ref>`, `cancel-in-progress: false` |
| `workflow_dispatch` | anyone with Actions access starts it | `pr-<n>` for every closed pull request, by number | `preview-cleanup-backlog` |

Permissions: `contents: read`, `pull-requests: read`. Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, in the cleanup step only. The job never fails because of a delete.

## Script `scripts/preview-cleanup.ts`

```text
node scripts/preview-cleanup.ts <number> [<number> ...]
```

- Each argument becomes `pr-<argument>`; refused names never reach wrangler.
- For each allowed name: `wrangler preview delete --name <name> --worker-name dawn-stint -y`.
- Without either secret: prints `Cloudflare secrets are not set: nothing deleted.` and exits 0.
- Output: one line per name (data-model.md), then `deleted N, already gone N, refused N, failed N`. Exit code 0.

## Module `scripts/preview-names.ts`

- `isPreviewName(name: string): boolean`
- `previewNameFor(arg: string): string` (`pr-` + arg)
- `outcomeOf(status: number | null, output: string): 'deleted' | 'already gone' | 'failed'`
- `errorMessage(output: string): string` (redacted, at most 300 characters)
- `redact(text: string): string`
- `summaryLine(counts): string`
