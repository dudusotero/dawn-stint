# Data model: The photo of the fine on upright phones (spec 038)

Nothing enters `RaceState`, the save data or a message.

## PhotoPlace (`src/ui/photo-layout.ts`)

Spec 037's `{ rect, picture, captionPx, form }` gains `where: 'sky' | 'below'`. Chosen when a photo appears and after a resize; kept in `main.ts` beside the race.

## Sky input

`skyPhotoLayout({ width, safe: { top, left, right }, horizonY, discs })`: `discs` is every disc (`{ x, y, r }`, px) that counts at any race tick of the photo's window; null when the band `[safe.top + 6, horizonY − 6]` is under 72 px or the sides leave under 166 px.

## Written notice

`photoNone`: the fine whose place came out null (both places). While `policeNotice` says `fine` for that fine, the notice shows `fineRead` ("{speed} km/h: +{added}") at 20 px for 180 race ticks from the fine's tick.
