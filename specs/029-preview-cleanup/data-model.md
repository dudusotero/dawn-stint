# Data Model: Delete a pull request's preview when it closes

## Preview name

- Text `pr-<n>`, `<n>` a whole number from 1 written without a leading zero: `/^pr-[1-9][0-9]*$/`.
- Built by the runner as `pr-` followed by the raw text of each argument it gets (a pull request number); checked before any command.
- Anything else (other prefix, upper case, sign, space, trailing text, empty) is refused.

## Outcome (per name)

| Outcome | When | Logged as |
|---|---|---|
| `deleted` | wrangler exited 0 | `pr-<n>: deleted` |
| `already gone` | wrangler failed and its output has `[code: 10025]` | `pr-<n>: already gone` |
| `refused` | the name failed the rule; no command ran | `<name>: refused` |
| `failed` | any other failure, including a 60 s timeout | `pr-<n>: failed: <redacted message>` |

## Summary (per run)

The four counts, `deleted N, already gone N, refused N, failed N`, in the log and the step summary. The exit code is always 0.

## Redaction

Before a message is logged: ANSI codes stripped, `/accounts/<anything>/` becomes `/accounts/***/`, every run of 32 hex digits becomes `***`, cut at 300 characters.
