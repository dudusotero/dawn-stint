# Changelog

## v0.40.1

The speed on the scoreboard falls to zero in the arrest scene, and the first race's tips stay off the screen's sides (#249; PR #251, spec 056).

### What you can see

- **The speed falls with the car in the arrest scene.** While the police stop you, the scoreboard's speed is the scene car's, so it falls from the speed at the bust down to "0 km/h" instead of staying on the number at the bust or dropping to a fixed 60. On seed 55 it reads 174 on the last tick of the race, then 175, 173, 172 and so on down to 0: from the bust it never rises, and it falls by at most 2 km/h a tick. Everything else on the board stays as at the bust, and so do the result, the best and the achievements.
- **A tip shown alone keeps off the sides.** In the first race a tip with no count or goal beside it stays at least 8 px from both sides of the screen. Measured on the production build at 390 × 664 and 412 × 732, the closest it came to a side went from 0 px and 1 px to 8 px, and it never stood under 8 px (before: 127 of 240 and 178 of 240 samples). It keeps its place while that place is clear and moves only when something else (the sun, a notice) takes it.
- **Online relay:** nothing changed in the relay or the online protocol (it stays at 52), so rooms under way are not affected and no reload is needed to play online. Nothing new is saved.

### Under the hood

- Nothing under `src/core`, `src/net`, `src/save` or `worker/` changed: presentation only.
- `src/ui/arrest-board.ts` is new and pure (`boardRace`, used by `updateScoreboard`); `src/ui/start-layout.ts` places a lone tip 8 px in from both sides, keeping its rectangle and size while its place is clear; `src/main.ts` runs `updateStart` again after `updateAward`, so a notice moves the tip on its own frame.
- `docs/game-design.md`, the README and `CLAUDE.md` are updated for spec 056, and the plan and tasks are in `specs/056-arrest-speed-tips`.

## v0.40.0

Soft light and dark bands across the ground, the shoulders and the barrier make the speed show (#242; PR #247, spec 055).

### What you can see

- **Bands that come toward the car as fast as it drives.** Soft light and dark bands lie across the ground (8 m each, 12 % lighter or darker), both shoulders (3 m slabs, 12 %) and the barrier's rails (4 m segments, 22 %). They are fixed to the ground, so they stream past exactly as fast as the car moves, nitro included, and the sense of speed no longer depends on the scenery alone. The step from a light band to the next dark one stays gentle: below 0.1 in relative luminance in every measured case, the largest being 0.067 on the desert's ground at midday. The bands fade out toward the horizon, where they would be too thin to read.
- **Weaker on snow.** On the ground and the shoulders the bands shrink to a quarter of their strength as the snow covers the road; the barrier's rails keep theirs, so one tone still stands out from the white. The light, the headlights, the shadows and the fog act on the bands like on any other colour.
- **Reduce effects** turns the bands off.
- **Online relay:** nothing changed in the relay or the online protocol (it stays at 52), so rooms under way are not affected and no reload is needed to play online. Nothing new is saved.

### Under the hood

- Nothing under `src/core`, `src/net`, `src/save` or `worker/` changed: the rules, every race fixture and the relay with its protocol are untouched. The bands are presentation only.
- `src/render/speed-bands.ts` is new and pure (the three band sets, the 48 m wrap, the fade, `bandShift`, `bandFactor`, `bandsFor`); the `bands` option in `bend.ts` multiplies the diffuse colour after the place's and the snow's mix and before the lights, with the shift and the strength as two shared uniforms (Reduce effects writes 0 to the strength, no recompile).
- `road-mesh.ts` and `props.ts` mark the ground, the shoulders and the rails; the barrier's posts have their own plain material now (no draw call and no program more); `stage.ts` writes the shift from the drawn pose. Draw calls equal `main`'s at every measured address and there is one program more.
- The debug snapshot adds `bands`; `docs/game-design.md`, the README and `CLAUDE.md` are updated for spec 055, and the plan and the contract are in `specs/055-speed-bands`.

## v0.39.1

In the arrest scene, vehicles no longer drive through your car or the police car (#240; PR #245, spec 054).

### What you can see

- **Vehicles react to both cars in the arrest scene.** A vehicle ahead that your car or the police car runs into is pushed on, then goes on at its own speed; a vehicle coming from behind brakes (its brake lamps on) and goes round; a vehicle beside a car keeps to its own side; and the parked trap car is pushed the same way, then slows to a stop and stays. Every scene still ends with the police car 6 to 8 m behind. Measured on 252 day-1 arrests and 47 day-2 officer busts: after a crash ahead or beside, or into the officer, no vehicle is drawn through either car (128 of those 187 arrests showed one before). After a hit from behind, 46 of 112 arrests still show a brief overlap, 41 of them for a tenth of a second or less and the longest for 0.35 s; before, all 112 did.
- **The scene picks its way with the traffic in view.** The car may wait up to 2 s in its lane or take the other shoulder, so it crosses only where its way is free. A car hit from behind on the busting tick rolls on at its faster speed.
- **A tap or key mid-scene still fades the result in**, and online the busted page still goes on to watch with the real traffic.
- **Online relay:** nothing changed in the relay or the online protocol (it stays at 52), so rooms under way are not affected and no reload is needed to play online. Nothing new is saved.

### Under the hood

- Nothing under `src/core`, `src/net` or `worker/` changed: the rules, every race fixture and the relay with its protocol are untouched. The arrest scene is presentation only.
- `src/render/arrest-traffic.ts` is new and pure (the drawn traffic read once at the bust and stepped after both cars each tick); `arrest.ts` plans the shoulder and the wait, and `stage.ts`, `vehicles.ts` and `traffic-window.ts` draw the moved vehicles at their moved place; the debug snapshot adds `police.scene.plan`, `police.scene.moved` and each drawn vehicle's `place` and `brakeLamps`.
- `docs/game-design.md`, the README and `CLAUDE.md` are updated for spec 054; the plan and the debug contract are in `specs/054-arrest-no-overlap`.

## v0.39.0

The menu stays at dawn, the sky closes before the snow and opens after it, and the flat transparent materials are drawn in one pass for smoother frames (#214; PRs #238 and #239, spec 053).

### What you can see

- **The menu stays at dawn.** Behind the title screen and every screen over its drive (car, achievements, options, the online screens) the light rises from the sunrise to its 12 s look and stays there however long the menu is open, while the car keeps driving. Play crossfades from at most that look into the race's sunrise, and every return to the menu (Menu from a result or the standings, leaving a room) draws dawn on its first frame. The first screen keeps its still sunrise.
- **The sky closes before the snow and opens after it.** A front of three layers of flat, round-topped cloud rises from behind the horizon, never in a day's first 8 s, and covers the sky by the moment the ground at the car starts to whiten. The sky takes the closed tone of the hour (warm grey near the sunrise, white grey at midday, violet grey near the sunset), the sun pales, the light dims by a quarter and the shadows soften. Once the ground is clear the clouds go on up and away over 12 s, so the blue or the sunset shows first at the horizon, and the sky is open again by 107 s at the latest, before the earliest fog. The mountains and every place's outline stay in front of the clouds, and the snowed ridge stays distinct from the white sky.
- **Reduce effects** draws the same three cloud layers with no sideways drift and no snowflakes (it was 200); the sky's tone, the pale sun, the softer shadows and the white ground are the same as with it off.
- **The car screen says what a car changes**: "Only the look and the engine sound change" / "Muda só o visual e o som do motor", on one line under the car's name.
- **Smoother frames.** The flat transparent materials (the soft shadows of the vehicles and the landscape, the snow tracks, the canister's beam, the radar's beam and the close-pass streak) are drawn in one pass instead of two, with the same picture. With the CPU six times slower at 390×664, the median frame went from 19.0 and 18.1 ms down to 14.5 ms, with 10 to 12 fewer draw calls.
- **Online relay:** nothing changed in the relay or the online protocol (it stays at 52), so rooms under way are not affected and no reload is needed to play online. Nothing new is saved.

### Under the hood

- Nothing under `src/core`, `src/net` or `worker/` changed: the rules, every race fixture and the relay with its protocol are untouched. The sky and the menu are presentation only.
- `src/render/closed-sky.ts` and `src/render/cloud-front.ts` are new and pure (the closed share and tones, the front's layers and outline); `src/render/menu-sky.ts` holds the menu's sky at its 12 s look; `backdrop.ts` draws the three cloud strips, made at load, which add at most 3 draw calls while the front shows and none otherwise.
- `forceSinglePass: true` on six flat double-sided transparent materials, 6 code lines in 5 files under `src/render/`.
- `docs/game-design.md`, the README and `CLAUDE.md` are updated for spec 053; the plan and the debug contract are in `specs/053-dawn-menu-cloudy-snow`.

## v0.38.0

Close passes now chain: each one in a row plays a higher sound and the word grows, and a new achievement asks for six in a row (#213; PRs #235 and #236, spec PR #229, spec 052).

### What you can see

- **Close passes in a row.** Close passes made at most 4 s apart form a chain. A crash outside protection, or 4 s without a close pass, ends it. The chain gives nothing by itself: the marks and nitros still come from the close passes as before.
- **Every close pass has its own sound.** A new code-made sound plays on each close pass and rises along the chain (0, 2, 4, 7 and 9 semitones, the 9 for every later link), in place of the wind's swell. The fifth mark's collect sound follows 9 ticks later.
- **The word grows along the chain.** "Close! ×n" / "Fino! ×n" grows from 20 px by 2 px a link up to 28 px (stays at 20 px with Reduce effects, and steps down where its size has no clear place).
- **A chain of 3 or more that ends by time shows its total**: "{n} in a row" / "{n} seguidos", at 16 px for 1 s beside the car.
- **New achievement, "Thread the needle":** 6 close passes in a row, up to 4 s between them. It is the 31st achievement. The owner decided it stays at 6 and 4 s, to be adjusted after playing the preview. The achievements list takes a third column where the room is 1070 px or wider.
- **The first tap on Play no longer stalls the page.** The race sounds are built ahead, one at a time from the title screen, instead of all at once on the first Play. With the CPU six times slower, the longest task at the first Play falls from 1,220 ms to 133 ms. The sounds are identical and no audio starts before the first tap.
- **Online relay:** the online protocol goes to 52 and the relay's check of a player's saved race state changed, so it deploys with the pages. Online rooms under way when it is published may end, and tabs opened before the publish must be reloaded to play online (a page of an older version is refused with the "no room" message). Nothing new is saved.

### Under the hood

- `PROTOCOL_VERSION` is 52. Only `src/net/protocol.ts` changed in the net code and `worker/` is untouched: a player's away state now carries the chain (`chain` with `length` and `last`, `ended` with `length`, `tick` and `by`), checked key by key.
- `src/core/close-chain.ts` is new and pure (`CHAIN_TICKS` 240, `CHAIN_STEPS`, `NEEDLE_NEEDED` 6, `chainStep`, `linkOnTick`); `RaceState.close` gains `chain` and `ended`, stepped right after the close-pass charge on every tick.
- `src/audio/close-sound.ts` renders the owner's chosen sample C once per step; `src/audio/race-samples.ts` renders the race's sounds ahead of the first race, one per task, and the engine loops of the saved car after them.
- `docs/game-design.md`, the README and `CLAUDE.md` are updated for spec 052; the full plan and the balance measurements are in `specs/052-close-pass-chain`.

## v0.37.0

Online rooms get easier to start and to repeat: invite a friend in one tap, a one-button join, a room link that never dies, and a rematch anyone can ask for (#212; PRs #230 and #232, spec PR #226, spec 051).

### What you can see

- **Invite a friend in one tap.** "Invite a friend" shows on every result and on the standings. It opens the share sheet with a ready-made invite message, or copies it to the clipboard, and takes you to the lobby.
- **A link opens a one-button join.** The view shows the room code, a nickname (your saved one or a funny one, with a button that draws another) and a large Join that is focused on open.
- **The room link never dies.** If the room is gone, it is made again under the same code when someone with a seat, or someone who presses Join from the link, comes back. A page shown again after another app is back in its room within 3 s. A connection that hangs is given up after 5 s and tried again instead of staying on "Connecting…".
- **Repeated nicknames are numbered** for everyone ("Ana", "Ana 2").
- **A phone that fell asleep holds nobody's race.** A player who is racing, connected and has sent nothing for 35 s is put out of the race as "Stopped driving", with their last mark, and keeps their seat, so a page that wakes finds the standings.
- **Anyone can ask for the rematch.** "Rematch" shows to every player once two or more are connected. The host's press starts the race at once. A guest's press marks them ready and starts a 15 s count that every page shows ("Ana wants a rematch: 15"). The race starts when everyone connected is ready or when the count ends, so a host who went away no longer holds the room. A player who leaves takes their request along.
- **"Ana joined the room"** / "2 players joined the room" shows on the standings in place of "Waiting for the host", and in the lobby while the host has not started.
- **New achievement, "Best of three":** race 3 times in the same room. It is the 30th achievement.
- **The lobby on a phone held sideways** uses two columns, so one to four players fit without scrolling in both languages. With the quick messages open, the left column shows only their button and list.
- **Online relay:** the online protocol goes to 51 and the relay changed (the room server), so it deploys with the pages. Online rooms under way when it is published may end, and tabs opened before the publish must be reloaded to play online (a page of an older version is refused with the "no room" message). Nothing new is saved.

### Under the hood

- `PROTOCOL_VERSION` is 51; `src/net` gains the pure `rejoin.ts`, `funny.ts`, `room-races.ts` and the rematch rules in `room.ts` (`ask`, `settleRematch`, `REMATCH_MS`), and the relay's `worker/room-object.ts` runs the count's timer.
- The UI side is pure and tested: `invite.ts`, `join-view.ts`, `room-line.ts`, `lobby-layout.ts`; the debug snapshot reports the line shown while "Link copied" is up.
- `docs/game-design.md`, the README and `CLAUDE.md` are updated for spec 051; the full plan is in `specs/051-invite-rematch`.

## v0.36.0

The end of a race says why: a pursuit shows a counting-down notice, and the result names the reason with a tip for the next race (#211; PRs #227 and #231, spec PRs #223, spec 050).

### What you can see

- **A pursuit starts with a notice.** "Police! Don't crash: 15" counts down the seconds of the pursuit. The first race's steer and brake tips may show beside it; the nitro and quick-message tips wait until the pursuit ends. On the small upright phones (360 × 640, 390 × 664 and 393 × 659), where no place beside the scoreboard is clear, the notice stands in the sky, centred and 8 px under the top, instead of over the road. The radar warning, the fine's photo, an achievement's notice and the tips go under it, and nothing overlaps. "You got away!" is centred in its box.
- **The result says why the race ended.** The panel names the reason (a crash with the police behind you, running into the officer at the speed trap, or how many overtakes were missing on which day) and gives one tip for the next race. "New best!" shows only when a best is beaten.
- **An online player who is out sees why.** The out notice shows the reason and a tip for 8 s (4 s without a tip), clear of the last-player line and narrowed away from the messages button on upright phones. It delays an online achievement notice and the touch Menu for up to 8 s (Esc still works).
- **The online out notice is as high as its text,** and the label of a player who is watching moves to the sky, off the scoreboard, where it would meet it on an upright screen (also at 412 × 732).
- **The result's list has a small gap** between the reason or tip and the number rows.
- **The tip box sits 8 px below the top** of the safe area where a place is free; the count and the day's goal keep the same margin.

### Under the hood

- Presentation and layout only: no change under `src/core`, to saved data, the relay or the online protocol.
- The reason and the tip are the pure `src/ui/end-reason.ts` (`endReason`, `endTip`, `newBestFlag`, `wrapLines`), laid out by `menu-layout.ts` and `noticeLayout`; the pursuit notice's place is `mainNoticePlace` and `secondNoticePlace` in `fine-layout.ts`, placed in a fixed order each frame (notice, photo, second notice, radar warning, tip, achievement); the debug snapshot gains `pursuitNotice`, `result.reason`, `result.tip` and `result.form`.

## v0.35.0

The first race teaches itself: it starts rolling with a "3, 2, 1, Go!" count, the first races show tips, and the first days are gentler (#210; PR #224, spec PRs #221 and #222, spec 049).

### What you can see

- **The race starts rolling.** The car starts at 150 km/h shown and a "3, 2, 1, Go!" count, a second each, runs on screen with the day's goal, "Day 1: overtake 40", which then shrinks into the scoreboard's number. A nitro press during the count starts nothing. The count has no sound.
- **The first races show tips that wait for their moment.** Steer first, then brake when a slower vehicle ahead is about to be reached, the nitro after the 5th overtake with a nitro kept, and online the quick messages for 8 s. One tip shows at a time, each disappears when you do what it says, and none shows once you have a saved best. They keep clear of the road, the scoreboard and the touch buttons at the phone and computer sizes checked.
- **The first days are gentler.** The targets are 40, 60, 80 and 100 overtakes on days 1 to 4 instead of 60, 75, 90 and 105; from day 5 on they stay as they were. The car reaches 200 km/h shown about 0.4 s sooner, and the first overtake comes at about 6.5 s instead of 9.6 s. In the balance run the standard driver completes 42 days on 12 roads against 23 before.
- **Online relay:** the relay's code changes with this version, so online rooms under way when it is published may end, and tabs opened before the publish must be reloaded to play online (a page of an older version is refused with the "no room" message). An online race now starts the moment its start message arrives, with no countdown, so pages can differ by a few ticks of network delay.
- **Saved data:** a race-of-the-day best saved earlier the same date by the previous version is dropped once, because the record's format goes from 1 to 2, and a tab of the old version left open on release day can write the old format again, which drops that record once more. Nothing else saved is touched; the tips' progress is never saved.

### Under the hood

- Online protocol 49 (`PROTOCOL_VERSION`): the start message is parsed with exact keys and the old countdown phase is gone, so `online.room.phase` is `lobby` or `race`. The relay changes are in `src/net/room.ts`, `src/net/protocol.ts`, `src/net/session.ts` and `worker/room-object.ts`, which bundles `src/core/count.ts` and `src/core/idle.ts` through `src/net/room.ts`; there is no change to Durable Objects, bindings, `wrangler.jsonc`, migrations or secrets.
- `count.ts` in `src/core` holds the rolling start (`ROLL_SPEED` 30 m/s, `COUNT_TICKS` 180); the tips are the pure `src/ui/tips.ts`, placed by `start-layout.ts`. The race of the day's record is `DAILY_FORMAT` 2.
- Balance by hand (`START_BALANCE=1`): 200 km/h shown at 4.12 s against 4.50 s and first overtake at 6.50 s (median) against 9.60 s on seeds 1 to 40, days completed 42 against 23 on seeds 1 to 12. No number was tuned.

## v0.34.0

Steering answers a quick tap at once, the car turns faster and straightens smoothly, and the shoulder punishes less (#209; PR #219, spec PR #216, spec 048).

### What you can see

- **Steering answers a quick tap at once.** The car turns up to 45° a second at top speed, and never less than 60% of that while it moves. The keyboard ramps 6, 9, 12, 15, so a quick tap is felt at once.
- **The car straightens smoothly.** On release it turns back to the road over a fraction of a second at 45° a second (in snow, the lower of that and 16° a second divided by the cover), instead of snapping straight.
- **The shoulder is gentler.** It slows the car to 100 km/h instead of 70 km/h.
- **The barrier slows more gently,** because it shares the shoulder's slowing rate: from top speed down to its 40 km/h floor takes about 4.8 s instead of 3.7 s. A nitro's end is unchanged.
- **Online relay:** the car rules changed, so online rooms under way when it is published may end, and tabs opened before the publish must be reloaded to play online (a page of an older version is refused with the "no room" message).
- Saved data: nothing new is saved and no format changes.

### Under the hood

- Online protocol 48 (`PROTOCOL_VERSION`), so pages on the old car rules cannot share a room with new ones. `NITRO_EASE_DECELERATION` (8.67 m/s²) keeps a nitro's end as before, so spec 033 SC-002 holds (#209; PR #219, spec 048).
- Tests superseded where spec 048 replaces specs 002, 009 and 018 (the release offset, the dry at-once release); seeded tests re-pinned without loosening and the places fixture re-recorded. Balance: 23 days completed against 22 before, close passes about halved.

## v0.33.0

In online races, the player who went furthest now wins, and a player who stops driving leaves the race (#208; PR #217, spec PR #215, spec 047).

### What you can see

- **Whoever went furthest wins.** The online standings are ordered by each player's mark (the day reached, then the distance) for everyone, a busted player included. Being the last car still racing no longer wins by itself: the last player wins only when their mark passes the best mark of the players who are out, and if they go out first, the best mark wins.
- **Only distance someone drives counts.** A car nobody has steered, braked or boosted since the start has no mark, however far it goes. A mark stops 10 s after the last command and catches up with the car at the next one.
- **30 seconds without a command take a player out** of an online race, as "Stopped driving", with the mark they had. In the last 10 seconds their page shows "Still there? 10", counting down, and any command cancels it. A page that is hidden or loses its network goes out the same way, with the mark it had. Only "Leave race" gives "Left", with no mark and below everyone. A race alone and the race of the day have no such rule.
- **You can see what is missing.** The last player racing reads, for example, "0.5 km more to win", and the players watching read "Ana needs 0.5 km more to win" or "Ana stopped driving: 17".
- **The standings explain the result:** place, name, days, distance, overtakes and the reason (Winner, "Winner · Busted", Busted, Target missed, Stopped driving, Left), in English and Portuguese, laid out for phones, windows and phones held sideways. The list during the race is ordered by the same marks, so its first row is who would win now.
- The achievement "Last car rolling" is now "Furthest of all" ("Mais longe de todos") and goes to the winner by the new rule.
- **Online relay:** the relay's code changes with this version, so online rooms under way when it is published may end, and tabs opened before the publish must be reloaded to play online (a page of an older version is refused with the "no room" message).
- Saved data: nothing new is saved and no format changes; the achievement keeps its saved identifier, so everyone who earned it keeps it.

### Under the hood

- Online protocol 47: the status gains the overtakes, the idle count, the driven state and the mark; an end carries its kind (`stopped` is new) and its mark; `hello` checks the version. `src/core/idle.ts` holds the idle rule (`IDLE_OUT_TICKS` 1 800, `DRIVEN_TICKS` 600), `src/net/standings.ts` the order and the winner (`compareMarks`, `raceOutcome`), `src/net/closing.ts` the missing-km line and `src/net/resume.ts` the catch-up of a reloaded page (#208; PR #217, spec 047).
- The relay changes in `src/net/protocol.ts`, `src/net/room.ts` and about 10 lines of `worker/room-object.ts`. There is no change to Durable Objects, bindings, `wrangler.jsonc`, migrations or secrets, and the relay keeps nothing on disk.

## v0.32.3

A highlighted menu button no longer covers the edge of what is above it (#204; PR #206, spec 046).

### What you can see

- The highlighted button still lifts and tilts, but it now always keeps at least 2 px clear of the row above it, on every menu screen and at every window size. Before, the wide buttons (from about 230 px) tilted into the amber edge of the row above, by up to 2.7 px: "Race of the day", "Play together" and "Achievements" on the title, Back on the car screen, the options buttons, Menu on the result and "Race again" over the line at the bottom of its panel.
- A button that would come nearer gets a smaller share of the lift and the tilt, just enough to keep the 2 px: the widest button (360 px) goes from 6 px and 3° to about 3.9 px and 1.9°, so it still reads as lifted. Buttons with room above, such as Start on the first screen, the pause and its question, keep the whole movement.
- Nothing changes at rest: no button, text or panel moves, and the brightening, its 150 ms and Reduce effects behave as before. When the phone turns or the window is resized, the highlighted button takes its new share at once.
- On the achievements screen Back now keeps clear of the list.
- Saved data, online play and the relay are unchanged.

### Under the hood

- `roomAbove(layout, id)` in `src/ui/menu-layout.ts` measures the room above a button; `highlightShare(width, room)` in `src/ui/menu-anim.ts` gives the share, and `buttonPose` applies it to lift and tilt; `menu-dom.ts` computes it at every layout (#204; PR #206, spec 046).
- Tests cover 13 menu layouts at 17 window sizes, phones held sideways included; the resting layouts are fingerprinted against `main`.
- `src/net`, `worker/` and `wrangler.jsonc` are unchanged.

## v0.32.2

"Endless road" ("Estrada sem fim") is now earned at 7 days in one race instead of 10 (#194; PR #202, spec 045).

### What you can see

- The achievement comes at the seventh sunrise of one race, and its condition reads "Complete 7 days in one race" ("Complete 7 dias em uma corrida").
- If your saved best is 7 to 9 days, the achievement is granted silently the next time the game loads, with no notice, and shows as earned in the achievements list.
- Saved data: the achievement keeps its saved identifier, so everyone who already earned it keeps it. The load-time grant adds that one identifier to your saved achievements, as every earlier achievement granted from the saved best does; no format changes. Online play and the relay are unchanged.

### Under the hood

- One rule, `DAYS_NEEDED` in `src/core/achievements.ts`, serves both the live grant at the sunrise and the grant from the saved best; the condition texts are in `src/ui/text.ts`. The identifier stays `days10` so nobody loses it (#194; PR #202, spec 045), with tests for 6, 7 and 10 days and for old saves.
- `src/net`, `worker/` and `wrangler.jsonc` are unchanged. This PR is stacked on the v0.32.1 release PR (#201) and also carries its changelog and version change.

## v0.32.1

Every screen now fits a phone held sideways under the browser's bar, down to 280 px high (#190; PR #200, spec PR #196, spec 044).

### What you can see

- During a race the scoreboard (overtakes left, speed, distance and nitro) stands whole in the bottom corner away from the touch buttons; before, at 800 × 280, 640 × 280 and 568 × 250 its lower half ran off the screen.
- The first race's tip stands beside the touch buttons' column instead of crossing the pause and nitro buttons, and an achievement's notice moves beside the buttons where they reach its row.
- The pause and its question fit the short window: Resume takes the first row and Options and Give up share the second, and the question's Back and Give up share one row, so "Give up" is no longer past the bottom edge and a double tap on the pause cannot give up by mistake.
- The options leave the logo out where it has less than 32 px, so a highlighted button no longer covers it.
- On the result screen the buttons share one row as wide as the panel, so "New best!" and the achievement's name are no longer cut off.
- The achievements list's rows grow when a condition takes two lines (seen in Portuguese on small screens), so it is no longer drawn over the next row.
- Computers, 740 × 360, 844 × 390 and the upright phones keep their layouts, apart from the achievements' rows of two lines. Turning the phone in the middle of a race lays everything out again and releases the held joystick and brake, as before.
- Saved data and online play: no change. No new text, asset or dependency.

### Under the hood

- UI only (#190; PR #200, spec 044, written in PR #196): `src/ui/scoreboard-layout.ts`, `menu-layout.ts`, `menu-dom.ts`, `menu-anim.ts` (`highlightRise`), `tips.ts`, `achievements-dom.ts`, `result-dom.ts` and `src/style.css`, with a test per acceptance scenario. `src/core`, `src/net`, `worker/` and `wrangler.jsonc` are unchanged.
- Docs: `docs/game-design.md` and the agent guide give the new smallest sizes.

## v0.32.0

The race of the day: one race a day, the same for everyone, that you can try as many times as you like against your own ghost (#172; PR #192, spec PR #187, spec 043).

### What you can see

- A new "Race of the day" ("Corrida do dia") button on the title screen, right under Play. Its road, traffic, weather and places come from the date on your device, so everyone who plays it on that date drives the same race, and the next date brings another.
- From your second try of a date, your best try of the day drives along as a translucent ghost labelled "Best" ("Melhor"), with a marker at the edge of the screen when it is out of view. It starts with you, touches nothing, fades out where its race ended, and is hidden while it is in the same place as your car.
- The result screen shows the day's best and says "New best of the day!" ("Novo recorde do dia!") when you beat it. "Race again" starts the same race again.
- A Share button ("Compartilhar") opens your device's share sheet, or copies the text and says "Copied" ("Copiado") where there is none, or "Not shared" ("Não enviado") if neither works. The text holds the day's best and a link that opens the game on the title screen with Race of the day highlighted. The game sends nothing by itself.
- Two new achievements, "Own rival" ("Rival de si mesmo", beat your own ghost) and "Third time lucky" ("Na terceira vai", improve the day's best three times on one day), 29 in total. With 29 rows, the achievements list rows are slightly smaller so they still fit on one 1280 × 720 screen.
- Saved data: the day's best try, with its ghost, is now saved on your device (`dawn-stint.daily`) for that date only; the next date's first race replaces it. With storage blocked the race of the day still works and the ghost lasts for the visit. Nothing else you saved changes.
- Online: the race of the day is not offered in online rooms. Online races are unchanged, except that an online ghost is now hidden while it overlaps your own car, as the day's ghost is.

### Under the hood

- Rules (#172; PR #192, spec 043): `src/core/daily.ts` turns the device's local date into the seed with an integer hash (the core has no clock) and keeps the tries' improvements; `RaceState` is unchanged. The date is read once in `main.ts` when the race starts.
- Saving: `src/save/ghost-track.ts` records a try as the car's places by tick (within 10 cm at every tick, a ten-day race about 112 000 characters) and `src/save/daily-store.ts` keeps it under `dawn-stint.daily` with a strict parse.
- Online and relay: `src/net/ghost.ts` gains the over-the-car hiding and the end fade; the relay (`worker/`, `wrangler.jsonc`) is unchanged.
- Docs: the constitution already lists the race of the day's saved data (PR #173); `docs/game-design.md`, the README and `CLAUDE.md` are updated.
- Debug: a `daily` block in the snapshot and `?daily=1`; set the browser's date to fix the day.

## v0.31.0

The road now passes through four places, each with its own scenery: countryside, beach, desert and city (#171; PRs #188 and #189, spec 042).

### What you can see

- The race moves through the four places in an order drawn from the race's seed, and the scenery changes gradually from one place to the next while you drive.
- The beach has the sea on the right of the road with foam, palms, umbrellas, kiosks, boats and beach houses, with hills, a lighthouse and islands on the horizon.
- The desert has saguaros, cacti, dry bushes, wind pumps, red rocks, wire fences and adobe houses, with mesas on the horizon.
- The city has rows of shops, flats and offices, a pavement on both sides with street lamps, bus stops, trees and benches, and a skyline on the horizon.
- At night the windows of the city blocks, beach houses and adobe houses glow, the street lamps light faint pools on the pavement, the skyline's windows light up, and the lighthouse's lamp swells every few seconds (it stays dim with Reduce effects).
- Two new achievements, "Grand tour" ("Volta completa", entering the fourth distinct place in one race) and "City lights" ("Luzes da cidade", entering a city at night), 27 in total.
- The title screen's drive stays in the countryside.

### Under the hood

- Rules (#171; PRs #188 and #189, spec 042): `src/core/places.ts` gives the place at any road distance from the seed, with its own hash, and `src/core/place-scenery.ts` dresses the landscape by place. `RaceState` is unchanged and no rule reads the place; a race replayed from a fixture recorded on `main` is identical.
- Drawing: the ground, the shore, the pavement, the outlines on the horizon and the place models are made at load, so the draw calls stay within the budget (at most +1 over `main` at a fixed tick and at most +12 in the worst live change measured, counted by `tests/render/place-budget.test.ts`).
- Debug: `?place=<country|coast|desert|city>` draws one place everywhere, with `race.place`, `places` and `achievements.progress.places` in the snapshot.
- Online and saved data: nothing changes in the relay or in the saved data.

## v0.30.0

Overtakes beyond the day's target now count as a head start on the next day (#167; PR #185, spec 041).

### What you can see

- Once a day's target is met, every extra overtake counts for tomorrow. The scoreboard shows "Target met" with "+N for tomorrow" ("+N para amanhã") beside the number, and a vehicle that passes you takes one back.
- At sunrise the head start is taken off the next day's target, and the discount runs down with the number ("75 - 22" ... "53").
- Two new achievements, "Head start" and "On a roll" (25 in total).
- On the three small upright phone sizes, the achievement notice now shows in the sky, so it no longer covers the scoreboard.

### Under the hood

- Rules (#167; PR #185, spec 041): `DayState.surplus` and `carried` in `src/core/days.ts`, the two achievements `headStart` and `onARoll`, and the count-down and notice placement in `ui/`.
- Online: the away state carries the surplus and the relay checks its exact keys.
- Debug: `race.day.surplus` and `carried`, `scoreboard.beside`, `discount` and `countdown`, `achievements.progress.roll` and `achievements.notice.where`.

## v0.29.0

Full screen on phones: a switch in Options, and the game opens full screen from the home screen (#168; PRs #177 and #181, spec 040).

### What you can see

- Options (also from the pause) has a full-screen button after the effects. Where the browser supports it, it is a switch, "Full screen: on / off" ("Tela cheia: ligada / desligada"), that follows the real state, also after Esc or a system gesture.
- On iPhone, where the browser has no full-screen mode, the button reads "Full screen" ("Tela cheia") and a tap shows "Share, then Add to Home Screen" ("Compartilhar e depois Adicionar à Tela de Início") inside the button. Once the game runs from the home screen, the button is gone.
- Your choice is saved and comes back on your first press of the next visit; it turns off when you leave full screen yourself. Leaving full screen never leaves a brake held.
- The menus, the scoreboard, the online rows and the tips now keep inside the device's safe area (notch and rounded corners).
- Chrome's automatic install bar no longer opens over a race; installing from the browser's menu still works.
- In landscape, Options splits into two columns so every button fits.

### Under the hood

- UI, input, settings and static files only (#168; PR #181, spec 040, written in PR #177): `full-screen.ts` and `full-screen-dom.ts`, `settings.fullScreen`, `public/manifest.webmanifest`, `public/icons/`, Safari's tags in `index.html`. `src/core`, `src/net`, `worker/` and `wrangler.jsonc` are unchanged.
- Debug: `fullScreen` in the snapshot and the `fullScreen` button in `menu.buttons`.

## v0.28.0

Close passes now charge the nitro: five close passes fill a tank (#166; PRs #175 and #178, spec 039).

### What you can see

- Pass a vehicle with at most 0.5 m between the facing sides and no touch, and it counts as a close pass. Five close passes fill the next nitro tank, with the same collect sound as a radar's nitro.
- Five marks beside the tanks show your progress, in the slot where "FULL" / "CHEIO" shows, so the scoreboard does not grow. A touch, or being overtaken, never counts; the marks carry through sunrise and start empty each race.
- A close pass shows "Close!" / "Fino!" beside the rear of your car on the side of the vehicle you passed, with a short white wind ribbon and a brief swell of the wind sound. With Reduce effects there is no ribbon and no movement.
- Three new achievements, 23 in all: "Paint saver", "Weaving through" and "Nerves of steel".
- Online: reload any page opened before this update before you play online, because a returning page's away state now carries the close-pass marks and pages from before it are no longer accepted.

### Under the hood

- Rules (#166; PR #178, spec 039, written in PR #175): `src/core/close-passes.ts`, `closeStep` and `chargeClose` in `stepRace`, `RaceState.close`, the three achievements in `achievements.ts`. Balance on 20 roads is in `specs/039-close-passes/balance.md`.
- Online: `src/net/protocol.ts` and `src/net/ghost.ts` accept and keep the marks in the away state; `worker/` and `wrangler.jsonc` are unchanged.
- Presentation: `render/close-look.ts`, `render/close-streak-mesh.ts`, `ui/close-word-layout.ts`, `ui/close-word-dom.ts`, `ui/nitro-tanks.ts` marks, the wind swell in `race-mix.ts`, and the touch Menu button and photo in the online strips' avoid list (`stripAvoidList`).
- Debug: `race.close`, `scoreboard.marks`, `closeWord`, `closeStreak`, `?close=<0-4>`.

## v0.27.1

The fine's photo now shows on upright phones too (#165; PRs #169 and #174, spec 038).

### What you can see

- On a phone held upright, the photo of a speed-trap fine is now printed at the top of the sky, above the horizon line, clear of the sun and the moon for its 2 s, and the large radar warning gives way to it while it shows.
- Where the sky has no clear place, the photo stands at the centre of the sky over the sun or the moon; only where neither the sky nor the usual place has room, a written notice ("{speed} km/h: +{added}") shows instead for 3 s.
- Computers and landscape phones are unchanged.

### Under the hood

- UI only (#165; PR #174, spec 038, written in PR #169): `skyPhotoLayout`, `photoPlaceFor` and `uprightPhone` in `ui/photo-layout.ts`, `stage.skyDiscsAt`, the written notice `fineRead` in `ui/text.ts`, and `markerAvoid` for the online strips. `src/core`, `src/net`, `worker/` and `wrangler.jsonc` are unchanged.
- Debug: `photo.where` (`sky` or `below`) and `fineNotice` kind `fine` when the written notice stands in for the photo.

## v0.27.0

The speed trap is redesigned: a controlled 100 m stretch before each radar, a beam on the road, a large warning in the sky, a photo of the fine, and a nitro for driving through clean (#153; PRs #162 and #163, specs 036 and 037).

### What you can see

- Every speed trap now has a controlled stretch of 100 m before its line, marked by a red and white band across the lanes. The fine is read from the highest speed you show in the stretch and applied once, on the line. Keep to 120 km/h or less all the way and you pass clean.
- A clean pass gives one nitro into a free tank, which fills with its own sound. With both tanks full there is no reward.
- A radar beam lights the road from the officer to the far barrier: red while you are over the limit, green when you are within it.
- A large round "120" warning in the sky counts down "RADAR · {n} m" to the line, with "!" while you are over and "✓" while you are within the limit. It replaces the scoreboard's radar row, and has a compact form on a short landscape phone.
- A fine now shows a photo of the moment, with your speed and the overtakes added ("Fined: …"), for 2 s, clear of the road ahead and the controls. With Reduce effects it does not move.
- A new achievement, "Good deal" ("Bom negócio"): get 3 nitros from radars in one race. "By the book" now counts whole clean stretches.
- Online: reload any page opened before this update before you play online, because pages from before it and updated pages no longer understand each other's away state.

### Under the hood

- Rules (#153; PR #162, spec 036): `STRETCH_LENGTH` 100 m and `TRAP_REWARD` 1 in `src/core/`, `passTraps` in place of `fineTraps`, `RaceState.police.stretch` and `lastPass`, the twentieth achievement `goodDeal`, `render/stretch-mark-mesh.ts`, and the reward fill in `ui/nitro-tanks.ts`.
- Visuals (#153; PR #163, spec 037): `render/radar-look.ts` (pure), `render/radar-beam-mesh.ts`, `ui/radar-sign-layout.ts` and `ui/radar-sign-dom.ts`, `ui/photo-layout.ts` and `ui/photo-dom.ts`; presentation only, nothing in the rules changes.
- Online: the away state in `src/net/protocol.ts` gained the required keys `stretch`, `top` and `reward`, checked exactly. `worker/` and `wrangler.jsonc` are unchanged.
- Debug: `race.police.stretch`, `lastPass.top` and `lastPass.reward`, `police.stretchMark`, `radarBeam`, `radarSign`, `photo` and `view.roadAheadBands`; `scoreboard.radar` is gone.

## v0.26.0

The scoreboard now shows your nitro tanks, and canisters you cannot use are dimmed (#152; PR #158, spec 035).

### What you can see

- Two cyan tanks on the scoreboard replace the "Nitro 2" text. A kept nitro is a full tank and a free place is an empty outline. The nitro in use drains its tank over its 3 s, and with 2 kept a third tank drains beside the two full ones.
- With 2 nitros kept, "FULL" ("CHEIO") shows beside the tanks, and every canister on the road is drawn still, dim and without its beam, because it would give you nothing.
- Driving over a canister with 2 kept blinks the tanks 3 times and plays a soft falling blip. With Reduce effects the blink is a still cyan border. The tanks have an accessible text in English and Portuguese.
- The scoreboard is 10 px taller than before.

### Under the hood

- Presentation only, nothing in `src/core/` changes: the rules, the balance and the online messages are untouched. `ui/nitro-tanks.ts` is pure (`tanksView`, `fullPass`), `scoreboard-dom.ts` builds the row once and updates it in place, `canister-look.ts` holds the dimming (`DIM_BODY`, `DIM_GLOW`), and `sound.canisterFull` is built in code (#152; PR #158, spec 035).
- Debug: `?nitro=<0-2>` with `?debug=1` sets the start count of the page's offline races, and the snapshot gains `scoreboard.tanks`, `canisterLooks[].dimmed` and `audio.race.events.canisterFull`.

## v0.25.1

The nitro canister is easier to see on the road (#151; PR #155, spec 034).

### What you can see

- The canister is drawn about 2.5 times larger, floats a little above the road and turns slowly.
- A cyan light beam rises from it and shows through fog from about 60 m. In full fog or snow the beam is still a thin sliver at 40 to 60 m.
- With Reduce effects the canister stays still and the beam is softer and steady.

### Under the hood

- Presentation only, nothing in `src/core/` changes. `render/canister-mesh.ts` draws the canister and the beam, and every tunable number is in the pure `render/canister-look.ts` (the beam's `BEAM_STRENGTH` is a constant to tune) (#151; PR #155, spec 034).

## v0.25.0

Nitro: collect canisters on the road and go over the top speed for a moment (#144; PR #149, spec 033).

### What you can see

- Nitro canisters stand in the lanes of the road, 8 per race day, the same for every player. Drive through one to collect it; you start every race with 1 nitro and can keep at most 2.
- Press Space, or the new touch button above the brake, to use one: the car goes up to 280 km/h on the speedometer for 3 s, then eases back to 200 km/h. A crash, the brake, a bust or the end of the race ends it at once.
- The scoreboard shows how many nitros you have and the time left on the one in use. Tips and texts are in English and Portuguese, and the pause, message and Menu buttons moved above the nitro button or beside the brake.
- Flames come out of the exhaust (on other players' ghost cars too, when they go above 200 km/h), the view pulls back a little and speed lines streak at the screen's sides. With Reduce effects they are smaller and fainter.
- New sounds: a collect cue and the nitro's turbo whoosh, which follow the volume and the mute.
- The speed traps still read your speed: a pass on nitro above 120 km/h is fined. The police car chasing you keeps up with a nitro, and the arrest scene stops a little later when you are busted at high speed.
- Four new achievements, nineteen in all: Full send (Pé embaixo, 5 overtakes during one nitro), Pure engine (Motor puro, a day's target met without a nitro), Turbo getaway (Fuga turbinada, a nitro used in a pursuit that you get away from) and Say cheese (Sorria para a foto, a speed trap passed above 250 km/h).
- Online: reload any page that was open before this update before you play online, as older pages' `away` messages are dropped and their speeds are out of reach of the new limits.

### Under the hood

- Spec 033: `src/core/nitro.ts` (`RaceState.nitro`, canisters from the seed and the road day, `CANISTERS_PER_DAY` 8 to tune), `stepCar`'s `boost` up to `NITRO_SPEED` 56 m/s, `InputCommand.nitro`, the four achievements, and `render/nitro-look.ts`, `render/flames.ts`, `ui/speed-lines-dom.ts` and `audio/nitro-sound.ts` for the look and sound (#144; PR #149).
- `src/net/protocol.ts`: the away state now requires the nitro state, and the reach and shown-speed caps follow a car at 56 m/s. `src/net/ghost.ts` draws a ghost's flames from the status speed already sent, with no new message field (PR #149).
- `docs/game-design.md` and `README.md` now allow the nitro alone as the one boost; still no other items, fuel or damage. Balance (SC-004): the best gain in overtakes is 4.1 %, so the day targets are unchanged (`specs/033-nitro/research.md`, R11).

## v0.24.1

No gameplay changes: nothing you can see or play differs from v0.24.0.

### Under the hood

- The page head of `index.html` carries the Playfou ownership meta line (#143; PR #146, spec 032).

## v0.24.0

The speed trap is now a proper trap: a real sign, an officer with a radar gun, and a flash when you are fined (#136; PR #141, spec PR #140).

### What you can see

- The trap's sign is a real speed limit sign facing the traffic, a round face with a red ring and "120" over it, and a plate that reads "Radar". It shows while the trap is up to 60 m ahead.
- From the sign to the trap, the scoreboard has a "Radar 120" row: red with a warning triangle while you are above 120 km/h, green with a check at or below.
- An officer with a radar gun stands on the right shoulder just before the trap. If your car touches the officer you are busted at once, with the usual arrest scene: the trap's police car pulls in behind you. Online, a busted player is eliminated.
- The officer leaps clear over the barrier when your car is about to hit.
- A fine now shows one flash at the radar gun with the camera sound, and the speed the radar read: "{speed} km/h: +{added}".
- Pass the trap at 120 km/h or less and a small "Radar: OK" shows.
- Because the officer stands before the trap car, a car drifting onto the right shoulder meets the officer first, so pursuits that start from the trap car are rarer unless you hold the lane edge.
- Online: pages opened before this update send `away` messages that are now dropped, so reload the page after the update, before you join an online race.

### Under the hood

- The core adds the officer (`officerOf`, `officersBetween`, `touchesOfficer`) and `RaceState.police.officerHit`; `fineTraps` records each pass as `lastPass` and a fine's `shown`. Spec 031.
- `src/net/protocol.ts`: the exact parse of `away` messages changed, so older pages' `away` messages are dropped by the relay and by newer pages.
- New presentation modules: `render/trap-sign-mesh.ts`, `render/officer-mesh.ts`, `render/officer.ts`, `ui/trap-sign-dom.ts` and `ui/radar.ts`; the debug snapshot adds `police.officer`, `police.flash`, `police.sign`, `scoreboard.radar` and `fineNotice.kind` (`specs/031-speed-trap-polish/contracts/debug-api.md`).

## v0.23.1

The arrest scene no longer ends with the police car in the wrong place (#135; PR #138, spec PR #137).

### What you can see

- If you braked right after hitting a police car and were busted a few seconds later, the arrest scene could end with the police car beside or ahead of your car. Now every arrest scene ends with the police car stopped 6 to 8 m behind your car, on the shoulder.
- The scene may now last up to 5 s instead of 3 s. Any key or tap still skips it, and the result, your best and your achievements are those of the moment of the crash.
- This removes the known limit of v0.23.0. Online behaves the same.

### Under the hood

- Presentation only: nothing changes in `src/core/`, save data, the network or the fixed-tick loop.
- `src/render/arrest.ts`: `planArrest` fixes the scene's `stop` and `length` once, at scene tick 0. The scene's audio and caption marks follow the stop.
- The debug snapshot adds `police.scene.stop` and `police.scene.length` (`specs/030-arrest-stops-behind/contracts/debug-api.md`).
- Tooling only: CI deletes a pull request's Cloudflare preview when the pull request closes (#132; PR #134, spec PR #133).

## v0.23.0

The police pursuit is now one continuous scene, with a 3 s arrest when you are busted (#127; PR #130, spec PR #128, constitution PR #129).

### What you can see

- The police car you hit is the one that chases you: it shakes from the impact, its light bar flashes, the siren rises over a second, and it drops in 7 to 9 m behind you. No second police car appears.
- While it chases, it follows your lane changes with a short lag and leans into them.
- Outlast the 15 s and it turns its lights off and falls away, with a "You got away!" notice (in Portuguese, "Escapou!").
- If you are busted, a 3 s arrest scene plays before the result: your car rolls onto the shoulder, the police car stops behind it, the siren and the engine fade and "Busted!" ("Preso!") shows. Any key or tap skips straight to the result, and that press does nothing else.
- The result, your best and your achievements are those of the moment of the crash, whether or not you skip the scene.
- You can no longer crash into the place the police car left, so a rear-end hit on a police car is no longer followed by a second crash into the same car a moment later.
- Online, the busted player sees the scene before the "Busted" notice and the watching view; the other players see the "Busted" row as before.

### Known limits

- Game tabs opened before this version break online rooms around the publish. Players should reload open tabs.
- If you brake right after rear-ending a police car and are busted within a few seconds, the arrest scene can end with the police car beside or slightly ahead of your car instead of behind it. The result is not affected.

### Under the hood

- Spec 028 is built in one slice (#127, slice 1/1; PR #130, spec PR #128, `specs/028-police-pursuit-polish/`).
- Constitution 1.3.1 (PR #129): a player's own race may take the police car that chases them out of its contacts and count, while every other player keeps it in its lane. It is kept in `RaceState.police.outOfRace`, and the traffic is still a function of the seed and the tick.
- The chase and the arrest scene are pure steppers beside the race, never written into it: `src/render/pursuer.ts` and `src/render/arrest.ts`.
- The debug snapshot exposes `race.police.outOfRace`, `police.pursuer` with its stage, `getaway` and `police.scene` (`specs/028-police-pursuit-polish/contracts/debug-api.md`).

## v0.22.0

Four new achievements (#121; PR #125, spec PR #124).

### What you can see

- Clean getaway: last a whole 15 s police pursuit without a crash.
- By the book: pass 5 speed traps in one race at 120 km/h or less.
- Emergency convoy: overtake an ambulance, a fire truck and a police car in one race day.
- Signal reader: 25 overtakes of signalling or lane-changing cars or vans in one race with no crash.
- They join the eleven already there, are saved on the device like the others and are earned in online races too. Names and conditions are in English and Portuguese.
- On a short landscape phone screen, the achievements list now scrolls.

### Under the hood

- Spec 027 is built in one slice (#121, slice 1/1; PR #125, spec PR #124, `specs/027-more-achievements/`).
- The four are read per tick beside the race in `src/core/achievements.ts`, with new vehicle roles in `src/core/roles.ts`; they never enter the race state.
- The debug snapshot exposes the progress as `achievements.progress`, and each vehicle's `role` in `race.traffic.vehicles`.

## v0.21.0

The police now chase you after a hit, and from day 2 there are speed traps (#111; PR #122, spec PR #118).

### What you can see

- Run into a police car in the traffic and a 15 s pursuit starts: its light bar flashes red and blue, and a police car with lights and a siren follows right behind yours.
- Crash into any vehicle during those 15 s and you are busted: the race ends at once and the result screen says "Busted!" (in Portuguese, "Preso!"). It counts for your best result like a race given up. Scraping the barrier or driving on the shoulder is no crash.
- Drive 15 s without a crash and the police drop back, the siren fades and the car you hit drives on.
- From day 2, each road day has one speed trap: a police car parked on the right shoulder, with a "Radar 120" sign 300 m before it.
- Pass the trap above 120 km/h on the speedometer and you are fined: 10 more overtakes to make that day (never above the day's target), a short sound and a "+10 Speeding" notice beside the scoreboard. At 120 km/h or less it costs nothing.
- Online, being busted eliminates you: you see "Busted on day N", then watch, and the standings mark your row "Busted". Pursuits are local to each player's page; every player meets the same traps.

### Known limit

- A game tab opened before this version drops room messages after a player is busted. Players should reload open tabs.

### Under the hood

- Spec 026 is built in one slice (#111, slice 1/1; PR #122, spec PR #118, `specs/026-police-pursuit/`).
- The traffic still depends only on the seed and race time: the spec 011 fingerprints are unchanged, and the pursuit and the fine are rules of the player's own race.
- The debug API gains `race.police`, `race.result.reason`, `police` and the siren and fine entries of `audio.race`.
- The siren and the fine's cue are generated in code; `docs/game-design.md` is updated.

## v0.20.0

The traffic now changes lanes: cars and vans signal first, then move over (#110; PR #119, spec PR #117).

### What you can see

- Watch a car or a van light its amber lamps for 1.5 s, then change to the next lane in about 1 s, and later come back.
- Trucks keep the right lane.
- Lane changes start on day 2 and grow more frequent up to day 5.
- See the same changes as everyone else in an online room: they depend only on the race's seed and time, so every player sees them and a race replays exactly.

### Known limit

- Right after this release, a room where one page still runs the previous version and another the new one would show different traffic. Everyone should reload the page to play the same version.

### Under the hood

- Spec 025 is built in one slice (#110, slice 1/1; PR #119, spec PR #117, `specs/025-lane-change-signals/`).
- `src/core/lane-change.ts` and `src/core/traffic.ts` are pure: the decision for each visit is memoised per plan, one try per vehicle in each window of 30 s.
- Collisions and overtakes treat a vehicle in the middle of a change like any other.
- Each vehicle has two amber lamp points, and the debug snapshot shows the lane-change state.
- `docs/game-design.md` section 9 is updated.
- Docs only: the constitution is amended to 1.3.0 (#116) and a spec for police pursuit and speed traps is written (#118); neither is in the game yet.

## v0.19.0

The traffic now shows six more vehicles, so the road looks more varied (#109; PR #114, spec PR #112).

### What you can see

- Meet a police car and a luxury SUV among the cars, an ambulance and a flat truck among the vans, and a fire truck and a garbage truck among the trucks.
- See the same vehicles as everyone else in an online room: every page draws the same models.
- Keep the first car as the only orange vehicle on the road: the fire truck and the ambulance's stripe are painted wine red.

### Under the hood

- Spec 024 is built in one slice (#109, slice 1/1; PR #114, spec PR #112, `specs/024-more-traffic-vehicles/`). It is presentation only: `src/core/`, the worker and the relay are untouched. The models come from Kenney's Car Kit (assets PR #108).
- Tests read every traffic model's size and cover the colours of all 13 traffic models.

## v0.18.0

An online race now has a menu. It is not a pause: the race goes on for everyone while it is open (#104; PR #107, spec PR #106).

### What you can do

- Open the menu during an online race with Esc or P on the keyboard, or with the new Menu button on a touch screen. Press the same key or button again to close it.
- Find Continue, volume, mute, language and Leave race in it, and change the settings without leaving the race.
- Leave race asks you to confirm, then leaves the room and opens the title screen. The others race on, and you stay in the standings with the distance you covered.
- Open the same menu while you watch the race after an elimination: Esc, P and Menu no longer leave the room at once.
- Keep the single-player pause exactly as it was.

### Under the hood

- Spec 023 is built in one slice (#104, slice 1/1; PR #107, spec PR #106, `specs/023-online-race-menu/`). `src/core/`, the worker and the relay protocol are untouched.
- The README links the live game and shows real screenshots (#105).
- Six more Kenney Car Kit vehicle models are added as assets only (#108); they are not in the game yet. A spec for more vehicles in the traffic is written (PR #112).

## v0.17.0

You can now choose your car. Three are on offer on the title screen, each with its own look and its own engine sound (#85; PR #102, spec PR #98).

### What you can do

- Choose one of three cars from the new Car button on the title screen: Early Riser, Heavyweight and Violet Hour. Each has its own look and its own engine sound, and you hear it rev on the car screen.
- Drive any of them the same way: all three drive exactly alike, so the choice is about taste, not advantage.
- Keep your choice: it is saved on the device and is there the next time you play.
- See each online player's own car: every ghost is the car its player chose.
- See the traffic's orange sedan and flat truck in wine red, so your first car is now the only orange vehicle on the road.
- Open Options with a double tap on a phone without it closing again at once.

### Known limit

Right after this release, a page cannot join an online room that was opened on the previous version: it stays on "Connecting…". Leave it and open a new room.

### Under the hood

- Spec 022 is built in one slice (#85, slice 1/1; PR #102, spec PR #98, `specs/022-choose-car/`). The car is presentation only: nothing in `src/core/` knows it.
- The relay now keeps each seat's car, sent once in `hello` and forwarded in the room's list. Constitution 1.2.0 (PR #99) allows it.
- The saved data gains the chosen car in the settings.
- The luxurious sports car model is the third car's asset (#88).

## v0.16.0

The game now has eleven achievements. Each one is announced beside the road the moment it is earned, a new Achievements button on the title screen lists them all, and they are kept on the device (#86; PR #100, spec PR #94).

### What you can do

- Earn eleven achievements: 1, 5 and 10 days completed, a day without a crash, the snow and the fog crossed cleanly, 100 overtakes in a race, the day's target met before sunset or in the last 10 seconds, and an online race finished and won.
- See a short notice beside the road for 4 s when one is earned, without the race stopping. Several notices come one after the other.
- Open the new Achievements button on the title screen to see all eleven, what each one asks and which ones you have. The list scrolls on a small screen.
- Keep them: they are saved on the device, like the best result, and are there the next time you play. A best result saved before this version gives the achievements it deserves, with no notice.
- Find the trophy for 5 days as the achievement "Dawn trophy". The "Trophy! 5 days completed" line is gone from the result screen and the standings; a notice earned too late to be seen during the race shows in its place. The mark beside the title's best line stays.
- Keep everything else: the races are the same tick for tick, and the title's car, a race you watch and `?race=1` earn nothing.

### Not there yet

Sounds for the menu buttons, and the car choice (#85). Known and accepted: at 390 × 844 a double tap on Options opens it and goes straight back to the title, because the second tap lands on the options screen's Back button; on upright screens of about 375 × 553 or smaller there is no free place beside the road and a notice covers the speed and distance line for its 4 s. Not checked: Safari, real phones, and a notice while watching an online race.

### Under the hood

- Spec 021 is built in one slice (#86, slice 1/1; PR #100, spec PR #94, `specs/021-achievements/`). The rules are the pure `src/core/achievements.ts`, which reads each tick of a race the player drives from its states alone; nothing in the race reads it. The two online achievements come from the room's table (`src/net/standings.ts`).
- They are saved under a new key, `dawn-stint.achievements`, in `src/save/achievements-store.ts`: the storage is read again before each save so another tab's stay, identifiers this version does not know are kept, and blocked storage lasts for the visit. The best result's and the settings' keys are untouched. Constitution 1.1.0 (PR #96) added achievements to the saved data.
- With `?debug=1` the snapshot has an `achievements` block and the scene `achievements`; `result.trophy` and `online.standings.trophy` are gone. The criteria this replaces in specs 011 and 014 are marked, and `docs/game-design.md` follows.
- PR #98 only adds a spec (choose your car, `specs/022-choose-car/`) and PR #99 only changes the constitution (1.2.0, the relay forwards the car choice); neither changes anything a player sees.

## v0.15.0

The car's engine now sounds like an ordinary four-cylinder road car instead of one looped hum. It answers the owner's feedback on v0.13.0 that the engine was very bad and not natural at all.

### What you can do

- Hear the engine rev up and change gear three times on the way to top speed, letting go for a moment at each change, and settle at a calmer note at top speed (#83; PR #95, spec PR #91).
- Hear it drop at once under the brake, going quiet and dull while it steps down through the gears, and pick up again from second gear after a crash.
- Hear the difference between accelerating, holding a steady speed and coming off the throttle, with no audible loop, so top speed, where you spend most of a race, does not tire the ear.
- Keep everything else: the volume, the mute, the pause, a hidden tab and the watching view of an online race work as before, and no other sound changes.

### Not there yet

Sounds for the menu buttons. The engines of the other two samples the owner liked (a deep V8 and a sporty six-cylinder) are kept for the car choice (#85). Known and accepted: the one wait before the first race is longer, because the engine's sounds are prepared once per page. The reviewer measured medians of 187 ms against 118 ms on a desktop, and 733 ms against 265 ms with Chromium's CPU slowed 4 times, which is only an indication for a slow phone.

### Under the hood

- Spec 020 is built in one slice (#83, slice 1/1; PR #95, spec PR #91, `specs/020-engine-sound/`). The engine is made in code, with no new file or dependency: `renderEngine` in `src/audio/engine-sound.ts` renders 8 short loops once per page, and `engineMix` gives each loop's share from the revs and the load, all played from one signal so they never drift apart. The gear, the revs and the load come from the pure `stepEngine` in `src/audio/engine-drive.ts`, stepped beside the race once per tick: nothing in `src/core` changed or reads them.
- Everything that tells one engine from another is one `EngineCharacter` block of data, so another engine needs only its own block.
- With `?debug=1`, `audio.race.engine` reports `revs`, `gear` and `load` in place of `pitch`. The criteria this replaces in specs 012, 016, 017 and 019 are marked, and `docs/game-design.md`, `README.md` and `CLAUDE.md` follow the new engine.
- PR #94 only adds a spec (achievements, kept on the device) and PR #96 only changes the constitution (1.1.0, saved data includes achievements); neither changes anything a player sees.

## v0.14.1

A fix release for online rematches. A player who was out of a race, watched it with the tab hidden and came back during the rematch heard only the ambience for that whole rematch. Now they hear their own car again.

### What you can do

- Hear your own car in an online rematch after watching with the tab hidden: the engine, the wind, the tyres and the cues are back (#78; PR #92, spec PR #87).
- Keep everything else: the offline game, the races, the look and the other sounds are unchanged. Events that happened while the tab was hidden are counted, not played late.

### Not there yet

Sounds for the menu buttons.

### Under the hood

- `setUpOnlineRace` in `src/main.ts` stops the race's sounds, since a hidden page draws no frame between two races, and the first frame of the new race begins its own (spec 019).
- PR #91 only adds a spec (a natural engine sound) and changes nothing a player sees.

## v0.14.0

Snow and fog now come and go gradually instead of switching on, which answers the feedback on v0.13.0 that the weather changed too suddenly.

### What you can do

- See the snow build up over 10 s, with a few flakes first and then more, as the road, the ground, the scenery and the mountains whiten little by little, farther places a little ahead of nearer ones, so you still see it coming. It melts away just as gradually, with no hard white line sweeping the road (#82; PR #89, spec PR #84).
- See the fog thicken over 8 s and lift over the last 8 s of its stretch, the horizon fading with it. The viewing distances at full fog are the same as before.
- Feel the car grow slippery as the road whitens and recover as it clears, never in one step. The handling follows the snow you see.
- Hear the tyres' snow sound fade in and out with the snow on the road.
- Read the road on the white: in the snow the barriers have two tones, so one of them always stands out from the ground, and the lines and edges stay readable.
- Keep everything else: one snow and one fog stretch a day from the seed, the same weather for every player of a room, and the traffic, target and crash rules.

### Not there yet

Sounds for the menu buttons. Known and accepted: a tab left open from before this version can share an online room with a new one, and the two can disagree about the overtakes left of a player whose page is hidden; reloading the page avoids it.

### Under the hood

- Spec 018 is built in one slice (#82, slice 1/1; PR #89, spec PR #84, `specs/018-gradual-weather/`). `snowCover` in `src/core/weather.ts` is the one number from 0 to 1, a pure function of the seed and the race tick, that the handling, the picture and the tyres' sound follow. The 10 s, 8 s and 3 s are starting numbers that stand together there, and everything else is derived from them.
- `docs/game-design.md`, `README.md` and `CLAUDE.md` follow the new weather.
- The player's sports car model, `public/models/dawn-stint/sports-car.glb`, is added with its credit (#85; PR #88). The game does not use it yet, so nothing changes for players.
- PR #87 only adds a spec (race sounds in a rematch after watching with the tab hidden) and changes nothing a player sees.

## v0.13.0

You can now pause a single-player race, go on from the same moment, or give it up. The race stands still while it is paused, so a pause never changes how a race ends.

### What you can do

- Pause a race with Esc or P, or with the pause button that shows beside the brake when the touch controls are on (#46; PR #80, spec PR #76). The race goes on from the same moment when you resume.
- Have the race pause by itself when the tab or the app goes to the background: it comes back on the pause screen.
- Choose Resume, Options or Give up on the pause screen. Options opens the usual options screen over the paused race, also to change the language, and goes back to the pause.
- Give up a race: it asks once, and the race counts for your best result as if it had ended at that moment. Then the title screen opens.
- Hear the pause: the race's sounds stop while paused, and they go on when you resume. A crash that was sounding is not played twice.
- Keep everything else: a held key or finger does nothing after a resume until you press it again, and the same seed and keys still give the same race. A press or tap right after a pause screen opens, within 0.4 s, is ignored, so a double tap never presses a button that has just appeared.
- There is no pause online: an online race goes on for everyone, and the pause keys and button do nothing there. There is also none during Play's opening camera move or after the race has ended.

### Not there yet

Sounds for the menu buttons. Known and accepted: the pause button can move when the scoreboard's text changes width, if the board reaches its place, which was not seen at the sizes checked; a double press of Enter on Options can reach the language button, as it already does from the title screen.

### Under the hood

- Spec 017 is built in one slice (#46, slice 1/1; PR #80, spec PR #76, `specs/017-pause-race/`). The pause is a state of the screen machine, never of the race: it holds the loop as Play's camera move does, so no tick runs and none of the paused time is caught up. It is independent of the debug `pause()`.
- One rule, `mayPause` in `src/ui/pause.ts`, decides for Esc, P, the pause button and a hidden page.
- A new `hold()` in `src/audio/race-audio.ts` ends the loops and cues and keeps the event counts. The per-frame start of the sounds from v0.12.1 is replaced by it only while the race is paused.
- `src/core` and the relay are unchanged.
- With `?debug=1` the snapshot reports the scenes `pause` and `giveUp`, `race.playerPaused`, `touch.pause` and `pauseText`.

## v0.12.1

A fix release for online races. After a page reload, the race sounds were missing for the whole race, even after a click or a key press. Now the first key press or touch brings them back.

### What you can do

- Hear the race again after a reload in an online race: the first key press or touch brings the sounds at the levels of that moment, everything for a driver and the ambience alone for a watcher (#69; PR #77, spec PR #75).
- Hear the race too when you were invited and your first press comes after the race has started; before, that race stayed silent.
- Keep everything else: the offline game, the seed's races, the look and the other sounds are unchanged. Nothing that happened before the press is played late.

### Not there yet

Pausing a single-player race (#46, in planning) and sounds for the menu buttons.

### Under the hood

- The page had remembered that the race's sounds had started although no press had yet created the audio they need, so it never asked for them again. The flag in `src/main.ts` is gone: the page asks on every frame a race is shown, and `src/audio/race-audio.ts`, the only place that knows whether the sounds are on, starts them when they are not.
- A new test file, `tests/audio/race-sounds.test.ts`, has one test per acceptance scenario with a stand-in for the browser's audio. Spec 016 is in `specs/016-reload-race-sounds/`.
- `src/core` and the relay are unchanged. PR #76 only adds a spec (pausing a race) and changes nothing a player sees.

## v0.12.0

Dawn Stint's online rooms can now be open to everyone, and players can talk with eight quick messages. The host can open a room, a list under Play together shows the open rooms to join, and a message shows beside the sender's nickname in the lobby, the race and while watching. This is the last slice of the 13-slice roadmap.

### What you can do

- Open your room to everyone: the host has a switch in the lobby and on the standings, every room starts private, and the choice stays through races and when the host passes to another player (#13; PR #72, spec PR #71).
- Join an open room from the list under Play together: it shows up to 20 rooms that have not started, the latest first, each with its code and its number of players and no names, full rooms are marked and cannot be picked, and the list says when it is connecting, empty or offline. Picking a room joins it as typing its code does.
- Send one of eight quick messages with the keys 1 to 8 or with a messages button, in the lobby, during the race and while watching (PR #73). The button is always in the lobby and over a race only with the touch controls on. There is no free chat: only the message's number travels, and each reader sees it in their own language, the last one being "Good luck!".
- Read a message for 4 s on the sender's line in the lobby, on their scoreboard row and on their ghost's label or marker; a newer message replaces the older one. A player can send one a second, and a page that was frozen drops the messages that waited for it instead of showing them as new.
- Keep everything else: the offline game is unchanged, the same seed and keys still give the same race, and the game has the same sounds and look as v0.11.0. On a landscape screen the out notice now starts right of the scoreboard, and pressing Create room while a join is under way leaves the picked room first.

### Not there yet

Pausing or leaving a race (#46), the sound after a page reload during an online race (#69), and sounds for the menu buttons. Known and accepted: right after this release is deployed, a page with the new code can stay on "Connecting…" if it meets a room that still runs v0.11.0, until that room's players leave; reloading the page does not help while the room still runs the old code. With many players, a ghost's label and its message can be partly covered by a marker or a row.

### Under the hood

- Spec 015 is built in two slices: open rooms and the list (#13, slice 1; PR #72) and quick messages (slice 2; PR #73). The spec is PR #71.
- The relay gets a second Durable Object, `RoomList` (binding `LIST`), with its `v2` migration, which runs in production for the first time with this release. It lives in memory only: an open room reports each change and repeats every 15 s, and an entry not refreshed for 40 s leaves the list. The relay asks the pages of an open room for a sign of life every 15 s, so a room that vanished leaves the list in about 45 s.
- The relay counts each kind of message apart, so periodic ones cannot push out single ones; the open switch, the sign of life and the quick message are read only in their exact text. The relay keeps no message.
- Known cost: an open room forgotten on a screen uses the free plan's daily duration allowance in about 14 hours by the plan's estimate, and online play would then fail until 00:00 UTC. Nothing is charged.
- `src/core` is unchanged: the road, traffic, weather and day clock remain functions of the seed and the race time.
- With `?debug=1` the snapshot's `online` block reports `room.open`, `switch`, `list`, `said`, `quickButton` and `quickChoice`.

## v0.11.0

Dawn Stint now has online play. You can open a private room for 2 to 8 players, share its code or link, and race everyone on your own copy of the same road, seeing the others as ghosts. Whoever misses the day's target is out and watches the rest, the last one racing wins, and the host can start a rematch.

### What you can do

- Open a private room with Play together, type a nickname and share the 4-letter code or the link; friends join with the code or by opening the link. Two to eight players fit, the host starts the race once two are in, and a 3 s countdown begins it (#12; PRs #66, #67, #68).
- Pick a nickname of 1 to 12 letters, digits and single spaces. It is saved on the device, and an offensive word is swapped for "Driver N".
- Race the same road, traffic, weather and day as everyone in the room, each on your own copy, and see the others as glowing ghosts in their own colours, also at night and in fog. A player far ahead or behind shows as a marker with the distance.
- Keep racing when something goes wrong: an online race never pauses, and a player who locks the phone, switches tab or loses the connection keeps racing with no input and can come back until the car is eliminated.
- Be out when you miss the day's target at a sunrise: a notice shows for 4 s how far you got, and then you watch the race starting with the leader. The left and right arrow keys, A and D, or two buttons on screen follow another player, and Menu or Esc leaves the room.
- Win by being the last one racing, which decides the race at once; if the last ones go out at the same sunrise, the greatest distance wins. Everyone then sees the same standings.
- Start a rematch from the standings: the host presses Rematch and the same room races again on another road, with everyone in it, also players who arrived during the race. Online results count for your best result too.
- Read a scoreboard row for every player during an online race: the place, the nickname, and the overtakes left in the day, or the day a player went out.
- Keep everything else: the offline game is unchanged, the same seed and keys still give the same race, and the game has the same sounds, look and controls as v0.10.0.

### Not there yet

After a page reload during an online race the race has no sound (#69), pausing or leaving a race (#46), a public list of open rooms, and sounds for the menu buttons. Known and accepted: a player who keeps tapping to drive when the standings open can press Rematch or Menu after the first 0.7 s.

### Under the hood

- Online play is built in three slices: rooms, nicknames and ghosts (#12, part 12a; PR #66), elimination, standings and rematch (part 12b, slice 1; PR #67), and the out notice, watching and the scoreboard of every player with the README (part 12b, slice 2; PR #68). The specs are PRs #64 and #65.
- The relay is a Durable Object (`Room`, one per code) in the game's own Worker `dawn-stint`, with its `v1` migration, and it keeps nothing on disk: a room lives in memory and goes when its players do. This is the first production deploy that includes it, so the release applies the migration.
- The relay holds no game rule. Each race has one table of who raced and how each player's race ended, sent whole to every page, so every page shows the same standings; the winner and the order come from one pure function (`raceOutcome` in `src/net/standings.ts`). The new messages are bounded and checked on the page and in the relay.
- `src/core` is unchanged: the road, traffic, weather and day clock remain functions of the seed and the race time, and an online race is a clocked drive that the loop steps to the room's tick.
- Pull request previews now use Worker Previews (`wrangler preview`), because version previews cannot carry a Durable Object; `pnpm preview:online` serves the game with the relay in Wrangler's local emulator for QA.
- With `?debug=1` the snapshot reports `online`, the table in `race`, `standings`, `rows`, `watching` and `notice`, and `?room=<CODE>` opens a room's lobby.

## v0.10.0

Dawn Stint now has sound in the race. The engine, the wind, the tyres, the barrier and the crash are heard while you drive, and an ambience follows the hour of the day. Every sound is generated in code with Web Audio, so the game has no new audio file.

### What you can do

- Hear the engine rise with your speed: its pitch goes from the idle at rest to twice as high at top speed, and the wind grows from silence as you go faster (#11; PR #62).
- Hear the road under you: the tyres squeal when you brake with control above 8 m/s, rumble on the shoulder and crunch in the snow.
- Hear the barrier scrape while the car rubs against it, a crash when you hit a vehicle, and a cue when the day's target is met and when a new day begins.
- Hear the hour: birds at sunrise, the countryside by day, the evening at dusk and crickets at night, each giving way to the next over the 6 s before its phase, following the time of day the sky shows.
- Keep control of it: the volume and the mute of Options apply to every sound, including these. When the race ends the race's sounds fade within 1 s, and the result and title screens play none.
- Expect the usual browser rules: nothing plays until your first key press or touch, and when you switch to another tab the sound is suspended until your next press on coming back.
- Keep the same rules: the sounds only follow the race and change no rule, and the same seed and keys still give the same race.

### Not there yet

Pausing or leaving a race (#46), sounds for the menu buttons (they are asked for but have no files), a sound for overtakes, and online play (#12, #13).

### Under the hood

- The race sounds are built in one slice (#11; PR #62) and the feature spec is PR #61. `src/audio/race-mix.ts` is pure: every level and the engine's pitch come from the race state of the last tick, and the events (crash, barrier, target, day turn, end) from two consecutive states, read through a per-tick hook so `step(n)` counts every event.
- `src/audio/synth.ts` renders the 13 sounds once into sample arrays, and `src/audio/race-audio.ts` keeps one gain per sound and writes changed gains once per frame. The core is unchanged and `CREDITS.md` is unchanged. A file set later on one of the 13 sound keys would play instead of the generated sound.
- With `?debug=1` the snapshot reports `audio.race` (levels, pitch, tyres' kind, ambience in force, event counts, cues played, sources) and `audio.output.rms` measured at the output (#11).

## v0.9.0

Dawn Stint now gets harder day by day, and a long race earns a trophy. From day 2 the traffic grows denser and the curves shorter and sharper, up to day 5, and finishing 5 days shows a trophy.

### What you can do

- Meet denser traffic as the days pass: each day brings 10% of day 1's traffic more, up to 40% more on day 5 (about 54 vehicles per km instead of 38), through a second stream of vehicles in the middle lane. Day 1 is exactly the game of v0.8.0 (#10; PR #59).
- Drive harder roads: from day 2 the straights and the curves get shorter (down to 0.6 of day 1's lengths on day 5) and the sharpest curve goes from 250 m to 200 m. The difficulty stops growing at day 5, and it lies along the road at the pace of a car at top speed, so it grows where you drive and not only when the clock turns.
- Win a trophy: when a race ends with 5 or more days completed, the result screen shows an amber cup and "Trophy! 5 days completed" ("Troféu! 5 dias completos" in Portuguese), and the title screen's best line shows the cup while your saved best has 5 days or more.
- Expect day 5 to be hard: its target is 120 overtakes and about 150 vehicles are met on it. A crude test bot that never brakes passes only 58 to 87 there with many crashes and never reaches 120, so the trophy needs real driving.
- Keep the same rules: the target still grows by 15 a day up to 150, and the same seed and keys still give the same race.

### Not there yet

Pausing or leaving a race (#46), sounds in the race and of each hour (#11; the menu button sounds still have no files), and online play (#12, #13).

### Under the hood

- Harder days and the trophy are built in one slice (#10; PR #59) and the feature spec is PR #58. The day's numbers are one table in `src/core/difficulty.ts`; a road segment takes the day of its start place and a vehicle slot the day the pace point reaches it, so day 1 is bit-identical to v0.8.0 (tested against fingerprints in `tests/core/fixtures/day-one-main.json`).
- The trophy is derived from the saved best, so the save format does not change.
- With `?debug=1` the snapshot reports `race.difficulty`, `race.roadDay`, `race.curvesAhead`, `result.trophy` and `titleBest.trophy`, and `?day=<n>` starts a race at day n (#10).

## v0.8.0

Dawn Stint now has a varied landscape and cars that look alive. The roadside has trees, rocks, signs, poles, fences and far-off houses, the cars roll on their wheels, and the snow keeps tracks.

### What you can do

- See a landscape that changes as you drive: stands of trees, rocks, fences, electricity poles, blank signs near the road and low houses far off to the sides. It is drawn from the race's seed, so the same road shows the same landscape on every try, and it never covers the road ahead, the traffic or the upper sky (#9; PR #56).
- Find the landscape lit like the rest of the world: it takes the sun's and the moon's light, long shadows at sunrise and dusk and none at night, the white of the snow and the fog.
- Watch the cars roll: the wheels of every car turn at its speed, and stop when it stops.
- Feel the car lean a little out of lane changes and curves, and see every car lean the same way.
- Leave dust behind when the car runs on the shoulder, and tyre tracks in the snow once it has reached the car.
- Keep the same road, traffic, overtakes and handling: none of this changes a rule, and the same seed and keys give the same race. The game now uses one colour palette for the ground, the road, the barriers, the mountains and the menus, so some colours moved a little.
- Use Reduce effects for slower devices: it now also drops the dust, the tyre tracks and the landscape's shadows.

### Not there yet

Pausing or leaving a race (#46), sounds in the race and of each hour (#11; the menu button sounds still have no files), harder days and the trophy (#10), and online play (#12, #13).

### Under the hood

- The scenery is built in one slice (#9; PR #56) and the feature spec is PR #55. The placement is a pure function of the seed in `src/core/scenery.ts` that no rule reads; the wheels, the lean and the dust come from a presentation-only stepper (`lively.ts`) that the loop runs beside the race, never inside it.
- New CC0 packs by Kenney, credited in `CREDITS.md`: Nature Kit 2.1, City Kit Roads 2.2 and City Kit Suburban 2.0 (12 models, 17 files with their licenses). The City Kit colour maps are baked into vertex colours at load, so no new texture is drawn.
- The landscape is drawn as one `InstancedMesh` per model through one shared material, and nothing is created during a race.
- With `?debug=1` the snapshot reports `palette`, `landscape`, `lively.car`, each drawn vehicle's wheels and lean, `dust`, `trail` and the new `effects` fields (#9).

## v0.7.0

Dawn Stint now has weather. Every day of the race brings a stretch of snow in the daylight and a stretch of fog at night, and the snow changes how the car steers.

### What you can do

- See the snow coming: some time in the daylight, a white front comes over the horizon and down the road towards the car, and flakes begin to fall. When it reaches you the road, its shoulders, the ground, the trees and the rocks are white and the distant mountains whiten too. About 3 s before the stretch ends a clear front comes the same way and the day's colours return (#8; PR #53).
- Steer on the snow: while the snow lasts the car turns at half the usual rate, and when you let go of the steering it slides and straightens to the road's direction slowly (16° per second) instead of at once. A slide that has begun finishes even if the snow ends first. Speed, braking, crashes, the traffic and the day's target are the same as on a dry road. The keyboard and the touch joystick feel the same snow.
- Read the road on the white: the lane lines and the road's edges stay brighter than the grey asphalt, and the barrier keeps its own grey (a light grey on the white). The snow's white can read slightly grey-lavender in early-morning light.
- Drive into the fog: at night the view closes in over 3 s until the road is clear only to 15 m and hidden at 25 m, and it opens again over 3 s at the end. The sky, the stars, the moon, the sun and the mountains melt into a dim blue grey, and the fog wins over your headlight beam.
- Expect each day to have its own weather: every day has one snow stretch somewhere between 18 s and 90 s of the day and one fog stretch between 117 s and 180 s, each 15 to 25 whole seconds long. The stretches come from the seed and the day's number only, so the same seed gives the same weather at the same time on every try, and a new road has its own. The road and the traffic are the same as before.
- Use Reduce effects: it halves the flakes (200 instead of 400). It changes nothing in the weather itself, the white, the fog or the handling.
- The title screen's car drives in clear weather.

### Not there yet

Pausing or leaving a race (#46), varied scenery and finished models (#9), sounds in the race and of each hour (#11; the menu button sounds still have no files), harder days and the trophy (#10), the car's trail in the snow, and online play (#12, #13).

### Under the hood

- The weather is built in one slice (#8; PR #53) and the feature spec is PR #52. The stretches are rules in the core (`weather.ts`, with their own hash, so the road and traffic draws are unchanged) and `RaceState.weather` carries the plan; the car gains `slideTo` for the slide. The look is presentation only (`weather-look.ts`, `snowfall.ts`, `bend.ts`, `backdrop.ts`).
- Snow and fog are compiled into every bent material from the first frame and the flakes are one `Points` created at load, so nothing is created or recompiled during a race. The scene still holds three lights.
- With `?debug=1` the snapshot reports `race.weather`, `snow`, `fog`, each drawn vehicle's `fogHidden`, `effects.flakes` and `renderer.programs` (#8).

## v0.6.0

Dawn Stint now has a night. After the sunset the road goes dark, your car lights it with headlights, the other vehicles show their tail lights, and Options gets a Reduce effects switch for slower devices.

### What you can do

- Drive through the night: from dusk the light fades until the stars are out, and before dawn it comes back. By night the road, the ground and the scenery are dark except what your headlight beam lights, and the sky, the stars, the moon and the mountains stay on the horizon (#7; PR #50).
- Light the road with your headlights: the beam lights the road ahead of the car up to about 30 m, turns with the car and lights the vehicles it reaches. It leaves the road dark from the nose to about 5 m ahead and at its sides.
- Read the traffic by its lights: vehicles outside the beam show only their tail lights, and a vehicle shows in full when the beam reaches it. The traffic and the rules are the same as by day.
- Brake with lights: the back of your car lights up red while you brake, and goes off when you release the brake or while a crash takes the control away.
- Keep your car in view: your car never goes darker than a dim light, even at the darkest hour.
- Reduce effects: a new button in Options drops the shadows, half of the stars and the glow around the lamps. It changes nothing in the race: the same road, traffic, lights and beam. It is kept on your device. Options shows two columns in landscape when its rows do not fit one.
- By day, cars now show small lamp boxes (grey at the front, dark red at the back), and some rock and tree facets shade a little differently than before.

### Not there yet

Weather (snow and fog), sounds in the race (and files for the menu button sounds), a trophy for completing days and online play.

### Under the hood

- The night is built in one slice (#7; PR #50) and the feature spec is PR #49. It is presentation only: nothing in `src/core` reads it, and the same seed and commands give the same race at any time of day and with Reduce effects on or off.
- The scene holds three lights from the first frame: the sun or moon, the sky and the beam. `bend.ts` now bends the position only, so lights read the flat world.
- The saved settings gain one field, `reduceEffects`, under the same key; missing or invalid data reads as off.
- With `?debug=1` the snapshot reports the night, the effects, the drawn vehicles' lamps and the light counts, and the sky light as drawn (#7).

## v0.5.0

Dawn Stint can now be played from start to end, with the keyboard or by touch. Every day has a target of overtakes, the race ends when you miss it, and a result screen lets you race again.

### What you can do

- Race against the day's target: day 1 asks for 60 overtakes before the next sunrise, and each following day asks for 15 more, up to 150 (#5; PR #47). The scoreboard shows the day, how many overtakes are left, your speed, the distance and how much of the day has passed.
- Keep the target: each vehicle you pass takes one from the overtakes left, and each vehicle that passes you puts one back, never above the target. Once they reach 0 the scoreboard says "Target met" and being passed no longer undoes it.
- Go on to the next day: when the sun rises with the target met, the next day begins at once with a higher target, and the car keeps its speed and place.
- Lose at dawn: when the sun rises and the target is not met, the race ends there.
- See your result: the result screen shows the days completed, the distance and the total overtakes, next to your best result, and marks a new best when you beat it (more days, or the same days and more distance). The best is kept on your device and shown on the title screen.
- Race again at once, on another road, or go back to the menu, with the buttons, the keyboard (Esc for the menu) or touch.
- Learn the controls on your first race: two short tips tell you how to steer and brake (with the keys or with the touch controls) and what the day's target is, and they go away after your first race.
- Read everything in English or Portuguese, in portrait and in landscape.

### Not there yet

Headlights and tail lights on the vehicles at night, weather (snow and fog), sounds in the race (and files for the menu button sounds), a trophy for completing days and online play.

### Under the hood

- The day's target, the turn of the day and the end of the race are built in one slice (#5; PR #47) and the feature spec is PR #45. They are plain, unit-tested rules in the core (`days.ts`, `race.ts`); the traffic, the overtake count and the fixed-tick loop are unchanged.
- The best result is saved under its own key, `dawn-stint.best`; the settings are untouched and bad or missing data reads as no best.
- Races after the first of a page get a new seed, so each new race is another road.
- With `?debug=1` the snapshot reports the day, the status, the result, the scoreboard, the tips and the best, and `?target=<n>` sets day 1's target for automated checks (#5).

## v0.4.0

You can now drive Dawn Stint by touch, on a phone or a tablet, held upright or on its side. There is still no goal for the day, but the whole game now plays with a keyboard or with your thumbs.

### What you can do

- Steer with a joystick: put a thumb down on the right half of the screen and a joystick appears under it. Slide left or right to steer, as far as you slide is how hard you steer, and lift the thumb to go straight. The joystick only steers (#6; PR #43).
- Brake with a button: a big brake button sits in the bottom-left corner, under the other thumb, so you can steer and brake at the same time. Both controls stay inside the safe area of a phone with a notch and never cover the road ahead of the horizon.
- Play in portrait and in landscape: every screen, the menus and the race, fits both ways in English and Portuguese. Turning the phone drops a held joystick and lays the controls out again.
- Swap the sides: Options has a new button that puts the brake on the right and the joystick on the left, for left-handed play. The choice is kept on your device.
- Keep playing with the keyboard on a computer: the touch controls only appear after your first finger touch, so nothing changes with a keyboard and a mouse. On a touch screen with a keyboard attached, both work, the brake from either and the steering from the joystick while it is held.
- Read the scoreboard while you drive: on a landscape phone it moves to the bottom-right corner so the brake button never covers it.

### Not there yet

A goal for the day, headlights and tail lights on the vehicles at night, weather, sounds in the race (and files for the menu button sounds) and online play.

### Under the hood

- Touch controls are built in one slice (#6; PR #43) and the feature spec is PR #42. A pure finger reducer and layout turn touches into the same command the keyboard gives, merged once per tick; `src/core` is untouched.
- The saved settings gain one field, `brakeSide`, under the same key; older or invalid saves read as left.
- With `?debug=1` the snapshot reports the joystick, the brake button, the touch mode, the safe area and the orientation, for automated checks (#6).

## v0.3.0

The road now has traffic. Cars, vans and trucks drive the same way as you, running into one makes you crash, and a scoreboard counts your overtakes. There is no goal yet, and **touch controls for driving are not there yet**, so on a phone you can use the menus but not drive the car.

### What you can do

- Share the road with cars, vans and trucks in all three lanes, ahead of you and behind you, all going the same way as you. Each one stays in its lane and follows the curves, the left lane is the fastest and trucks only use the right lane, which is the slowest (#4; PR #40).
- Overtake them: a scoreboard on the race screen, labelled "Overtakes" in English and "Ultrapassagens" in Portuguese, goes up by one each time you pass a vehicle. If a vehicle passes you it goes down by one, never below 0, and passing it again counts again.
- Crash into a vehicle: your speed drops to 30% of the top speed and you cannot steer or brake for half a second, then control comes back and the race goes on. For a second after a crash another touch costs nothing. Your car shakes a little while it has no control.
- Never drive through a vehicle or push one: the car is kept out of it. If you come from behind you are held just behind it, if you swerve into its side you are bumped back to the side you came from, and if a faster vehicle reaches you from behind you are carried along just ahead of it until you steer out or pull away.
- See the traffic in the light of the day: the vehicles are lit by the sun and the moon and each one has a soft shadow on the road.

### Not there yet

Touch controls for driving are not there yet, so on a phone the menus work but the car cannot be driven. Also not there yet: a goal for the day, headlights and tail lights on the vehicles at night, weather, sounds in the race (and files for the menu button sounds) and online play.

### Under the hood

- Traffic, crashes and the count of overtakes are built in one slice (#4; PR #40) and the feature spec is PR #38. The traffic is a function of the seed and the tick only, so every player of a seed sees the same vehicles, and it never reacts to the player; the contact, the crash and the count are plain, unit-tested rules in the core.
- With `?debug=1` the snapshot reports the traffic near the car, the count, the crash state, the scoreboard and the drawn vehicles, for automated checks (#4).
- Constitution 1.0.2: a version may be published before the touch slice with the owner's approval (PR #39).

## v0.2.0

Dawn Stint now opens on a start screen, you can drive your car along a winding road with the keyboard, and the sky changes through a whole day of sunrise, daylight, dusk and night. There is no goal yet, and **touch controls for driving are not there yet**, so on a phone you can use the menus but not drive.

### What you can do

- Open the game on a first screen with its name and a Start button. Nothing plays until you press it (#22; PRs #31, #32, #33).
- Land on a living title screen: the title theme plays and a car drives by itself along the winding road behind the menu.
- Use the buttons of the menu, Play, Options and the language, with a keyboard, a mouse or touch. They come in one after the other, react to the highlight and the press, and fade instead of moving when your system asks for reduced motion.
- Press Play: the menu leaves, the camera glides to the race's view while the music fades out, and the drive begins.
- Switch between English and Portuguese, change the volume and mute the sound in Options. A first visit follows the browser's language, and your choices are kept on your device.
- Steer the car left and right with the arrow keys or A and D, and brake with the down arrow or S (#2; PRs #23, #26, #28).
- Follow a road that winds from side to side instead of running straight, the same every time you play the same seed.
- Drive onto the shoulder, where the car slows down, and run into the barrier at the road's edge, where it slows even more and cannot go through.
- Watch a whole day go by in 3 minutes, on the title screen and in the race: the sun rises, climbs and sets, the sky turns from sunrise colours to blue and then to orange and purple, the stars and the moon come out at night, and the sky brightens into the next sunrise (#3; PRs #35, #36, #37).
- See the light follow the sun and the moon: the colours and the brightness of the scene change through the day, and the shadows are long when the sun is low and short when it is high.

### What changed since the first version

- The sunrise sun now stands left of the middle of the screen, and moves to the right as it climbs.
- Only the car casts a shadow; the road and the barriers receive it.
- At the start of the day the shadows fade in over the first seconds as the sun rises, and they fade out again before sunset and at night.

### Not there yet

Touch controls for driving, sounds for the menu buttons (they are asked for but the game has no sound files for them yet), traffic, scores, weather, sounds in the race and online play.

### Under the hood

- The rules for the road, the car, the race and the fixed game tick are plain, unit-tested data in the deterministic core (#2; PR #23). The drawing reads them and never decides a rule (PR #26), and a keyboard adapter turns keys into one command per tick (PR #28).
- The start screen is built in three slices: the core rules and the pure menu logic (PR #31), the first screen, the title screen, the animated buttons and Play's handover (PR #32), and the title theme, the menu sounds and the saved settings (PR #33). The feature spec is PR #30.
- The living horizon is built in three slices: the day clock in the core, the pure sky and the light geometry (PR #35), the sky, the stars, the moon, the sun, the mountains, the debug jump and the title screen's day (PR #36), and the light and the shadows of the scene through the day (PR #37). The feature spec is PR #34.
- `?race=1` opens straight on the race, with no menu and no sound, for automated checks (#22). `?tod=<f>` with `?debug=1` starts a drive at a share of the day, and `__dawn.setTimeOfDay(share)` jumps there (#3).
- The feature spec for driving on the winding road (PR #21).
- Constitution 1.0.1: touch may wait for the roadmap's touch slice (PR #24).
- Assets: the Barlow Condensed typeface under the OFL (PR #25) and the title theme (PR #27), both used by the start screen (see `CREDITS.md`).

## v0.1.0

The first release of Dawn Stint: a first look at the game's world. **It is not playable yet.** Nothing moves and there are no controls; this version is for judging the camera and the horizon on a computer and on a phone.

### What you see

- A still scene at sunrise, seen from the game's high, tilted camera (#1; PRs #17, #18, #19).
- Your car, a red one, standing on the middle lane of a three-lane road with lane markings, shoulders and low barriers. The road is straight and crosses the screen on a slight diagonal.
- Trees and rocks beside the road, placed differently from one visit to the next.
- The ground curving away like a small planet, so the road goes down behind the horizon. Above it are the sunrise sky, a low sun and a line of mountains. The tops of some trees, rocks and barriers can show above the horizon line.
- The same picture fitted to desktop, phone portrait and phone landscape, also after resizing the window or turning the phone, with no reload.
- No title or text over the scene. On a browser without 3D graphics (WebGL 2) a short message says so, in Portuguese for a Portuguese browser and in English otherwise.

### Not there yet

Driving, curves, traffic, the passing day, scores, a title screen, a language selector, touch controls, night, weather, sound and online play. The car casts a long, dark shadow because the sunrise sun is low.

### Not verified

- No real phone was used: smoothness, the graphics chip, the browser bar showing and hiding and physically turning the device are untested.
- No real GPU and no frame-rate measurement: the browser tests ran headless, and Web QA used software WebGL.
- Web QA played the game in Chromium only. While preparing this release, the scene also loaded with no console errors in Playwright's headless WebKit on Windows, which is not Safari on a Mac or an iPhone. Firefox, Edge and real Safari were not tried.
- Screen shapes wider than a phone in landscape or narrower than a phone in portrait are outside what the scene was specified for. Losing the 3D context mid-session and the car model failing to load are not handled.
- Moving the window to a screen with a different pixel density, without changing its size, can leave the picture blurry until the next resize.

### Under the hood

- The road, the car's place and the scenery are plain, unit-tested data in a deterministic core, kept apart from the drawing; `?debug=1` adds a read-only view of the scene for automated checks, and `?seed=<n>` fixes the scenery (#18, #19).
- Nine vehicle models from Kenney's Car Kit 3.1 (CC0), one of which is on screen (#15; see `CREDITS.md`).
- A Cloudflare preview per pull request and a production deploy when a GitHub release is published (#14). Both need repository secrets that were not set when this release was prepared, so no preview was ever played.
- Spec Kit upgraded to 1.5.1 (#16).
- Project setup: Vite, Three.js, TypeScript, tests, CI and the factory's review and Web QA gates.
