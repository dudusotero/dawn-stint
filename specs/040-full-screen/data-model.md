# Data model: Full screen on phones (spec 040)

## Settings (changed)

| Field | Type | Default | Parse rule |
|---|---|---|---|
| `fullScreen` | boolean | `false` | `true` only when the saved value is exactly `true`; any other value or a missing field gives `false`, and no other field changes |

Set to `true` when the page enters full screen; to `false` when it leaves while it was never hidden since it entered, and when a switch press is refused. Saved with the other settings under `dawn-stint.settings`.

## FullScreenOffer (derived, never stored)

`'switch' | 'addToHome' | 'none'` from `FullScreenFeatures`:

| Field | Meaning |
|---|---|
| `api` | `Element.prototype.requestFullscreen` exists |
| `enabled` | `document.fullscreenEnabled === true` |
| `active` | `document.fullscreenElement !== null` |
| `standalone` | `navigator.standalone === true` (Safari's home-screen flag) |
| `standaloneMode` | `(display-mode: standalone)` matches |
| `fullscreenMode` | `(display-mode: fullscreen)` matches |

`none` if `standalone || standaloneMode || (fullscreenMode && !active)`; else `switch` if `api && enabled`; else `addToHome`.

## FullScreen adapter state (in `full-screen-dom.ts`, beside the race)

| Field | Meaning |
|---|---|
| `restorePending` | true at load and after the page is shown again; cleared by a restore attempt, set again by its refusal |
| `hiddenSinceEntry` | the page was hidden since it last entered full screen |
| `lineShown` | the iPhone line shows in the button (until the options screen closes) |

## ScreenState (changed)

`fullScreen: boolean`: the options screen shows the full-screen button (offer not `none`), fed by `{ kind: 'fullScreen'; shown: boolean }`. `ButtonId` gains `'fullScreen'`, `MenuAction` gains `'toggleFullScreen'`.

## Texts (new, `src/ui/text.ts`)

| Key | English | Portuguese |
|---|---|---|
| `fullScreenOn` | Full screen: on | Tela cheia: ligada |
| `fullScreenOff` | Full screen: off | Tela cheia: desligada |
| `fullScreen` | Full screen | Tela cheia |
| `addToHome` | Share, then Add to Home Screen | Compartilhar e depois Adicionar à Tela de Início |
