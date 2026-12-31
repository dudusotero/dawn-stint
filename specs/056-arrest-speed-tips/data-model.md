# Data model: spec 056

Presentation only; no persisted or sent data.

- **Board race** (`boardRace`): the race state given to `scoreboardTexts`. Equal to the race, except during an arrest scene on the busted player's own page (not watching), where `car.speed` is the scene car's speed at its latest stepped scene tick. A copy; the race is never changed.
- **Tip place** (`StartLayout.tip`, `tipPx`, `tipShape`): the tip's rectangle, text size and shape. Kept from frame to frame while the same box fits the current sizes, lies 8 px in from both safe sides (`SIDE_GAP_PX`) and `clearSpot` still finds that exact place clear; else chosen afresh by the passes of plan D6 (disc clearance + `CALM_DISC_PX` 40, 20, 10).
