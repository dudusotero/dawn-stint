# Contract: debug API additions (spec 015)

`snapshot().online` (the contracts of specs 013 and 014) gains the fields below. Slice 1 delivers `room.open`, `switch` and `list`; slice 2 `said`, `quickButton` and `quickChoice`. `Rect` is `RectSnapshot` of `src/debug/api.ts`.

```ts
online: {
  // … the fields of specs 013 and 014 …
  view: 'nickname' | 'rooms' | 'lobby' | 'message' | null;   // 'rooms' is the list
  room: null | { /* … */ open: boolean };
  switch: null | { on: boolean; rect: Rect };                // null when it is not offered to this page
  list: null | {                                             // null when the list is not on screen
    state: 'connecting' | 'open' | 'failed';
    rooms: { code: string; players: number; full: boolean; text: string; rect: Rect }[];   // as drawn, in order
    message: string | null;                                  // what it says in place of rooms, or why a pick was refused
  };
  said: {                                                    // the messages showing now on this page
    number: number; id: number; text: string; msLeft: number;
    line: Rect | null;                                       // on the lobby's line or the scoreboard's row
    label: Rect | null;                                      // on the ghost's nickname label
    marker: Rect | null;                                     // on the ghost's edge marker
  }[];
  quickButton: Rect | null;                                  // the messages button, lobby or race; null when not shown
  quickChoice: null | { rect: Rect; items: { id: number; text: string; rect: Rect }[] };   // null when closed
}
```

- `message` of spec 013 is null while `view` is `rooms`; the list's own message is in `list`.
- `said` is what is drawn: a message this page holds but shows nowhere (a lobby player's, on a page that races) is not in it.
- On the standings the switch is also in `menu.buttons`, with the id `open`.
