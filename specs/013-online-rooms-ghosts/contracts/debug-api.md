# Contract: debug API additions (spec 013)

`window.__dawn.snapshot()` (with `?debug=1`) gains:

- `scene`: also `'online'` (the Play together screen: nickname form, lobby or message).
- `online`: `null` when the page has never opened Play together; otherwise:

```ts
online: {
  connection: 'connecting' | 'open' | 'closed' | 'replaced';
  view: 'nickname' | 'lobby' | 'message' | null;   // the online screen's content, null when not shown
  message: string | null;                         // the message or hint shown, as drawn
  room: {
    code: string; link: string; phase: 'lobby' | 'countdown' | 'race';
    host: number | null; you: number | null; seed: number | null;
    players: { number: number; nickname: string /* as this viewer sees it */; color: string /* #rrggbb */;
               host: boolean; connected: boolean; away: boolean; racing: boolean }[];
  } | null;
  startOffered: boolean;                          // Start is shown and enabled
  countdown: number | null;                       // 3, 2, 1 while counting, else null
  raceTick: number | null;                        // the room's race tick by this page's clock
  pageTick: number | null;                        // this page's race state tick
  away: boolean;                                  // this page is hidden in a race
  ghosts: {
    number: number; nickname: string; color: string;
    statusTick: number | null; statusAgeMs: number | null;
    distance: number; offset: number; gap: number;
    away: boolean; stale: boolean; drawn: boolean; opacity: number; fogHidden: false;
    label: { x: number; y: number } | null;
    marker: { side: 'ahead' | 'behind'; text: string; rect: { x; y; width; height } } | null;
  }[];
  messages: { sent: number; received: number; statusRate: number /* per second, last 2 s */; maxStatusBytes: number };
}
```

- `race.paused` stays false during an online race; `__dawn.pause()` and `__dawn.step(n)` do nothing while an online race (countdown included) is on top.
- `renderer` keeps reporting `programs`, `geometries` and `textures`; the ghosts exist from load, so these do not change when the first ghost appears.

URL: `?room=<CODE>` (no debug needed) opens straight into that room. With `?debug=1` on the host's page, `?seed`, `?target` and `?day` apply to the room's race.
