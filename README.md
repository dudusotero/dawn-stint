# Dawn Stint

[![CI](https://github.com/dudusotero/dawn-stint/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dudusotero/dawn-stint/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An original endurance racing game for the browser. You drive an endless winding road, overtake the traffic and must meet a quota of overtakes every race day to keep going, while the day passes on a living horizon: the sun rises, crosses the sky, sets behind the mountains, the stars come out, and the next sunrise decides whether your race goes on.

![Concept preview: a white car overtaking on a three-lane road that winds towards a curved horizon where the sun is setting, with pine trees on both sides](docs/images/concept-sunset.png)

> **Work in progress.** The game opens on a quiet first screen that waits for a key press or a tap; that press brings in the title screen, where the title theme starts and a car drives the winding road behind an animated menu. Car lets you choose one of three cars, each seen on the road and heard pulling away with its own engine: Early Riser, the orange one, Heavyweight, a pink pickup with a deep V8, and Violet Hour, a violet sports car with a six-cylinder; all three drive exactly the same. Play glides the camera down into the race; Options sets the language (English or Portuguese), the volume, the mute and the effects, and the game remembers them on the device. Play together opens a private room for 2 to 8 players, shared by a 4-letter code or a link, or open to everyone on a list of open rooms: pick a nickname, the host starts a 3-second countdown, and everyone races their own copy of the same road, traffic and weather, seeing the others as glowing ghosts, each the car its player chose, in their colours (or as markers with the distance when they are far ahead or behind); an online race never pauses, and a player who locks the phone or loses the connection keeps racing and can come back. A row per player shows everyone's place and overtakes left; whoever misses the day's target is out and watches the others, the last one racing wins, and the host can start a rematch. Players speak with eight quick messages, each shown in the reader's language. The race is playable on a computer and on a phone: the race starts at sunrise on its own and the car pulls away by itself on an endless three-lane road that winds in smooth curves drawn from the race's seed. You steer and brake with the keyboard or, on a phone, with a joystick under your right thumb and a brake button under your left; miss a curve and the car runs onto the shoulder, where it slows down, and scrapes the low wall, which it never passes and which slows it even more. The tilted camera follows the car, the ground curves away to the horizon at the top of the screen, over a line of mountains, with a landscape beyond the walls that changes all the way and comes back the same for the same race: stands of trees, rocks, fences, poles and blank signs near the road, and low houses far off to the sides, none of them ever covering the road ahead, the traffic or the upper sky. The wheels of every car roll at its speed, the cars lean a little out of their turns, the car throws up dust on the shoulder and every car leaves tyre tracks in the snow. A race day passes in three minutes: the sun rises on the left, crosses the sky and sets on the right, the sky and the mountains change colour, the moon and the stars come out at night, and the dawn glows before the next sunrise; the light of the road, the car and the scenery follows the sun and the moon, with long shadows at sunrise and dusk, short ones at noon and none at night. The title screen lives the same day behind its menu. Cars, vans and trucks share the road, all going your way, each in its own lane: the left lane is the fastest and the right one the slowest, where the long trucks drive, and there is always a way through. Each race day has a target of overtakes: 60 on the first day, 15 more on each day after it, up to 150. Every day is harder than the one before, up to the fifth: the further you drive, the more vehicles share the road and the more often and the sharper the road bends; at top speed you meet each day's road right at its sunrise. The scoreboard at the bottom of the screen shows the day, how many overtakes are left, the speed, the distance and how much of the day has passed; leave a vehicle behind and one fewer is left, a vehicle that passes you puts one back until the target is met. Meet it before the sun rises again and the next day begins at once with a bigger one; miss it and the race ends at that sunrise. The result screen shows the days completed, the distance and the overtakes; it saves the best result on the device, and lets you race again on another road or go back to the title screen, which shows your best, with a trophy beside it once your best has five days. Eleven achievements wait to be earned, from your first day completed to a race of ten days, a stretch of snow or fog crossed cleanly or an online race won: each is announced beside the road the moment you earn it, kept on the device, and listed with what it asks under Achievements on the title screen. Run into a vehicle and the car loses most of its speed and, for half a second, shakes and does not answer the keys; the vehicle drives on untouched and the race goes on. On your first race two short tips show how to steer and how many vehicles to overtake. As the sun sets the car's headlights come on and the night falls: the road is dark except for the headlight beam, about 30 m ahead of the car, and the vehicles beyond it show only by their red tail lights until the beam reaches them; before dawn the darkness lifts and the lights fade out. The car's brake lights show whenever the brake acts, by day and by night. The race has no music but its own sounds, all made by the game's code: the engine revs up, changes gear and settles with the speed, the wind grows as you go faster, the tyres squeal under a hard brake, rumble on the shoulder and crunch in the snow, the wall scrapes while you rub against it, and a crash, the target met and the turn of the day each have their own sound; under them lies the sound of the hour, birds at sunrise, the countryside by day, the evening at dusk and crickets at night, each giving way to the next over the few seconds before its hour, and the volume and the mute of Options apply to all of them. Every race day brings one stretch of snow in full daylight and one of fog at night, at moments drawn from the race's seed, the same for every race on that seed. The snow is seen coming: a few flakes fall, then more, and over ten seconds the mountains, the road, the ground and the trees whiten little by little, the far places a little before the near ones; the whiter the road, the slower the car turns and the longer it slides after you let go of the steering, until in full snow it takes twice as long to turn and slides for up to half a second, and it all melts away just as gradually. The fog thickens over eight seconds at night: the moon, the stars and the mountains melt into it, and you see the road clearly only about 15 m ahead and nothing beyond 25 m, even in the headlights, until it lifts as slowly as it came. Options has an effects button: reduced effects drop the shadows, half the stars, half the snowflakes, the glow around the lamps, the dust and the tyre tracks for slower phones, and change nothing else in the race. On a browser without 3D graphics (WebGL) the page says so, in English or Portuguese. The image above is a concept preview made with placeholder shapes to settle the camera and the horizon. An autonomous team of AI agents builds the game from the issues of this repository, one feature at a time; the roadmap below shows the order.

## The game

- **Endurance, counted in days.** A race day lasts about three minutes and has a quota of overtakes. Meet it before the sun rises again and the next day begins with a bigger one, on a busier and twistier road; miss it and the race ends. Your result is the number of days you lasted and, to break ties, the distance. Last five days for the Dawn trophy, one of eleven achievements.
- **Pure driving.** The car accelerates by itself; you steer and brake. A collision never ends the race, it only costs speed, and a vehicle that passes you takes one overtake back. No items, boosts, fuel or damage.
- **Three cars, one handling.** Choose how your car looks and how its engine sounds: a four-cylinder, a deep V8 or a sporty six-cylinder. All three are free from the start and equally fast, so the choice never decides a race.
- **A road that never repeats.** Three lanes that wind in gentle curves drawn at random. Miss a curve and you are on the shoulder, losing speed, scraping the low wall.
- **The living horizon.** Every race starts at sunrise. The view is from above with a tilted camera, and the ground curves away like a small planet, so the horizon stays at the top of the screen and traffic and scenery rise from behind it. The light of the whole scene follows the sun.
- **Sounds of the road and of the hour.** No music in the race: an engine that revs up and changes gear, the wind, the tyres, the wall and the cues of the race, over birds at sunrise and crickets at night.
- **Night, snow and fog.** At night you see only what your headlights reach and the tail lights ahead. Every day brings a stretch of snow in daylight, where the car slides, and a stretch of fog at night, where the horizon disappears.
- **Online.** Private rooms of two to eight players, shared by a link or a code. Everyone races the same road on their own, sees the others as ghosts, and whoever misses the day's quota is out and watches the rest. The last one racing wins. The host can open the room to everyone, and then it is on the list of open rooms until its race starts.
- **Free and private.** No accounts, ads, purchases or tracking. English and Portuguese.

The full design is in [docs/game-design.md](docs/game-design.md).

| Daylight | Night |
|---|---|
| ![Concept preview in daylight: the road winds towards a blue horizon under a high sun](docs/images/concept-day.png) | ![Concept preview at night: only the headlights' beam lights the road, under stars and a moon](docs/images/concept-night.png) |

## Controls

| | Steer | Brake |
|---|---|---|
| Keyboard | Left and right arrows, or A and D | Down arrow, or S |
| Touch | A joystick that appears under your thumb on the right half of the screen | A button under your left thumb |

Overtake the traffic: every vehicle you leave wholly behind takes one from the day's overtakes left, and every vehicle that gets wholly ahead of you puts one back, until the scoreboard says the target is met. Meet the target before the next sunrise and the race carries on into a new day with a bigger target; miss it and the race ends there. Each day after the first has more traffic and tighter, more frequent curves, up to day 5. Your result is the days you completed and, to break ties, the distance; complete five days for the Dawn trophy. The best result is kept on the device and shown on the title screen, with the trophy's mark once it has five days. The other achievements are earned the same way, while you race, and Achievements on the title screen lists all eleven, what each asks and which ones you have; they stay on the device, and a best result saved before they existed counts for the ones it deserves. Touching a vehicle is a crash: you drop to 30% of the top speed and lose control for half a second, then get a second of grace before another crash costs anything. You never drive through a vehicle: you stay behind the one you hit, a faster one shoves you ahead of it, and swerving into a vehicle's side bumps you back.

On a phone, open the game's link and tap to start: from that first tap the race shows the touch controls. Put your right thumb anywhere on the right half of the road and a joystick appears under it; slide it a little or a lot to the side to steer a little or a lot (up and down do nothing), and lift it to drive straight on. Hold the brake button in the bottom left corner with your left thumb, while the right one keeps steering. Options has a button that swaps the sides (the brake bottom right, the joystick on the left half), and the phone remembers it. Portrait and landscape both work, and you can turn the phone during a race. On a computer the touch controls never show until the screen is touched, and the keyboard always works.

In the menus, any key or a tap starts the game; the arrow keys or Tab move between the buttons and Enter or Space presses one, Escape goes back from Options and from Achievements, whose list the up and down arrows, the wheel or a finger scroll on a small screen, and the mouse and taps press buttons directly. Car on the title screen opens the choice of car: the left and right arrow keys, or the two arrow buttons beside the car's name, step through the three cars, each with its engine heard from rest to top speed over the turned-down music. The car you see is your choice, there is nothing to confirm, and the game remembers it on the device; Back or Escape returns to the title screen. In a room you keep the car you joined with: to change it, go back to the title screen and join again. When a race ends, Race again starts a new one on another road and Menu (or Escape) returns to the title screen.

Press Escape or P to pause a race; on a phone, tap the button with two bars beside the brake. The race also pauses by itself when you switch to another tab or app or lock the phone, and waits for you. Escape, P or Resume goes on from the same moment, and only what you press from then on steers and brakes. From the pause you can open Options, or give the race up: the game asks once, and the race counts for your best result as if it had ended there. A pause lasts as long as the page stays open: closing or reloading it loses the race. An online race does not pause.

## Playing online

Choose Play together, type a nickname and create a room, or join one with its 4-letter code or its link. Once two to eight players are in, the host starts the race, and everyone drives their own copy of the same road, traffic and weather. The rows under the horizon list every player: those still racing in order of distance, each with the overtakes left in their day, then those who are out, with the day they went out; your own row is marked.

Miss the day's target at a sunrise and you are out. A notice shows how far you got, and then you watch the race from behind the player in front: the left and right arrow keys (or A and D), or the two arrow buttons on the screen, follow another player, and Menu or Escape leaves the room. An online race does not pause: if you lock the phone or close the page, your car drives on without you, and you can come back for as long as it has not been eliminated.

The last player racing wins at once; if the last ones go out at the same sunrise, the greatest distance wins. Everyone then sees the standings, where the host can press Rematch to start a new race on another road with everybody in the room, including those who arrived during the race. Online results count for your best result too, and finishing an online race and winning one are achievements of their own.

Every room starts private. The host can turn on Open to everyone, in the lobby or on the standings, and the room then appears under Open rooms, where anyone can pick it by its code and number of players; the list shows no nicknames. A room leaves the list when its race starts and comes back when the race is over.

In the lobby, while racing and while watching, the keys 1 to 8 send a quick message, which everyone reads in their own language beside your nickname for four seconds: 1 Hello!, 2 Ready!, 3 One moment!, 4 Let's go!, 5 Nice driving!, 6 That was close!, 7 Thanks!, 8 Good luck! On a phone, the button with a speech bubble on the brake's side of the screen opens the eight messages; the lobby has a Messages button on every device. One message a second goes out, and there is no free text.

## Roadmap

**Done**

1. The base: the 3D scene with the camera, the curved ground, the horizon and a car on the road.
2. Driving on the winding road, with the shoulder and the wall (keyboard).

2b. The start screen: a living title screen with the car driving behind an animated menu, the title theme, and options for the language, the volume and the mute.

3. The living horizon: the sun, the sky and the light through the day.
4. Traffic, collisions and the count of overtakes.

6\. Touch controls, in portrait and landscape (built right after step 4, so the game can be driven on a phone sooner; the steps keep their numbers).

5\. The day's target, the end of a race, the result and the best result.

7\. The night, with headlights, tail lights and brake lights, and the Reduce effects option.

8\. Snow and fog: with it the first public version, the complete single-player game, is done.

9\. Varied scenery and finished models.

10\. Harder days and the trophy.

11\. Sounds and the ambience of each hour.

12\. Online: private rooms, nicknames, ghosts, elimination, watching and rematch.

13\. The list of open rooms and quick messages.

After the plan's steps: the player's pause, gradual snow and fog, engines with gears, the achievements, and the choice of three cars, each with its own engine.

## How it is made

Dawn Stint is built by an autonomous team of AI agents. The maintainer decides what gets built: an issue the maintainer sends to the team becomes a specification (with [GitHub Spec Kit](https://github.com/github/spec-kit)), a plan and small pull requests. Every pull request is reviewed by an agent, checked by CI and, when it changes something a player can see or play, played in a browser at desktop and phone sizes by a QA agent before it is merged. The project's rules are in its [constitution](.specify/memory/constitution.md), and [CLAUDE.md](CLAUDE.md) is the agents' guide to the code.

The game is TypeScript with [Three.js](https://threejs.org), built with Vite. Its rules live in a deterministic core with no rendering, clock or randomness of its own, so the same seed always gives the same road, traffic and weather, and every race can be tested and replayed exactly.

## Run it locally

You need Node.js 22.12 or newer and pnpm 12.

```sh
pnpm install
pnpm dev      # http://localhost:5173
```

`pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` are the checks CI runs.

Online rooms need the relay, which `pnpm dev` and `pnpm preview` do not serve: `pnpm preview:online` builds the game and serves it with the relay at http://127.0.0.1:8788 through Wrangler's local emulator (nothing is uploaded).

## Contributing

Bug reports and ideas are welcome as issues; see [CONTRIBUTING.md](CONTRIBUTING.md). Security problems are reported privately, as [SECURITY.md](SECURITY.md) describes.

## License

[MIT](LICENSE). [CREDITS.md](CREDITS.md) records where the game's models and sounds come from.
