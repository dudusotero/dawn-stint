# Dawn Stint

[![CI](https://github.com/dudusotero/dawn-stint/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dudusotero/dawn-stint/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An original 3D endurance racing game for the browser. You drive an endless winding road, overtake the traffic and must meet a quota of overtakes every race day to keep going, while the day passes on a living horizon: the sun rises, crosses the sky and sets behind the mountains, snow falls by day and fog gathers at night, and the next sunrise decides whether your race goes on. Race alone or online with up to eight players, on a computer or a phone.

**[Play Dawn Stint in your browser](https://dawn-stint.dudusotero.workers.dev)**: free, with no account, ads or downloads.

![The title screen: the Dawn Stint logo and its menu beside the orange car driving the winding road at sunrise](docs/images/title.jpg)

## The game

- **Endurance, counted in days.** A race day lasts about three minutes and has a quota of overtakes. Meet it before the sun rises again and the next day begins with a bigger one, on a busier and twistier road, minus every overtake you made beyond today's; miss it and the race ends. Your result is the number of days you lasted and, to break ties, the distance. Last five days for the Dawn trophy, one of twenty-nine achievements.
- **Pure driving.** The car accelerates by itself; you steer, brake and fire the nitro you pick up on the road or earn by overtaking close. A collision never ends the race, it only costs speed, and a vehicle that passes you takes one overtake back. No items, fuel or damage, and the nitro is the only boost.
- **Three cars, one handling.** Choose how your car looks and how its engine sounds: a four-cylinder, a deep V8 or a sporty six-cylinder. All three are free from the start and equally fast, so the choice never decides a race.
- **A road that never repeats.** Three lanes that wind in gentle curves drawn at random. Miss a curve and you are on the shoulder, losing speed, scraping the low wall.
- **The living horizon.** Every race starts at sunrise. The view is from above with a tilted camera, and the ground curves away like a small planet, so the horizon stays at the top of the screen and traffic and scenery rise from behind it. The light of the whole scene follows the sun.
- **Sounds of the road and of the hour.** No music in the race: an engine that revs up and changes gear, the wind, the tyres, the wall and the cues of the race, over birds at sunrise and crickets at night.
- **Four places along the road.** The road leaves the countryside for the coast, the desert and the city and comes back, a new place about every two kilometres, each change gradual: palm trees, umbrellas and the sea with its foam on the right; saguaros, wind pumps and red rocks under mesas; three rows of city blocks behind a pavement with street lamps and bus stops, under a skyline. At night the windows light up, the street lamps cast pools on the pavement and the lighthouse flashes on the coast's horizon. Cross all four in one race for "Grand tour", and enter a city at night for "City lights".
- **Night, snow and fog.** At night you see only what your headlights reach and the tail lights ahead. Every day brings a stretch of snow in daylight, where the car slides, and a stretch of fog at night, where the horizon disappears.
- **Online.** Private rooms of two to eight players, shared by a link or a code. Everyone races the same road on their own, sees the others as ghosts, and whoever misses the day's quota is out and watches the rest. Whoever went furthest wins: the last one racing has to pass the best of the others. The host can open the room to everyone, and then it is on the list of open rooms until its race starts.
- **Free and private.** No accounts, ads, purchases or tracking. English and Portuguese.

The full design is in [docs/game-design.md](docs/game-design.md).

| The coast | The desert at sunset |
|---|---|
| ![The car on the road along the beach, with umbrellas and palm trees on the sand, sailing boats on the sea and the sun over the hills](docs/images/coast.jpg) | ![The car overtaking another among cacti and red rock towers, the sun going down behind a flat-topped mountain](docs/images/desert.jpg) |
| **The city** | **The same street at night** |
| ![The car passing a blue van between flat-roofed buildings with striped awnings and small squares with trees](docs/images/city.jpg) | ![The same buildings with their windows lit, pools of light under the street lamps and the headlights on the road ahead](docs/images/city-night.jpg) |
| **Snow in the countryside** | **Dusk in the countryside** |
| ![The car behind a green truck on a snowy road, with long tree shadows on the snow and the beam of a nitro canister in the distance](docs/images/snow.jpg) | ![The road at dusk, the sun setting on the right behind purple mountains and three vehicles around the car](docs/images/dusk.jpg) |
| **Fog at night** | **Night and a close pass** |
| ![Fog at night: only the headlights' beam and the tail lights around the car show the road](docs/images/fog.jpg) | ![Night under the stars and the moon, with "Close!" beside the car just after it overtook a yellow one with little room to spare](docs/images/night.jpg) |

## Controls

| | Steer | Brake | Nitro |
|---|---|---|---|
| Keyboard | Left and right arrows, or A and D | Down arrow, or S | Space |
| Touch | A joystick that appears under your thumb on the right half of the screen | A button under your left thumb | The Nitro button above the brake |

Every race starts rolling: your car is already doing 150 km/h while "3", "2", "1", "Go!" count down over the road with the day's goal in large letters, such as "Day 1: overtake 40"; you can steer and brake during the count (the nitro waits for "Go!"), and at "Go!" the car pulls up to 200 km/h and the goal shrinks into the scoreboard. Until the device has a best result, short tips show one at a time and each waits for you to do what it asks, with the keys or the touch controls drawn as you have them: steer one lane, brake when you close in fast on a slower vehicle, fire a nitro once you have overtaken five vehicles, and online the quick messages. A check shows when one is done; nothing stops the car and nothing needs dismissing. The first day asks for 40 overtakes, then 60, 80, 100, 120 and 135, and 150 from the seventh day on.

Overtake the traffic: every vehicle you leave wholly behind takes one from the day's overtakes left, and every vehicle that gets wholly ahead of you puts one back, until the scoreboard says the target is met. Then the overtakes keep counting: the scoreboard reads "Target met" over "+0 for tomorrow", every vehicle you pass adds one and every vehicle that passes you takes one back (never below 0). Meet the target before the next sunrise and the race carries on into a new day with a bigger target, less what you saved for it: the number runs down from the new target while the discount beside it, such as "60 − 22" on the second day, drains into it, and at least one overtake is always left. Miss it and the race ends there. Each day after the first has more traffic and tighter, more frequent curves, up to day 5. Your result is the days you completed and, to break ties, the distance; complete five days for the Dawn trophy. The best result is kept on the device and shown on the title screen, with the trophy's mark once it has five days. The other achievements are earned the same way, while you race, and Achievements on the title screen lists all twenty-nine, what each asks and which ones you have; they stay on the device, and a best result saved before they existed counts for the ones it deserves. You start with one nitro, and eight canisters float and slowly turn over the lanes each day, each under a cyan beam of light that shows through fog from afar: drive through one to keep another nitro, up to two. The scoreboard draws your nitros as two cyan tanks, full or empty; with both full it says "FULL", the canisters ahead turn still and dim and lose their beam, since one gives nothing then, and driving over one blinks the tanks with a soft blip. Overtaking close also pays: leave a vehicle wholly behind after passing it with half a metre or less between your side and its side, without touching it, and "Close!" flashes beside your car on its side with a short white streak on the road and a rush of wind, and one of five small marks beside the tanks lights with a pop. The fifth empties the marks into a new nitro, its tank filling with the canister's chime; with both tanks full "FULL" stands where the marks are and a close pass adds nothing, though the marks you have lit stay for later. Press Space, or tap Nitro, and with a whoosh and flames from the exhaust, the view pulling back a little and speed lines streaking past at the sides, the car pulls up to 280 km/h for three seconds, then eases back to 200; its tank drains on the scoreboard over those seconds. The brake, a crash or being busted ends a nitro at once, and a speed trap reads your speed through its stretch, nitro or not. Touching a vehicle is a crash: you drop to 30% of the top speed and lose control for half a second, then get a second of grace before another crash costs anything. You never drive through a vehicle: you stay behind the one you hit, a faster one shoves you ahead of it, and swerving into a vehicle's side bumps you back. Mind the police cars: running into one starts a 15-second pursuit, and the car you hit gives chase, its lights flashing and its siren rising as it drops in behind you and follows your every lane change. Any crash during the pursuit gets you busted, which ends the race there: your car rolls onto the shoulder, the police car stops behind it and "Busted!" shows before the result (any key or a tap skips straight to it). Last the 15 seconds and the police car turns its lights off and falls away behind you: "You got away!" From the second day, once a day, a speed limit sign reading 120 and "Radar" warns of a speed trap 300 m on: a police car parked on the right shoulder, with an officer standing just before it pointing a radar gun at the road. From the sign to the trap a large round "120" sign stands in the sky above the horizon, with "RADAR" and the metres left counting down, and at the trap a fan of light lies across the road from the officer's radar gun: both red with a "!" while your speed shows above 120 km/h and green with a "✓" at 120 or less, by day, at night, in snow and in fog. The last 100 m before the trap are its controlled stretch, marked by a red and white band across the road: go above 120 km/h at any moment of it and the sign and the beam stay red to the trap, where the camera flashes and clicks once and a photo of your car at that moment slides in beside the road for two seconds (on a phone held upright it shows in the sky, where the "120" sign stood, clear of the sun and the moon; on a screen too small for any photo a written line such as "168 km/h: +10" shows beside the scoreboard for three seconds instead), with the highest speed the radar read and what it costs you, such as "168 km/h" and "+10": 10 more overtakes to make that day (fewer if that would go over the day's target; none once the target is met). With Reduce effects there is no flash and the photo appears without moving. Braking only at the last moment no longer saves you. Hold 120 km/h or less through the whole stretch and a discreet "Radar: OK" shows, and the radar pays you a nitro, its tank filling on the scoreboard with the canister's chime, on every day, also once the target is met (nothing more with both tanks full). Keep off the shoulder there: driving into the officer gets you busted on the spot (the officer leaps clear over the wall, unhurt, and the trap's police car pulls in behind you).

On a phone, open the game's link and tap to start: from that first tap the race shows the touch controls. Put your right thumb anywhere on the right half of the road and a joystick appears under it; slide it a little or a lot to the side to steer a little or a lot (up and down do nothing), and lift it to drive straight on. Hold the brake button in the bottom left corner with your left thumb, while the right one keeps steering; tap the Nitro button just above it to fire a nitro. Options has a button that swaps the sides (the brake bottom right, the joystick on the left half), and the phone remembers it. Portrait and landscape both work, and you can turn the phone during a race. On a computer the touch controls never show until the screen is touched, and the keyboard always works.

In the menus, any key or a tap starts the game; the arrow keys or Tab move between the buttons and Enter or Space presses one, Escape goes back from Options and from Achievements, whose list the up and down arrows, the wheel or a finger scroll on a small screen, and the mouse and taps press buttons directly. Car on the title screen opens the choice of car: the left and right arrow keys, or the two arrow buttons beside the car's name, step through the three cars, each with its engine heard from rest to top speed over the turned-down music. The car you see is your choice, there is nothing to confirm, and the game remembers it on the device; Back or Escape returns to the title screen. In a room you keep the car you joined with: to change it, go back to the title screen and join again. When a race ends, Race again starts a new one on another road and Menu (or Escape) returns to the title screen.

Race of the day, right under Play, is one race for everyone each day: the road, the traffic, the weather, the radars, the canisters and the places all come from your device's calendar date, so a friend who plays it on the same date drives exactly the same race. Try it as often as you like; from the second try your best try of the day drives along as a translucent ghost labelled "Best", showing once it leaves your car, with a marker at the edge of the screen ("Best +120 m") while it is out of sight, and fading away where its race ended. It touches nothing. The result shows the best of the day and "New best of the day!" when you beat it, and Share sends it with a link, through your phone's share sheet or copied ("Copied"); the link opens the game with Race of the day ready for one press. The best of the day and its ghost stay on the device until the next day's race, and beating your own ghost and improving the day's best three times on one day are achievements of their own.

Press Escape or P to pause a race; on a phone, tap the button with two bars above the Nitro button. The race also pauses by itself when you switch to another tab or app or lock the phone, and waits for you. Escape, P or Resume goes on from the same moment, and only what you press from then on steers and brakes. From the pause you can open Options, or give the race up: the game asks once, and the race counts for your best result as if it had ended there. A pause lasts as long as the page stays open: closing or reloading it loses the race. An online race does not pause: there, Escape or P (or, on a phone, the button with three bars above the speech bubble) opens a small menu while your car keeps racing. Tab and Shift+Tab move between its buttons and Enter or Space presses one, while the arrow keys, A, D, S, the joystick and the brake still drive. It changes the volume, the mute and the language, and Leave race, after asking once, takes you out of the room to the title screen; the race counts for your best result as if it had ended there, and the others see you as Left, below everyone who raced. Escape, P, the button or Continue closes it.

### Full screen

Options has a Full screen button. Where the browser can go full screen (Android, computers, iPads) it is a switch: press it and the browser's bars go; press it again, or use Escape or the phone's back gesture, to leave. The game remembers it: on your next visit the first press brings full screen back. On an iPhone, whose browsers do not let a page go full screen, the button shows how to put the game on the home screen: tap Share, then Add to Home Screen. Opened from the home screen, on an iPhone or on Android, the game fills the whole screen with no bars and the button does not show; nothing is installed beyond the browser's own shortcut. On an iPhone the game opened from the home screen may keep its record, achievements and settings apart from the browser's.

## Playing online

Choose Play together, type a nickname and create a room, or join one with its 4-letter code or its link. Once two to eight players are in, the host starts the race, every car already rolling under the same count, and everyone drives their own copy of the same road, traffic and weather. The rows under the horizon list every player in the standings' order, the first being who would win now: those still racing with the overtakes left in their day, those who are out with the day they went out; your own row is marked.

Miss the day's target at a sunrise and you are out. A notice shows how far you got, and then you watch the race from behind the player in front: the left and right arrow keys (or A and D), or the two arrow buttons on the screen, follow another player, and Menu, Escape or P opens the same menu, whose Leave race takes you out of the room. An online race does not pause: if you lock the phone or close the page, your car drives on without you, but only the distance you drive counts, and you can come back for up to 30 seconds after your last command. After 30 seconds with no steering, braking or nitro, here or away, you are out with the day and distance you had reached ("Stopped driving"); in the last 10 the game asks "Still there?".

Players are ordered by the day they reached, then the distance they drove, however their race ended, so a busted player can still win. The last player racing keeps going and wins as soon as they pass the best of the others (the screen says how much is missing), or the race ends when they go out. Everyone then sees the standings, where the host can press Rematch to start a new race on another road with everybody in the room, including those who arrived during the race. Online results count for your best result too, and finishing an online race and winning one are achievements of their own.

Every room starts private. The host can turn on Open to everyone, in the lobby or on the standings, and the room then appears under Open rooms, where anyone can pick it by its code and number of players; the list shows no nicknames. A room leaves the list when its race starts and comes back when the race is over.

In the lobby, while racing and while watching, the keys 1 to 8 send a quick message, which everyone reads in their own language beside your nickname for four seconds: 1 Hello!, 2 Ready!, 3 One moment!, 4 Let's go!, 5 Nice driving!, 6 That was close!, 7 Thanks!, 8 Good luck! On a phone, the button with a speech bubble on the brake's side of the screen opens the eight messages; the lobby has a Messages button on every device. One message a second goes out, and there is no free text.

## Roadmap

**Done**

- The 3D scene with the curved ground and the horizon, and driving on the endless winding road, with the shoulder and the wall.
- The start screen: a living title screen with the car driving behind an animated menu, the title theme, and options for the language, the volume and the mute.
- The living horizon: the sun, the moon, the stars, the sky and the light through the day.
- Traffic, collisions and the count of overtakes; the day's target, the end of a race, the result and the best result.
- Touch controls, in portrait and landscape.
- The night, with headlights, tail lights and brake lights, and the Reduce effects option.
- Snow by day and fog at night, coming and going gradually.
- Varied scenery and finished models; harder days and the Dawn trophy.
- The race's sounds and the ambience of each hour, with engines that change gear.
- Online: private rooms, nicknames, ghosts, elimination, watching and rematch; the list of open rooms and quick messages.
- The player's pause, achievements kept on the device, and the choice of three cars, each with its own engine.
- A menu during an online race: the sound, the language and a way to leave the race, while the race goes on for everyone.
- More vehicles in the traffic: a police car, a luxury SUV, an ambulance, a flatbed pickup, a fire truck and a garbage truck, their light bars off.
- Cars and vans that signal and change lanes from the second day on, more each day, and come back to their own lane.
- The police: a pursuit after you hit a police car, where one more crash gets you busted, and a speed trap each day from the second.
- The pursuit as one scene: the police car you hit gives chase and follows you, a getaway notice, and a short arrest scene when you are busted.
- The speed trap polished: a real speed limit sign, a radar warning on the scoreboard, an officer with a radar gun who must not be hit, a camera flash and sound with the speed read, and "Radar: OK" within the limit.
- The nitro: canisters on the road, at most two kept, each a 3-second boost to 280 km/h with Space or the Nitro button, with flames, a wider view, speed lines and its own sound, flames on the ghosts online, and four achievements for it; the canisters float under a beam of light, and the scoreboard shows the nitros as tanks, with the canisters dimmed while both are full.
- The speed trap's controlled stretch: the speed counts over the last 100 m before the trap, marked by a band across the road; one fine at most, at the trap, a nitro for a clean pass and the achievement "Good deal".
- The speed trap seen: a red or green radar beam across the road, a large "120 / RADAR" warning in the sky in place of the scoreboard's line, and a photo of your car when you are fined.
- The photo of the fine on phones held upright: in the sky where the radar warning stood, and a written line where no photo fits.
- Close passes: overtaking with half a metre or less to spare lights one of five marks beside the nitro tanks, and five fill a nitro, with a "Close!" at the car, a streak on the road and a rush of wind; three achievements for driving close, 23 in all.
- Overtakes beyond the day's target carry over: "+N for tomorrow" on the scoreboard, the next day starting with that many fewer left, and two achievements for a head start, 25 in all.
- Full screen on phones: a switch in Options where the browser allows it, the way to the home screen where it does not, and the game opened from the home screen with no browser bars.
- Four places along the road, the countryside, the coast, the desert and the city, in an order drawn from the seed and the same for every player of a room, each with its own ground, landscape and horizon, their windows, street lamps and lighthouse lit at night, and two achievements for the journey, 27 in all.
- The race of the day: the same race for everyone on a date, your best try of the day as a ghost to beat, the best of the day on the result, Share with a link, and two achievements for coming back, 29 in all.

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
