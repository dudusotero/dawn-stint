# Dawn Stint: game design

**Status**: approved by the owner on 2026-12-16.

**Purpose**: the product design of the whole game. Each feature gets its own Spec Kit spec under `specs/`, cut from this document. A feature spec adds detail and never contradicts a decision recorded here (constitution IV); when play shows that a decision should change, the owner decides and this document changes in the PR that carries the new decision.

**Origin**: the owner asked for an endurance racer in the spirit of the early-1980s console classic that defined the genre, rebuilt as an original game: 3D, seen from above with a tilted camera, a road that winds at random in gentle curves, a living horizon where the sun sets and rises, playable in the browser on desktop and phones, with online play where whoever lasts longest wins.

## 1. Vision

An endurance race with no finish line. The player drives along a road that never repeats, overtakes the traffic and has to meet an overtake target on each race day to carry on to the next day. The race ends on the day the target is not met. The result is how many days the player lasted and, as the tie-breaker, how many kilometers.

The heart of the game is the living horizon. Every race starts with the sun rising. The road runs toward a horizon that is always visible at the top of the screen, and the day happens there without cuts: the sun crosses the sky, goes down and sets behind the horizon's outline (the mountains in the countryside, the hills and the sea on the coast, the flat-topped mountains (mesas) in the desert, the skyline in the city), the sky goes from blue to orange and to purple, the stars come out, and the first light of the next dawn decides whether the race goes on. The light of the whole scene follows: long shadows in the late afternoon, only the headlights at night, snow whitening the landscape by day, fog swallowing the horizon at night.

The game is 3D, seen from high above, with the camera tilted a little and slightly rotated, so that the road crosses the screen on a gentle diagonal. The ground curves away into the distance, as on a small planet: that is what brings the horizon to the top of the screen even with a high camera, and makes the traffic and the landscape come up from behind it. The models are well-finished low-poly, with the Kenney kits as the base.

It is a browser game, free, with no ads, purchases or accounts, in English and Portuguese.

## 2. What comes from the reference and what is ours

The 1983 game is the inspiration for the genre, and it will not be copied. This project is an original game.

| From the reference, the idea stays (genre mechanics) | Ours, made from scratch |
|---|---|
| An endurance race counted in days | Name, logo and identity |
| An overtake target per day to keep racing | 3D look, models, colors and screen (HUD) |
| A horizon where the day passes: sunset, night, dawn | The way of showing that horizon: sky, sun, mountains and light in 3D, over a curved ground |
| Weather that changes visibility and control | A road with random curves, which the reference does not have |
| A crash does not end the race, it only costs speed (except during a police pursuit, or hitting a speed trap's officer) | Sounds |
| Pure driving: no items, fuel or damage; the nitro (owner's decision, issue #144) is the only boost | Numbers (targets, day length, speeds) and the rules of each phase |
| | Online elimination mode with ghosts |

One rule on crashes is ours and not the reference's: a crash during a police pursuit ends the race as Busted (FR-004), and so does hitting the officer who stands at a speed trap (spec 031).

Nothing from the original game enters the project: not the name, nor images, sounds, screen colors or the layout of the scoreboard.

## 3. User stories

### User Story 1 - Drive, dodge and overtake (priority P1)

The player opens the game at dawn: behind the menus the light rises from the sunrise to an early-morning look in 12 seconds and stays there however long the menus stay open, while the car keeps driving (issue #214, `specs/053-dawn-menu-cloudy-snow/spec.md`). The player starts a race and the car is already rolling along the 3-lane road under a 3-second count, then accelerates by itself. The player moves the car sideways to follow the curves and pass between the slower vehicles. Each vehicle left behind counts as one overtake.

**Why this priority**: it is the game itself.

**Independent test**: play for two minutes on a computer, with the keys only, and see the counter change with each vehicle overtaken.

**Acceptance scenarios**:

1. **Given** the start of a race, **When** it begins, **Then** the car is already rolling at 150 km/h under the count "3", "2", "1", "Go!" with the day's goal ("Day 1: overtake 40") in large letters, and at "Go!" it accelerates by itself to top speed in about a second (owner's decision of 2026-12-30, issue #210, `specs/049-first-race-teaches/spec.md`).
2. **Given** the car moving, **When** the player holds left or right, **Then** the car moves to that side of the screen smoothly and in proportion to the input.
3. **Given** a traffic vehicle ahead, **When** the player passes it without hitting it, **Then** the counter of overtakes left goes down by 1.
4. **Given** the player touching a traffic vehicle, **When** the crash happens, **Then** the car loses a large part of its speed, is out of control for an instant, and the race goes on; the one exception is a crash during a police pursuit, which ends the race as Busted (FR-004); hitting the officer standing on the shoulder at a speed trap also ends it as Busted.
5. **Given** the car slow after a crash, **When** a traffic vehicle overtakes it, **Then** the counter of overtakes left goes up by 1.
6. **Given** the car at speed, **When** the player holds the brake, **Then** the car slows down for as long as the brake is held, can steer at the same time, and accelerates again on release.
7. **Given** the traffic, **When** the player watches it, **Then** there are cars, vans and trucks, all going the same way as the player; trucks are longer and slower and keep the right lane, and cars and vans may change to the next lane after signalling.

### User Story 2 - The winding road (priority P1)

The road bends one way and the other in gentle curves of random size and sharpness, and is never the same from one race to the next. A player who does not follow the curve goes onto the shoulder, loses speed and ends up scraping the barrier.

**Why this priority**: it is what sets the game apart from the reference and changes the way it is played.

**Independent test**: drive for a minute without traffic and see the road curve several times; let go of the controls in a curve and see the car go onto the shoulder, lose speed and stop at the barrier.

**Acceptance scenarios**:

1. **Given** a race in progress, **When** 30 seconds have passed, **Then** the player has already met at least three curves, to both sides.
2. **Given** a curve ahead, **When** it comes onto the screen, **Then** the player sees it with time to react (at least 1 second at top speed, in daylight).
3. **Given** the car in a curve, **When** the player does not steer, **Then** the car leaves the road onto the shoulder.
4. **Given** the car on the shoulder, **When** it stays off the road, **Then** its speed drops little by little to a low speed, and rises again when it returns to the road.
5. **Given** the car on the shoulder, **When** it reaches the barrier, **Then** it does not go through it: it scrapes along it and loses more speed, and no tree, rock or sign of the scenery causes a crash.
6. **Given** two races with different seeds, **When** their roads are compared, **Then** the sequence of curves is different; with the same seed, it is identical.
7. **Given** the traffic, **When** the road curves, **Then** the vehicles follow the curve inside their lanes.

### User Story 3 - The living horizon: the day that passes (priority P1)

At the top of the screen there is always a horizon: sky, sun or moon, and in the distance the outline of the place the road runs through: a line of mountains in the countryside, low hills, islands and a lighthouse over the sea on the coast, flat-topped mountains (mesas) in the desert, and the skyline of the city's towers in the city. The race starts with the sun rising. While the player drives, the day passes there, without cuts: the sun rises, crosses the sky, goes down, touches the horizon and disappears; the sky changes color little by little; the stars come out; and the sky brightens again until the sun rises once more. The light on the road, the vehicles and the landscape follows each moment.

**Why this priority**: it is the most memorable part of the genre for the owner and the game's visual identity.

**Independent test**: let a race run for a whole day and follow the horizon: the position of the sun, the colors of the sky and the light of the scene at each moment.

**Acceptance scenarios**:

1. **Given** a race at any moment, **When** the player looks at the screen, **Then** the horizon appears at the top, with the sky and the distant terrain, on a computer and on a phone, in portrait and landscape.
2. **Given** the beginning of a race, **When** the car starts, **Then** the sun is rising on the horizon.
3. **Given** a race day, **When** it passes from beginning to end, **Then** the player sees, in this order and without cuts, the sunrise, full daylight, dusk with the sun going down until it disappears below the horizon, night with stars and the first light of the next dawn.
4. **Given** dusk and dawn, **When** the sun is near the horizon, **Then** the sky changes color little by little and the shadows on the road are long and point the right way.
5. **Given** any time of day, **When** the light changes, **Then** the road, the vehicles and the landscape change color together with the sky.
6. **Given** the day progress bar, **When** the player compares it with the sky, **Then** the two agree: the race day turns over when the sun rises.
7. **Given** the distant landscape, **When** the car moves forward, **Then** vehicles, trees and terrain come up from behind the curved horizon, without appearing out of nowhere.
8. **Given** the Reduce effects option, **When** it is on, **Then** the horizon and the light cycle continue, with less detail: no cast shadows and fewer stars, the same three layers of cloud before the snow with no sideways drift (issue #214, `specs/053-dawn-menu-cloudy-snow/spec.md`), and the ground, the shoulders and the barrier in their plain colours, without the speed bands (issue #242, `specs/055-speed-bands/spec.md`).

### User Story 4 - The day's target and the end of the race (priority P1)

Each race day lasts about 3 minutes and has an overtake target. The screen shows how many overtakes are left, the current day and the distance. A player who meets the target before the sun rises again goes on to the next day, with a higher target; every overtake beyond the target counts for the next day, which starts with that many fewer overtakes left (at least 1; owner's decision of 2026-12-30, issue #167, `specs/041-overtake-carryover/spec.md`). A player who does not sees the end-of-race screen with the result and can race again.

**Why this priority**: it gives the race a goal, tension and an end. With User Stories 1, 2 and 3, it forms the first playable version.

**Independent test**: play a whole day meeting the target and see day 2 begin; play another without overtaking and see the race end at sunrise.

**Acceptance scenarios**:

1. **Given** the start of a day, **When** the race goes on, **Then** the screen shows the day number, the overtakes left, the total distance, the speed and how much of the day has passed.
2. **Given** the target met before the end of the day, **When** that happens, **Then** the screen says so clearly ("Target met" over "+N for tomorrow"), and the player keeps driving until the sun rises; each further overtake adds 1 for tomorrow and each vehicle that overtakes the player takes 1 back, never below 0.
3. **Given** the end of a day with the target met, **When** the sun rises, **Then** the next day begins with the new target minus the overtakes carried over (at least 1 left), the number running down from the target as the discount beside it ("60 − 22") drains into it, without interrupting the race.
4. **Given** the end of a day without the target met, **When** the sun rises, **Then** the race ends and the result appears: completed days, distance and total overtakes.
5. **Given** the result screen, **When** the result is the best ever made on that device (more days; on a tie, more distance), **Then** it is saved and shown as the record.
6. **Given** the result screen, **When** the player chooses to race again, **Then** a new race starts within a few seconds, with another road.
7. **Given** a device with no saved best yet, **When** a race starts, **Then** tips show one at a time and each waits for its action (steer; brake when a slower vehicle closes in; the nitro once 5 vehicles are overtaken; online, the quick messages), with the keys or the touch controls drawn as the player has them and a short check when done; a tip keeps at least 8 px from both sides of the screen and stays where it is while that place is clear, moving once to a lasting place when the sun, the moon or a notice reaches it (issue #249); they never stop the car or need dismissing, and they stop once the device has a saved best (owner's decision of 2026-12-30, issue #210, `specs/049-first-race-teaches/spec.md`).

### User Story 5 - Playing on a phone: joystick and brake button (priority P2)

On a phone, the player puts the right thumb on the right half of the screen and a joystick appears there; dragging sideways moves the car. The brake is a button of its own, in the bottom left corner, under the left thumb, so that the player can brake and steer at the same time. An option swaps the sides. The game works with the phone in portrait or landscape.

**Why this priority**: the phone is one of the two targets of the request; it comes right after the game exists on the computer.

**Independent test**: play a whole day on a phone, by touch only, in both orientations, braking in a curve.

**Acceptance scenarios**:

1. **Given** the game on a touch screen, **When** the player touches the right half of the play area, **Then** the joystick appears under the finger.
2. **Given** the joystick on screen, **When** the player drags a little or a lot to one side, **Then** the car steers a little or a lot to that side; dragging up or down does nothing.
3. **Given** the brake button, **When** the player holds it while dragging the joystick, **Then** the car brakes and steers at the same time.
4. **Given** the fingers lifted, **When** nothing touches the screen, **Then** the car goes straight on, accelerating, without steering.
5. **Given** the option to swap the sides turned on, **When** the player plays, **Then** the joystick is on the left half and the brake in the bottom right corner, and the choice is saved on the device.
6. **Given** the phone in portrait or landscape, **When** the screen rotates, **Then** the road, the car, the horizon, the scoreboard and the controls stay visible and usable, and the race is not lost.

### User Story 6 - Night, snow and fog (priority P2)

Besides the light, each condition changes the challenge. At night the player sees only what the headlights light up and the tail lights of the vehicles ahead. On every race day, from the first, there is a stretch of snow during daylight, when the landscape turns white and the car slides, and a stretch of fog during the night, when the horizon disappears and the view gets short. The exact moment and the length of each stretch are random.

**Why this priority**: it is what makes the weather matter in the game and not only in the landscape.

**Independent test**: play a whole day and go through the snow, the night and the fog; check in each one the viewing distance and the car's response.

**Acceptance scenarios**:

1. **Given** night, **When** there are vehicles ahead, **Then** outside the headlight beam only their tail lights are visible.
2. **Given** night, **When** a curve approaches, **Then** the road edges appear inside the headlight beam with time to react, less than by day.
3. **Given** any race day, **When** it passes in full, **Then** the player crosses a stretch of snow, full while there is daylight, and a stretch of fog, full while it is night.
4. **Given** a stretch of snow, **When** it approaches, **Then** the player sees it coming: a few flakes fall, then more, and the horizon's outline, the road and the landscape whiten little by little, farther places a little ahead of nearer ones, with no line across the road; it melts away just as gradually. With Reduce effects on no flake falls; everything else whitens the same way (issue #214, `specs/053-dawn-menu-cloudy-snow/spec.md`).
5. **Given** a stretch of snow, **When** the player steers, **Then** the car responds more slowly and, after the input is released, turns back to the road's direction more slowly than on a dry road, sliding further, the more the whiter the road, never changing in one step.
6. **Given** a stretch of fog, **When** it comes, **Then** a haze thickens little by little and the horizon fades with it until the viewing distance is a fixed, short value, and everything comes back just as gradually.
7. **Given** the same seed, **When** the race is repeated, **Then** the stretches of snow and fog fall at the same moments.

### User Story 7 - English and Portuguese (priority P2)

The game speaks English and Portuguese. On the first visit it opens in the browser's language: Portuguese for those who use the browser in Portuguese, English for everyone else. A selector on the start screen and in the options changes the language at once, and the choice is saved.

**Why this priority**: the owner wants both languages from the first version; every text of the game is written in both from the start.

**Independent test**: open the game with the browser in Portuguese and in English; change the language with the selector and check each screen.

**Acceptance scenarios**:

1. **Given** the first visit with the browser in Portuguese, **When** the game opens, **Then** all texts are in Portuguese; with the browser in any other language, in English.
2. **Given** the language selector, **When** the player changes the language, **Then** all texts change at once, without reloading and without interrupting a paused race.
3. **Given** a chosen language, **When** the player comes back another day, **Then** the game opens in that language.
4. **Given** any screen of the game, **When** it is seen in both languages, **Then** no text is cut off, overlapping or untranslated.

### User Story 8 - Harder every day (priority P3)

Each day the target grows, the traffic gets denser and the curves get tighter and more frequent, up to a cap.

**Why this priority**: it guarantees that every race ends and that the record has value.

**Independent test**: compare day 1 and day 5 of a race with the same seed: target, number of vehicles per stretch and curves.

**Acceptance scenarios**:

1. **Given** day 1, **When** a new player plays, **Then** they can meet the target within a few attempts.
2. **Given** the following days, **When** the day turns over, **Then** the target, the traffic density and the sharpness of the curves rise according to a table, up to a cap.
3. **Given** any day, **When** there is traffic, **Then** no vehicle changes lane on day 1, and from day 2 cars and vans do, after signalling, more each day up to day 5.
4. **Given** a player setting a record of days, **When** they complete 5 days, **Then** the game recognizes the feat with an achievement, "Dawn trophy", announced at that sunrise and kept on the device with the others.

### User Story 9 - Sounds (priority P3)

During the race there is no music. The player hears the engine, which revs up, changes gear and settles with the speed, the wind, the tires on asphalt, on the shoulder and on snow, the crash, the scrape on the barrier, and the ambience of each hour: birds at dawn, crickets at night. The target met and the turn of the day each have a sound cue. There is a volume control and a mute. Music is left for the start screen and the result screen, in a later stage.

**Independent test**: play a day with sound and check each event and each ambience; play muted and see that nothing plays.

**Acceptance scenarios**:

1. **Given** the sound on, **When** the car accelerates or brakes, **Then** the engine sound follows the speed.
2. **Given** a crash, going onto the shoulder, the scrape on the barrier, the target met or the turn of the day, **When** the event happens, **Then** its own sound plays.
3. **Given** the day passing, **When** dawn or night comes, **Then** the ambient sound changes little by little to the one of that hour.
4. **Given** mute on, **When** any event happens, **Then** nothing plays, and the choice still holds when the game is opened again.

### User Story 10 - Online: whoever went furthest wins, with ghosts (priority P4, with its own spec when its turn comes)

A player types a nickname, creates a room and gives the code or the link to friends, or opens the room so that it appears in the list of open rooms; from the result of a race alone or the standings of an online one, Invite a friend creates a room and shares its link in one press (`specs/051-invite-rematch/spec.md`), and a friend who opens the link sees a one-button join view with their saved nickname or a funny one already filled in. With two or more players in the room, the host starts and everyone starts together, every car already rolling under the race's own 3-second count (`specs/049-first-race-teaches/spec.md`). Each player races on their own copy of the road, and the copies are identical: the same road, the same traffic, the same weather, the same day clock; the one difference is the police car that chases a player, which leaves that player's traffic while every other player keeps it in its lane. Nobody hits anybody. Each player sees the others as ghosts, translucent cars with a soft glow, each with its nickname and color, at the position where they are on their own road. A player who does not meet the day's target is out and starts watching. Only distance driven counts: whoever went furthest wins, by the day reached and then the distance; the last one still racing wins only by passing the best of the others, and a player who gives no command for 30 seconds is taken out with the place they had reached.

**Why this priority**: it depends on the single-player game being solid; it is the last stage of the delivery.

**Acceptance scenarios**:

1. **Given** a player without a nickname, **When** they go online, **Then** they type a nickname of up to 12 characters (letters, digits and space), which is saved on the device; there is no account. A room's link opens a join view with the saved nickname, or a funny one drawn from a short list in the player's language, and one Join button; a link whose room has closed makes the room again under the same code (spec 051).
2. **Given** a nickname with an offensive word from a small list in Portuguese and English, **When** the others see it, **Then** "Driver N" appears in English and "Piloto N" in Portuguese, with the player's number in the room.
3. **Given** a new room, **When** it is created, **Then** it is private; the host has an "Open" switch that puts it on the list.
4. **Given** the list of open rooms, **When** a player sees it, **Then** it shows only rooms that have not started yet, with the code and the number of players, without nicknames.
5. **Given** a room with 2 to 8 players, **When** the host starts, **Then** everyone starts together at once, every car rolling at 150 km/h under the race's own count "3", "2", "1", "Go!", with no separate countdown before it (spec 049); nobody joins after the start, and whoever arrives late waits for the next race in the room.
6. **Given** the host leaving before the start, **When** they leave, **Then** the player who has been in the room longest becomes the host.
7. **Given** an online race, **When** another player is near, **Then** that player's ghost appears on the road, translucent, with the nickname, and passes through the player's car and the traffic without a crash; it stays visible at night and in fog.
8. **Given** a ghost off screen, **When** it is ahead or behind, **Then** a marker on the edge of the screen shows the nickname and the distance (for example, "Ana +120 m").
9. **Given** an online race, **When** the player looks at the scoreboard, **Then** they see every player in the standings' order (the day reached, then the distance driven, then the lower number; whoever is out among those still racing, whoever left last), so the first row is who would win now, and how many overtakes each one still racing has left in the day.
10. **Given** an online race, **When** a player presses Esc or P or taps the Menu button, **Then** a small menu opens over their race, which goes on for everyone with no pause: it changes the sound and the language and has Leave race, which asks once and takes the player out of the room (issue #104).
11. **Given** a player whose connection drops or who leaves the tab, **When** that happens, **Then** their car carries on without input; only the distance driven counts (it stops counting 10 s after the last command), they can come back within 30 seconds of their last command, and after 30 seconds without a command, hidden, dropped or simply not driving, they are taken out with the day and distance they had reached; in the last 10 of them their page asks "Still there?".
12. **Given** a player who does not meet the day's target, **When** the sun rises (or when the police bust them during a pursuit or they hit a speed trap's officer, on that tick), **Then** they are eliminated, their ghost disappears for the others, and after a short arrest scene when busted they start watching, choosing which player to follow; while watching, Esc, P and the Menu button open the same menu instead of leaving the room at once.
13. **Given** only one player still racing, **When** the others have been eliminated, **Then** that player keeps racing and wins once they pass the best day and distance of the others (their page reads how much is missing), or the race ends when they go out and the furthest of all wins; everyone then sees the standings.
14. **Given** the end of an online race, **When** the standings are made, **Then** players are ordered by the day reached, then the distance driven, whatever ended their race (a busted player can win), and players who left by Leave race come below everyone.
15. **Given** the end of an online race with 2 or more players connected, **When** everyone sees the standings, **Then** every player gets "Rematch": the host's press starts another race in the same room at once; anyone else's starts a 15-second count shown on every page, in the lobby too, with a mark per ready player, and the race starts when every connected player is ready or the count reaches 0, every connected player racing (`specs/051-invite-rematch/spec.md`).
16. **Given** a player in the lobby, watching or racing online, **When** they pick one of the eight quick messages (keys 1 to 8 on a keyboard, a small button on phones), **Then** the others see it next to that player's nickname on the scoreboard and on the ghost's marker, each in their own language; at most one message per second is sent, only the message number travels, and there is no free-text chat.

### Edge cases

- The player stands still or goes very slowly for a long time: the traffic overtakes them, the counter goes up and the day ends without the target. There is no other penalty.
- The counter of overtakes left never goes above the day's target: being overtaken with the counter full does not raise it beyond the target.
- Once the day's target has been met, being overtaken does not undo it.
- A crash during the instant without control does not cause a second penalty right after the first: there is a short protection interval. Scraping the barrier continuously takes speed away little by little, without the instant without control.
- The traffic never closes all 3 lanes at the same time: there is always a possible way through, also in curves, in snow and in fog. A truck counts as a single vehicle, despite its length.
- Snow and fog never happen at the same time: the full snow is in daylight and the full fog at night; the snow may begin to build up at the end of the sunrise or finish melting at the start of the dusk, and the fog may begin to gather at the end of the dusk, always with clear weather between the two.
- The tab or the app goes to the background: a single-player race pauses and comes back paused. Online the race does not stop, the car carries on without input and the player has 30 seconds from their last command to come back.
- The screen rotates or the window changes size in the middle of the race: the race goes on, with the screen rearranged and the horizon still visible.
- The browser's storage is blocked: the game works, it just does not keep the record, language, nickname and preferences after it is closed.
- Weak device: the Reduce effects option simplifies shadows, particles, sky and fog, without changing the rules or removing the horizon.
- The player releases all controls: the car goes straight in the direction of the road at that point; it is not pulled back to the center and does not follow the curve by itself.
- Online, all players drop or leave: the room ends when the last one leaves; a player who drops goes out after 30 seconds with the place they had reached, and only Leave race puts a player below everyone.
- Online, a dishonest device can report a false result: there is no protection against that, by the owner's decision, as long as there is no ranking or prize.

## 4. Functional requirements

### Driving and car

- **FR-001**: The car MUST accelerate by itself to top speed; the player does not need to hold anything to accelerate.
- **FR-002**: The player MUST be able to move the car left and right with a strength proportional to the input (on a keyboard, a key answers at once and its strength grows over the first few ticks it is held); on release the car turns back smoothly to the road's direction (spec 048).
- **FR-003**: The player MUST be able to brake and steer at the same time; when the brake is released, the car accelerates again.
- **FR-004**: Hitting a vehicle MUST reduce the speed to a fixed fraction and take control away for a short instant; the race does NOT end because of crashes, and there is no damage. The only exception is the police pursuit (spec 026): running into a police car starts a 15 s pursuit, and a crash with any vehicle during it ends the race at once as Busted, counted as a race that ended at that moment. Hitting the officer who stands on the right shoulder at each speed trap (spec 031) also ends the race at once as Busted, with or without a pursuit, outside the protection after a crash; the officer leaps clear and is never shown hurt. Throughout the player's own pursuit a notice beside the scoreboard (on a phone held upright with no room there, in the sky above the horizon) says "Police! Don't crash: {s}" / "Polícia! Não bata: {s}", the whole seconds left counting down from 15, in a box that never changes width; at the pursuit's end "You got away!" / "Escapou!" takes its place, and a bust removes it at once (spec 050).
- **FR-005**: On the shoulder, the speed MUST drop little by little to a low floor and recover on returning to the road.
- **FR-006**: Beyond the shoulder there MUST be a barrier on both sides that the car does not go through; scraping it takes speed away.
- **FR-007**: The game MUST NOT have items, fuel or anything to collect other than the nitro: canisters on the road, one nitro for a speed trap's stretch passed wholly at 120 km/h or less (`specs/036-radar-stretch/spec.md`, issue #153), and one nitro for every five close passes, overtakes that leave 0.5 m or less between the two sides without a touch, counted by five marks beside the tanks (`specs/039-close-passes/spec.md`, issue #166; close passes at most 4 s apart form a chain whose word reads "Close! ×2", "Close! ×3" and grows a little up to the fifth, and a chain of 3 or more that ends by time shows "{n} in a row" once for 1 s, while a crash ends it with nothing; the chain gives no extra nitro, `specs/052-close-pass-chain/spec.md`, issue #213), at most 2 kept, each giving one 3 s boost to 280 km/h (`specs/033-nitro/spec.md`, issue #144); no other boost.
- **FR-008**: The player MUST be able to choose one of three cars on the title screen, all free from the start, by seeing each one and hearing its engine. The choice changes only the look and the engine's sound, never the speed, the handling or the size in a crash, and the car screen says so in one line under the car's name (issue #214, `specs/053-dawn-menu-cloudy-snow/spec.md`); a future choice of color changes only the look.

### Road

- **FR-010**: The road MUST be generated without end, in straight stretches and gentle curves to both sides, with length and sharpness drawn at random within limits.
- **FR-011**: The road MUST always run toward the horizon: a curve shifts the road sideways, and the road never turns back or crosses itself.
- **FR-012**: The same seed MUST generate exactly the same road, the same traffic and the same weather, on any device.
- **FR-013**: The road MUST have 3 marked lanes and visible edges at every time of day, within the viewing distance of that moment.
- **FR-014**: The maximum sharpness of the curves MUST let a car at top speed complete them without braking, in daylight and on a dry road.
- **FR-015**: No scenery object (trees, rocks, signs, buildings) causes a crash; all of them stand beyond the barrier.

### Traffic

- **FR-020**: The traffic MUST travel in the same direction as the player, slower than the player's top speed, at varied speeds, following the curves; there are NO oncoming vehicles.
- **FR-021**: Passing a vehicle MUST reduce the overtakes left by 1; being overtaken MUST increase them by 1, without going above the day's target and without undoing a target already met. Once the target is met, each further pass MUST add 1 to the day's surplus and each vehicle overtaking the player MUST take 1 from it, never below 0 (`specs/041-overtake-carryover/spec.md`).
- **FR-022**: The traffic MUST NEVER block all 3 lanes at the same time.
- **FR-023**: The traffic MUST have several vehicle models (cars, vans and trucks); trucks are longer and slower. Motorcycles are left out.
- **FR-024**: Cars and vans MAY change to the next lane after 1.5 s of turn signal, from day 2 on, more each day up to day 5, and return to their own lane after signalling again; trucks keep their lane.
- **FR-025**: The traffic MUST NOT react to the players: its movement depends only on the seed and on time, also after a crash.

### Day, target and result

- **FR-030**: Each day MUST have a fixed length and an overtake target, set by a table (starting values in section 8).
- **FR-031**: During the race the screen MUST show: day, overtakes left (or target met with the surplus for tomorrow), total distance, speed and the day's progress.
- **FR-032**: At the end of a day with the target met, the next day MUST begin without interruption, with its own target and `max(1, target − surplus)` overtakes left (`specs/041-overtake-carryover/spec.md`); without the target met, the race MUST end. The result (days, distance, total overtakes) does not show the surplus.
- **FR-033**: The result of a race MUST be the number of completed days and, as the tie-breaker, the distance; there is no separate score. The result screen also shows the total overtakes, the device's record and the options to race again and to go back to the start. In a race of the day (`specs/043-race-of-the-day/spec.md`) the record's row shows the day's best instead ("Best of the day" / "Recorde do dia", with "New best of the day!" / "Novo recorde do dia!" when the try beat it) and the screen adds Share beside the option to go back; the device's record is still compared and saved and shows on the title screen. Under the heading the result says in one line why the race ended ("You crashed with the police behind you" / "Você bateu com a polícia atrás", "You ran into the officer at the speed trap" / "Você atropelou o policial do radar", or "{n} overtakes were missing on day {d}" / "Faltaram {n} ultrapassagens no dia {d}"), and under it one tip, the first that applies to that race in the order: a pursuit bust (how to get away), an officer hit (keep off the shoulder at a speed trap), 6 or more crashes on the last day, a nitro kept at the end, no close pass. "New best!" / "Novo recorde!" shows only when the device had a best before the race and the race beat it, the race of the day included (spec 050).
- **FR-034**: The game MUST save on the device the best result, the language, the nickname, the chosen car, the preferences for sound, effects, full screen and the side of the controls, the achievements earned, and the best try of the race of the day with its ghost until the next day's race (`specs/043-race-of-the-day/spec.md`), and nothing else.
- **FR-035**: The player MUST be able to pause and resume a single-player race, and to give it up from the pause.
- **FR-036**: The game MUST NOT have a tutorial: no tutorial stage, no text to dismiss, nothing that stops the car. Until the device has a saved best, a race (alone or online) shows tips that wait for the player, one at a time, each until its action is done and then a short check: steer, brake when a slower vehicle closes in, the nitro after 5 overtakes, and online the quick messages; a tip done is not shown again in that visit, and the tips are never saved (owner's decision of 2026-12-30, issue #210, `specs/049-first-race-teaches/spec.md`; the first version had two short tips for a few seconds).
- **FR-037**: The difficulty MUST grow each day only through the target, the traffic density and the curves, up to a cap; completing 5 days gives the achievement "Dawn trophy", one of the thirty-one kept on the device (`specs/021-achievements/spec.md`, `specs/027-more-achievements/spec.md`, `specs/033-nitro/spec.md`, `specs/036-radar-stretch/spec.md`, `specs/039-close-passes/spec.md`, `specs/041-overtake-carryover/spec.md`, `specs/042-four-places/spec.md`: "Grand tour" for crossing the four places in one race and "City lights" for entering a city at night; `specs/043-race-of-the-day/spec.md`: "Own rival" for beating one's own ghost in the race of the day and "Third time lucky" for improving the day's best 3 times on the same day; `specs/051-invite-rematch/spec.md`: "Best of three" for racing 3 times in the same room; `specs/052-close-pass-chain/spec.md`: "Thread the needle" for 6 close passes in a row).

### Horizon, day cycle and weather

- **FR-040**: The horizon MUST always be visible at the top of the screen during the race, with sky, sun or moon and distant terrain, except when fog hides it.
- **FR-041**: Every race MUST start at sunrise; each race day goes from one sunrise to the next, passing continuously through full daylight, dusk and night; the sun MUST move across the sky, and set and rise on the horizon.
- **FR-042**: The color of the sky, the light and the shadows of the whole scene MUST follow the position of the sun, with gradual transitions.
- **FR-043**: At night, the view of the road MUST be limited to the headlight beam, and vehicles outside it MUST show only by their tail lights; the night sky MUST have stars.
- **FR-044**: Every race day, from the first, MUST have a stretch of snow, full during daylight, and a stretch of fog, full during the night, with the moment and the length drawn from the seed within limits. Before the snow the sky closes under a front of clouds that rises from behind the horizon (never in a day's first 8 seconds, wholly closed before the ground at the car whitens), the sun pales and the shadows soften; once the ground is clear the clouds go on up and away, so the clear sky or the sunset shows first at the horizon, open again before the fog (issue #214, `specs/053-dawn-menu-cloudy-snow/spec.md`).
- **FR-045**: Snow MUST whiten the road and the landscape, make the car's response slower and slippery, and be visible ahead before it reaches the car. It MUST build up and melt gradually, with no edge on the road, and the car's response MUST follow the snow on the road, never changing in one step.
- **FR-046**: Fog MUST hide the horizon and reduce the viewing distance to a fixed value, thickening and lifting gradually.
- **FR-047**: Weather and light affect only the view and the control of the car; the rules for the target, crashes and the shoulder do not change. What the player sees of the sky and the light is presentation only: the rules depend on the time of day and on the weather stretch, never on what was drawn.

### Screen, camera and controls

- **FR-050**: The game MUST be 3D, seen from above with the camera tilted and slightly rotated: the road takes up most of the screen on a gentle diagonal, the player's car is in the bottom half and the horizon in a band at the top (starting values in section 8).
- **FR-051**: The camera MUST follow the car and keep a fixed orientation (it does not turn with the curves), always facing the horizon; moving the control to one side MUST move the car to that same side of the screen, despite the diagonal.
- **FR-052**: The ground MUST curve away from the player, so that the horizon appears on screen with a high camera; the curvature is visual only and MUST NOT change any rule, distance or collision.
- **FR-053**: The stretch of road visible ahead of the car MUST be enough for the reaction times of criterion SC-004; the game's speed is tuned to that stretch, and not the other way round.
- **FR-054**: The game MUST work in a computer browser with a keyboard (arrow keys or A and D to steer, down arrow or S to brake, Space for the nitro) and in a phone browser with touch, in portrait and landscape, without installing anything. The game MAY also be put on a phone's home screen, which installs nothing beyond the browser's own shortcut (owner's decision, issue #168).
- **FR-055**: On touch, the joystick MUST appear where the finger touches the right half of the screen and only steer the car; the brake MUST be a fixed button in the bottom left corner, with the nitro's button directly above it; an option swaps the sides.
- **FR-056**: The whole screen MUST be readable on a 390 × 844 phone and on a 1280 × 720 monitor, in both languages.
- **FR-057**: There MUST be a Reduce effects option, which changes no rule and no result. With it on, the ground, the shoulders and the barrier's rails keep their plain colours, without the speed bands (spec 055).

### Languages

- **FR-060**: Every text of the game MUST exist in English and in Portuguese, from the first version.
- **FR-061**: On the first visit the game MUST open in Portuguese if the browser's language is Portuguese, and in English in every other case.
- **FR-062**: There MUST be a language selector on the start screen and in the options, with immediate effect and the choice saved on the device.

### Visual finish and sound

- **FR-070**: The models MUST be low-poly with a careful finish: well-judged proportions and silhouettes, a single color palette for the whole game (one base, plus a small table of at most 12 colors for each place), light and shadows consistent with the sun.
- **FR-071**: The player's car and the traffic MUST have lively details: wheels that spin, a slight lean in curves, brake lights, headlights and tail lights at night, dust on the shoulder and a trail in the snow. The ground, both shoulders and the barrier's rails MUST show soft light and dark bands across the road, fixed to the ground, so they come toward the car exactly as fast as it drives and the speed shows: 16 m bands at 12 % on the ground (like a mown field, sand ripples or paving), 3 m slabs at 12 % on the shoulders and 4 m segments at 22 % on the rails, the posts plain; they fade to the plain colour far ahead, never flash (a step under 0.1 of relative luminance on the ground and the shoulders), keep a quarter of their strength on snow and take the light, the headlights, the shadows and the fog like the rest of the surface; the asphalt, the lines, the beach, the sea and the pavement stay plain (issue #242, `specs/055-speed-bands/spec.md`).
- **FR-072**: The landscape on both sides of the road MUST be varied (trees, rocks, signs, poles, fences, buildings in the distance), drawn from the seed, without getting in the way of reading the road. The road runs through four places, countryside, coast, desert and city, in an order drawn from the seed; each place dresses the ground, the landscape and the horizon in its own way, and the change from one to the next is gradual. The countryside keeps its trees, rocks, signs, poles, fences and houses; the coast has palm trees, umbrellas, a kiosk, beach houses, rope fences and dune bushes, the beach and the sea on the right with moving foam, and hills with a lighthouse and islands on the horizon; the desert has saguaros, barrel cacti, dry bushes, wind pumps, red rocks and rock towers, wire fences, adobe houses and the countryside's poles, on ochre ground under mesas; the city has three rows of whole blocks (shops with striped awnings, flats with balconies and a water tank, a white office, now and then a small square with trees) in four wall colours, an opaque pavement growing out of the barrier with street lamps, bus stops, planted trees, benches and hedges at their own sizes, and a skyline of towers and antennas. At night the windows of the houses and the blocks and the skyline's windows light up, the street lamps cast faint pools on the pavement and the lighthouse glows dimly, swelling for its flash every 4 s (`specs/042-four-places/spec.md`). The places are scenery only: no rule depends on them.
- **FR-073**: Name, models, colors, screen and sounds MUST be original to the project or under a free license that allows the use (section 10); nothing from the 1983 game or from another game may be used or imitated.
- **FR-074**: During the race there MUST NOT be music; there MUST be sounds for the engine, the wind, the tires, the crash, the barrier, the target-met and turn-of-day cues, a close pass's own rush of air with a small crystal bell that rises 0, 2, 4, 7 and 9 semitones along a chain (`specs/052-close-pass-chain/spec.md`), and ambient sound according to the hour, with volume and mute saved on the device.

### Online

- **FR-080**: The game rules MUST advance in fixed time steps and depend only on the seed and the player's inputs, never on the screen size, the frame rate or the clock.
- **FR-081**: The road, the traffic, the weather and the day clock MUST depend only on the seed and the race time, so that they are the same for all players of a room. As in the constitution's 1.3.1, a player's own race MAY take the police car that chases them out of their contacts and overtake count, while every other player keeps it.
- **FR-082**: A player's state (position on the road, speed, overtakes left, distance) MUST fit in a small message, sent to the others several times a second and drawn as a ghost.
- **FR-083**: Rooms MUST have 2 to 8 players, start private (code or link) and be openable by the host; the list of open rooms shows only those that have not started, with code and number of players. Invite a friend on a race's result and on the standings creates a room (or uses the one on screen) and shares its link inside the same press; a room's link opens a one-button join view, and a link whose room no longer exists makes it again under its code (spec 051).
- **FR-084**: The nickname MUST have up to 12 characters (letters, digits and space), with no account; nicknames with words from a list of offensive words are replaced for the others by "Driver N" in English and "Piloto N" in Portuguese; the color is given by the order of joining. Two players with the same nickname in a room are told apart by a number the relay adds to the later one ("Ana", "Ana 2"), kept within 12 characters; a player joining by a link with no saved nickname gets a funny one from a short list in their language, which they can draw again (spec 051).
- **FR-085**: The start MUST be the race's own 3-second rolling count, with everyone together: every race starts with the car rolling at 150 km/h, capped there for the count "3", "2", "1", "Go!" while the day's goal ("Day 1: overtake 40") shows and shrinks into the scoreboard, a nitro press doing nothing during it; online there is no separate countdown before it (`specs/049-first-race-teaches/spec.md`); nobody joins after the start. If the host leaves before it, the player who has been in the room longest takes over.
- **FR-086**: Ghosts MUST NOT collide with anything and MUST stay visible at night and in fog; off screen, a marker on the edge shows nickname and distance.
- **FR-087**: Online there is NO pause; the car of a player who drops or leaves the tab carries on without input, and only distance driven counts: 30 seconds without a command (also hidden or dropped) take the player out with the day and distance they had reached, warned in the last 10. A menu over the race that goes on (Esc, P or the Menu button) changes the sound and the language and has Leave race; leaving releases the seat at once and puts the player below everyone who raced.
- **FR-088**: A player who does not meet the day's target, or is busted by the police (FR-004), is eliminated and starts watching, choosing whom to follow; players are ordered by the day reached and then the distance driven, whatever ended their race, and the first wins (a busted player can win); the last one racing wins on passing the best of the others; on the standings anyone can ask for another race in the same room: the host's Rematch starts it at once, and anyone else's starts a 15-second count that every page sees ("Caio wants a rematch: 15", with a mark per ready player), the race starting when every connected player is ready or the count ends, and the standings say who joined the room since the race (`specs/051-invite-rematch/spec.md`).
- **FR-089**: Each device computes its own race and reports the result; there is NO protection against cheating as long as there is no ranking or prize.
- **FR-090**: There MUST be eight quick messages, preset texts that a player can send in the lobby, while watching and during the race (keys 1 to 8 on a keyboard, a small button on phones); they MUST be shown next to the sender's nickname on the scoreboard and on the ghost's marker, to each player in that player's own language, at most one per second; only the message number travels. There is NO free-text chat.

## 5. Key entities

- **Race**: seed, current step, current day, time of day, nearby traffic, status (racing, paused, finished).
- **Player**: car (position along and across the road, speed, control state), overtakes left in the day, total overtakes, distance, status (racing or eliminated).
- **Road**: endless sequence of stretches (straight or curve, length, sharpness, side), 3 lanes, shoulder and barrier, generated from the seed.
- **Traffic vehicle**: type (car, van or truck), length, lane, position, speed.
- **Day**: number, length, target, time of day (from which the position of the sun and the light come), the stretch of snow and the stretch of fog.
- **Result**: completed days, distance, overtakes; the best one is saved on the device.
- **Preferences**: language, volume and mute, Reduce effects, side of the controls, nickname.
- **Room (online)**: code, private or open, host, players with nickname and color, shared seed, shared clock, standings.
- **Place**: countryside, coast, desert or city; a function of the seed and the distance along the road (the place now, and during a change the old and the new place with the share of the new one), the same for every player of a room.
- **Ghost (online)**: the last state received from another player, drawn on the viewer's road.
- **Race of the day**: the race whose seed comes from the device's calendar date, the same for everyone on that date; its day's best is saved with its ghost, the try's places along the road by tick, and raced again as a ghost labelled "Best" / "Melhor" from the second try of that date (`specs/043-race-of-the-day/spec.md`).

## 6. Success criteria

- **SC-001**: A person who has never seen the game starts racing within 10 seconds of opening the page and understands the day's target in the first minute, without a tutorial.
- **SC-002**: At least 8 in 10 new players meet the day 1 target within three attempts.
- **SC-003**: An average player's race lasts between 5 and 15 minutes; no race is endless.
- **SC-004**: In a curve in daylight, the player sees the curve at least 1 second before reaching it at top speed; at night and in fog, at least half a second.
- **SC-005**: The game stays smooth (60 frames per second on a computer, at least 30 on a mid-range phone) with the traffic at its maximum.
- **SC-006**: The same seed and the same inputs produce the same result on two different devices, step by step.
- **SC-007**: On a phone, the player brakes and steers at the same time without moving the thumbs from their places.
- **SC-008**: Someone who knows the 1983 game recognizes the genre, but no screen, sound or name can be confused with it.
- **SC-009**: In a screenshot of any moment, the time of day can be told from the horizon alone; and someone who watches a whole day sees the sun rise, set and rise again without any cut or jump in color.
- **SC-010**: The owner, on seeing the game's sunset for the first time, recognizes in it the feeling of the old game's horizon.
- **SC-011**: The page opens and is playable within a few seconds on a phone with ordinary mobile internet.
- **SC-012**: Two friends, each on their own phone, join the same room through a link and start together in less than a minute.

## 7. Assumptions

- The horizon is ahead of the car, and the sun sets and rises on that same horizon, so that the player sees both moments. It is a license the game takes, not astronomy.
- The camera is high, with perspective, and the horizon comes from the curvature of the ground. This shows less road ahead than a low camera would; on a phone in portrait the tall screen makes up for it, and the game's speed is tuned to what is visible.
- Rain may come later, as another weather condition.
- App stores, oncoming traffic as a separate mode, a choice of color, a ranking and gamepad support are ideas for later; none of them is in this document.

## 8. Starting values (to be tuned by playing)

| Item | Starting value |
|---|---|
| Length of a day | 3 minutes |
| Phases of a day | sunrise 10%, full daylight 40%, dusk 15%, night 35% |
| Day 1 target | 40 overtakes |
| Target of the following days | 60, 80, 100, 120, 135 and 150 on days 2 to 7, then 150 (owner's decision of 2026-12-30, issue #210, spec 049; was 60 on day 1 and +15 per day up to 150) |
| Start | the car rolling at 150 km/h, capped there for a 3 s count ("3", "2", "1", "Go!") with the day's goal on screen; nitro presses do nothing during it (spec 049) |
| Overtakes beyond the target | carried over to the next day, which starts with target − surplus left (at least 1), no cap on the surplus |
| Lanes | 3 |
| Player's top speed | 200 km/h on the speedometer, 280 with a nitro |
| Traffic speed | cars and vans 50% to 75% of the player's top speed; trucks 40% to 55% |
| Crash | speed drops to 30% and 0.5 s without control |
| Steering | a key starts at 6 of 15 steps and adds 3 a tick (full on the 4th tick); the car turns at 45° per second at full steering and top speed, never less than 60% of that while it moves, up to 8° to the road; on release it turns back to the road's direction at 45° per second (in snow at most 16° per second ÷ the cover) (owner's decision, issue #209, spec 048) |
| Shoulder | speed drops down to 50% over 3 s (owner's decision, issue #209; was 35%); the barrier keeps its floor of 20% |
| Snow | one stretch of 15 to 25 s per day, during full daylight; it builds up over about 10 s around the stretch's start and melts over about 10 s around its end |
| Fog | one stretch of 15 to 25 s per day, during the night; it thickens over the about 8 s before the stretch and lifts over its last 8 s or so |
| Camera | Tilt 58° (90° would be straight down) and rotation 12° about the vertical axis, the same at every screen size, as in the camera sketch the owner approved. Distance 52 m from the camera to its aim point, a spot on the road 6 m ahead of the car, from square to wide landscape screens; in portrait it grows to about 71 m (52 m × (height / width)^0.4) so that the road's full width fits. Vertical field of view about 36° to 42° (35.8° at 390 × 844, 42.2° at square and wider), solved per aspect so that the horizon line sits at 17.5% of the screen height from the top. The ground bends with a radius of 50 m along the camera's heading, which puts the horizon 48 to 52 m ahead of the car. The sketch's "distance 52" and "curvature 11" had no units: the distance became metres unchanged, while the curvature had no unit to keep, so the build states the bend as a radius and chose 50 m because, with the sketch's tilt and rotation, it puts the horizon in the 15% to 20% band at every aspect between a portrait and a landscape phone while keeping the car, the road's full width and the sun on screen (first feature, `specs/001-base-scene`). |
| Horizon | 15% to 20% of the screen height |
| Places | a new place about every 1.8 km (± 250 m), the change gradual over 300 m; each of the four once in every four places, never the same twice in a row, the road always starting in the countryside; the horizon's outline follows the place 60 m ahead; the city's blocks 8 m deep, 9 to 10 m along, at most 6 m tall, in rows 4.7 to 12.7, 15.5 to 23.5 and 29.5 to 37.5 m beyond the barrier, one in five a square; the pavement 3.5 m wide at min(1, 1.6 × the city's share); the windows lit at 0.85 of the night, the lamp pools 5.2 m wide at 0.36 of it; the desert's saguaros 3 to 4.4 m tall, wind pumps 5.8 m, tall rocks up to 4 m |
| Trophy (the achievement "Dawn trophy") | 5 completed days |
| Police pursuit | 15 s after hitting a police car, the hit car giving chase; a crash during it ends the race as Busted and plays an arrest scene of 3 to 5 s, which ends with the police car stopped behind the player's car, before the result; during it the scoreboard's speed is the drawn car's, falling to 0 km/h as it stops (issue #249); in that scene no vehicle is drawn through the player's car or the police car (a vehicle ahead is pushed on, the car waits for its way to the shoulder or takes the other one, a vehicle coming from behind brakes and goes round) |
| Speed trap | one per road day from day 2, 120 km/h over a controlled stretch of the last 100 m before it (marked on the road): above 120 at any moment of it means +10 overtakes left at the trap, once (never above the day's target, never on a met day); a stretch wholly at 120 or less gives 1 nitro on every day (at most 2 kept); a speed limit sign 300 m before; from the sign to the trap a large round "120" warning with "RADAR" and the metres left in the sky above the horizon line (in place of the scoreboard's line), and a flat beam across the road from the officer's radar gun, both red with "!" while over and green with "✓" while within (issue #153, spec 037); an officer with a radar gun on the shoulder (hitting the officer ends the race as Busted); on a fine a flash, a camera sound and a photo of the player's car for 2 s with the speed and the overtakes added |
| Online room | 2 to 8 players; everyone starts together on the race's own 3 s count (spec 049) |
| Nickname | up to 12 characters |

## 9. Decisions (owner, 2026-12-16)

**Project**

- The name is Dawn Stint; an original game in the genre, with nothing copied from the 1983 game.
- A browser game opened by a link, on computers and phones; app stores maybe later.
- Free, with no ads, purchases or accounts.
- TypeScript with Three.js, without Godot; Kenney models and sounds as the base.
- English and Portuguese, with a selector; the first visit follows the browser's language.
- A new, public repository with a carefully made page, the MIT license in the name of Eduardo Sotero, and CREDITS, SECURITY and CONTRIBUTING.
- Published on Cloudflare Workers, at its own address, with a preview per PR and production only on a release approved by the owner.
- One feature at a time in the factory.
- The owner plays and gives feedback, and does not work in an editor.

**Race**

- The car accelerates by itself; the player steers, brakes and uses the nitros picked up on the road.
- 3 lanes, gentle random curves, a barrier beyond the shoulder; the scenery never causes a crash.
- Traffic in the same direction, with several vehicle models (cars, vans, trucks), cars and vans change lanes after a turn signal since the owner's decision of 2026-12-21 in issue #110 (the first version had no lane changes), no oncoming vehicles and no motorcycles.
- A crash only takes speed away, except during a police pursuit, when it ends the race as Busted (owner's decision of 2026-12-21, issue #111), and hitting a speed trap's officer, which ends it as Busted too (issue #136); being overtaken undoes one overtake.
- No items, fuel or damage; the nitro is the only boost (issue #144).
- Days of about 3 minutes, a race of 5 to 15 minutes, longer for a player who carries overtakes over from day to day (issue #167); the race ends on the day the target is not met.
- Result: completed days and, as the tie-breaker, distance.
- Three cars to choose from since the owner's decision in issue #85, each with its own engine and all driving the same; the first version had a single one. No tutorial; until the device has a saved best, tips that wait for the action, one at a time (issue #210; the first version had two short tips in the first race).

**Horizon and weather**

- The sun setting and rising and the weather are essential.
- A high camera, tilted and slightly rotated, with a fixed orientation; the numbers of the camera sketch in section 8 are the starting point.
- Every race starts at sunrise; the day goes from one sunrise to the next.
- Every day has snow during daylight and fog during the night, at random moments.

**Controls**

- Keyboard: steer, brake and the nitro (Space).
- Phone: joystick on the right half, brake button under the left thumb with the nitro's button above it, with an option to swap the sides.

**Online**

- Each player races on their own road, with each player's ghost, always visible; a ghost seen from the player's own car fades where it overlaps that car, so the player's car stays readable (`specs/043-race-of-the-day/spec.md` FR-004).
- Rooms of 2 to 8, private by code or link, or open on the list (code and number of players only).
- Nickname of up to 12 characters, with a list of offensive words; color by order of joining.
- Everyone starts together on the race's own 3-second rolling count (issue #210; the first version had a separate 3-second countdown); nobody joins after the start; the player who has been in the room longest takes over if the host leaves.
- No pause; a menu over the race that goes on, with Leave race (below everyone). Only distance driven counts; 30 seconds without a command, also hidden or dropped, take a player out with the place they had reached.
- An eliminated player watches; whoever went furthest wins, the last one racing by passing the best of the others; rematch in the same room.
- No protection against cheating as long as there is no ranking or prize.
- Quick messages, no free-text chat.

**Sound and delivery**

- No music in the race; engine, wind, tires and the ambience of each hour. Music later, on the start and result screens.
- Order: complete single-player on computer and phone; then finish and sound; online last.

**Start screen** (issue #22)

- The start screen comes right after driving, as slice 2b, so the other slices keep their numbers; it takes over the title screen and the language selector from slice 5 and the volume and the mute from slice 11.
- The page opens on a first screen with the game's name and one Start button; nothing happens and nothing plays until that press (a click, a tap or any key), which turns the sound on. It appears once per page load; whatever returns to the menu later opens the title screen.
- The title screen plays the title theme, which loops on the title and options screens and fades out when a race starts; behind the menu the car drives by itself on the winding road, seen from a camera of its own that shows more of the horizon than the race camera; the game's name is a logo of its own.
- The menu has a few big buttons in the game's low-poly look (faceted, flat-shaded shapes in the game's palette): Play, Options and the language selector; Play together joins them with the online slices.
- The buttons come in one after the other; the highlighted one lifts, tilts and brightens, and a wide one with little room above it lifts and tilts less, so it never touches what is above; a press pushes it down, plays a sound and then does its action; feedback animations last about 0.3 s or less and never make the player wait. Play makes the menu leave and moves the camera to the race's view without a cut, while the music fades out. With reduced motion the buttons and the camera fade instead of moving.
- Options holds the language selector, the volume and a mute, each saved on the device and applied at once. A hidden page pauses the music.
- Every screen works at 1280 × 720, 390 × 844 and 844 × 390 with a keyboard (arrows or Tab, Enter or Space, Esc to go back), a mouse and touch, with buttons never smaller than 48 CSS px on a touch screen. Every screen also fits a phone held sideways under the browser's bar, down to 280 px high (800 × 280, 740 × 280, 640 × 280, 667 × 331), in English and Portuguese.
- The car that drives behind the menu never changes a race: a race started from Play begins from its own seed and its own first tick.

**Quick messages**

- Eight preset messages, sent in the lobby, while watching and during the race (keys 1 to 8 on a keyboard, a small button on phones), shown next to the nickname on the scoreboard and on the ghost's marker, each player reading them in their own language, at most one per second; only the message number travels.

Name check on 2026-12-16: a web search found no game called Dawn Stint and no GitHub repository with that name. Trademarks were not checked.

## 10. Where the models and sounds come from

The finish the owner asked for depends on four things: a single palette, well-made light and shadows, a varied landscape and small movements. The Kenney kits are the base, and whatever gives the game its identity is replaced little by little with pieces of our own.

| Source | What it offers | License | Use |
|---|---|---|---|
| Kenney (kenney.nl) | Car Kit with 45 pieces, road, nature and city kits, in glTF; sounds | CC0: free use, commercial too, with no obligation to credit | The base of the look and the sounds, chosen by the owner |
| Kenney Starter Kit Racing (GitHub) | Vehicle models and sounds used in the Godot kit | Models and sounds under CC0; the kit's code (MIT) is not used | An extra source of models and sounds; a reference for how the car behaves |
| Quaternius | Low-poly packs of cars and nature | CC0 | A complement, if the style fits |
| Our own models | Made in Blender (free) by script, by the factory | Ours | The final destination: the player's car, the trophy and whatever gives the game its identity |

Every third-party piece comes in with its license checked on the source page on the day of download and recorded in CREDITS.md, even when the license does not require it.

## 11. Technologies

| Purpose | Technology | Note |
|---|---|---|
| Language | TypeScript | |
| 3D graphics | Three.js | A 3D library for the browser |
| Models | glTF/GLB files | The standard format for 3D models on the web |
| Model editing | Blender | Free; no account needed |
| Game rules | Our own core in TypeScript, deterministic | Seed, fixed steps, testable without a browser |
| Sound | The browser's Web Audio, with Kenney sounds and synthesized sounds | |
| Languages | Our own text table, English and Portuguese | No external translation service |
| Build and local server | Vite | |
| Tests | Vitest (rules) and Playwright (the game in the browser, by Web QA) | |
| Code quality | ESLint and Prettier | |
| Packages | pnpm and Node.js | |
| Online | WebSocket with a relay on Cloudflare Workers (Durable Object) | Only the ghosts' positions, each player's choice of car, the rooms and the quick messages travel |
| Hosting | Cloudflare Workers (static files), with a preview per PR | |
| Integration and publishing | GitHub Actions; publishing only on a release approved by the owner | |
| Security | CodeQL, Dependabot alerts, weekly audit | |
| Process | Spec Kit and an autonomous agent factory | |

## 12. Roadmap slices

Every text a slice puts on screen comes in English and in Portuguese from the start.

**First public version: complete single-player**

1. Project base: repository, constitution, a page that opens, a 3D scene with the camera, the curved ground, the horizon and a car standing still on the road.
2. Driving on the road with random curves, shoulder and barrier (User Stories 1 and 2, without traffic).

2b. Start screen: a first button that turns the sound on, a title screen with the car driving by itself behind an animated low-poly menu and the title theme, options with the language selector, the volume and the mute (User Story 7; the start-screen music and the volume and mute of User Story 9).

3. The living horizon: the sun, the sky and the light through the day, starting at sunrise (User Story 3).
4. Traffic with cars, vans and trucks, crashes and the overtake counter (User Story 1).
5. Day's target, end of the race, result, record, first-race tips (User Story 4).
6. Touch: joystick, brake button, option to swap the sides, portrait and landscape screen (User Story 5).
7. Night with headlights and tail lights (User Story 6, first part).
8. Snow and fog (User Story 6, second part).

Order: by the owner's decision of 2026-12-17, slice 6 is built right after slice 4 and before slice 5, so the game can be driven on a phone sooner; the slices keep their numbers.

**Finish and sound**

9. Varied landscape and finish of the models (FR-070 to FR-072).
10. Difficulty per day and trophy (User Story 8).
11. Sounds and the ambience of each hour (User Story 9, without the volume and the mute, which come with slice 2b).

**Online**

12. Private rooms, nicknames, start, ghosts, elimination, watching and rematch (User Story 10).
13. List of open rooms and quick messages (User Story 10).
