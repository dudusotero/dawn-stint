# Credits

Dawn Stint is an original game (constitution II). This file records where its models, sounds and other assets come from. Every third-party asset is listed here with its source and its license, checked on the asset's own page on the day it was added, also when the license asks for no credit.

## Concept previews

`docs/images/concept-day.png`, `concept-sunset.png` and `concept-night.png`: pictures of a throwaway Three.js sketch made for this project in December 2026 to settle the camera and the horizon. Everything in them is drawn by code written for this project (boxes for cars, cones for trees); they contain no third-party assets and are not pictures of the game.

## Models and sounds

The game's look starts from Kenney's asset kits (kenney.nl), which are released under CC0; each kit is listed here when its files enter the repository. There are no sound effects yet; the title theme has its own section below.

### Kenney Car Kit 3.1

`public/models/kenney-car-kit/`: nine vehicle models (`sedan-sports`, `sedan`, `hatchback-sports`, `suv`, `taxi`, `van`, `truck`, `delivery` and `delivery-flat`), the texture they share (`Textures/colormap.png`) and the kit's `License.txt`. Made by Kenney and downloaded from https://kenney.nl/assets/car-kit on 2026-12-16; that day the page gave the license as CC0 (Creative Commons Zero, https://creativecommons.org/publicdomain/zero/1.0/), and the kit's `License.txt` says the same. The models and the texture are the files of the kit's `Models/GLB format` folder, unchanged; `License.txt` differs only in its line endings. The other pieces of the kit are not in the repository. The game draws two of the kit's paints in other colours while it runs, on a copy of the texture in memory: the green of `truck`, the player's pickup, in pink, and the orange of `sedan` and `delivery-flat` in wine red; the files stay as they are. CC0 asks for no credit; Kenney is credited here anyway.

### Kenney Nature Kit 2.1

`public/models/kenney-nature-kit/`: seven landscape models (`tree_default`, `tree_oak`, `tree_cone`, `rock_largeB`, `rock_tallA`, `fence_simple` and `sign`) and the kit's `License.txt`. Made by Kenney and downloaded from https://kenney.nl/assets/nature-kit on 2026-12-17; that day the page gave the license as CC0 (Creative Commons Zero, https://creativecommons.org/publicdomain/zero/1.0/), and the kit's `License.txt` says the same. The models are the files of the kit's `Models/GLTF format` folder, unchanged; `License.txt` differs only in its line endings. The other pieces of the kit are not in the repository. CC0 asks for no credit; Kenney is credited here anyway.

### Kenney City Kit (Roads) 2.2

`public/models/kenney-city-kit-roads/`: two roadside models (`electricity-pole-single` and `road-sign-empty`), the texture they share (`Textures/colormap.png`) and the kit's `License.txt`. Made by Kenney and downloaded from https://kenney.nl/assets/city-kit-roads on 2026-12-17; that day the page gave the license as CC0, and the kit's `License.txt` says the same. The models and the texture are the files of the kit's `Models/GLB format` folder, unchanged; `License.txt` differs only in its line endings. The other pieces of the kit are not in the repository. CC0 asks for no credit; Kenney is credited here anyway.

### Kenney City Kit (Suburban) 2.0

`public/models/kenney-city-kit-suburban/`: three house models (`building-type-a`, `building-type-h` and `building-type-i`), the texture they share (`Textures/colormap.png`) and the kit's `License.txt`. Made by Kenney and downloaded from https://kenney.nl/assets/city-kit-suburban on 2026-12-17; that day the page gave the license as CC0, and the kit's `License.txt` says the same. The models and the texture are the files of the kit's `Models/GLB format` folder, unchanged; `License.txt` differs only in its line endings. The other pieces of the kit are not in the repository. CC0 asks for no credit; Kenney is credited here anyway.

### Sports car

`public/models/dawn-stint/sports-car.glb`: an original low-poly sports car drawn by code for this project in December 2026 and approved by the owner on 2026-12-18. It contains no third-party asset and copies no real car; it is under the same license as the rest of the game. It is one of the three cars a player can choose, Violet Hour.

## Title theme

`src/assets/audio/title-theme.mp3`: the instrumental theme of the start screen, 61 s at 127 BPM in E major: an intro of four bars, then 28 bars that loop.

Original music made for this game in December 2026 with ACE-Step 1.5 (github.com/ACE-Music/ACE-Step-1.5), an AI music generation model whose code and weights are released under the MIT license, run locally from this description written for this project, with no lyrics: "Uplifting instrumental title theme for an arcade racing game at sunrise. A bright, catchy lead synth melody over a driving four-on-the-floor beat, punchy synth bass, shimmering arpeggios, warm analog pads and energetic drum fills. Optimistic, fast and adventurous, like the first light on an open road. Clean mix, steady groove from start to end." The owner picked it out of four takes on 2026-12-16; it was then cut on its bars so that it loops, and its loudness was set.

## Typefaces

### Barlow Condensed

`src/assets/fonts/barlow-condensed/`: `barlow-condensed-800-italic.woff2` (ExtraBold Italic, for the game's name and the buttons), `barlow-condensed-600.woff2` (SemiBold, for smaller texts) and the typeface's `OFL.txt`. Barlow is by Jeremy Tribby and the Barlow Project Authors (https://github.com/jpt/barlow), under the SIL Open Font License 1.1. The two font files are the Latin subset that Google Fonts serves (https://fonts.google.com/specimen/Barlow+Condensed, version 13 of its files), downloaded on 2026-12-16, unchanged apart from their file names; that subset has every letter of English and Portuguese. `OFL.txt` is the license file of the typeface in Google's font repository (github.com/google/fonts, `ofl/barlowcondensed`), and it names no reserved font name. The owner chose the typeface that day.

## Code

The seeded random number generator in `src/core/rng.ts` and the URL flags in `src/debug/flags.ts` come from Blocky Survivors (github.com/dudusotero/blocky-survivors), a game by the same maintainer, under the MIT license.
