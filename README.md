# chaos gallery

A peer-to-peer party game for the browser: write a prompt, sketch the one you get, describe the sketch you get, pass it on. When the streams are revealed, everyone votes for the best art and the best prompt.

Other modes are presets over modifiers the host can mix in the lobby: from memory, blindfold, pile on, fill the gap, flipbook, story, masterpiece, bookends, icebreaker, tag team (a shared live canvas), test (untimed free draw), guess the word, and guess the song (one player plays a secret song on a grid keyboard from [nha.code](https://github.com/legitminh/nha.code) while everyone listens and guesses). There is also werewolf, a social deduction game: secret roles (werewolf, seer, priest, hunter, villager) act at the same time each night, then the village chats, @mentions, takes private or public notes on players and votes by day. The host sets night and day lengths and an incremental role list (entry i is the role added when player i + 1 joins). Both guessing modes take a custom list from the host, and anyone can export the list as a text file. Round timers can stay steady, speed up, slow down, or be left to the host.

- **App**: SvelteKit (static, hash-routed single page, installable PWA), [Keyflow](https://github.com/legitminh/keyflow) for the keyboard-first UI, [visual.editor](https://github.com/legitminh/visual.editor) as the drawing engine. The sketch UI is adapted from notework, and its brush, color and reference panels are the ones visual.editor shares with every app.
- **Networking**: the host's browser is authoritative. Players connect to it over WebRTC data channels. Every player keeps a replica of the game, so if the host leaves, the next player to have joined takes over. A player whose page closes or connection drops keeps their seat for 15 seconds and returns to it by opening the site again; in the lobby that includes the host, while a running game moves to the next player at once.
- **Accounts** (optional): sign in with Google or an emailed code to keep your name and avatar on every device. Runs on Supabase; see [docs/accounts.md](docs/accounts.md) to set it up. Without it, sign-in is hidden.
- **Matchmaking**: `worker/`, a Cloudflare Worker with one Durable Object. It hands out 5-character lobby codes, lists open lobbies for "join random", relays WebRTC handshakes and picks the next host. Game data never passes through it.

## Develop

```sh
pnpm install
pnpm --dir worker install
pnpm worker:dev        # matchmaking on http://localhost:8787
pnpm dev               # app on http://localhost:5173
```

Open two browser tabs to play against yourself. In dev builds, `chaos` in the console is the session (for example, `chaos.updateSettings({ textSeconds: 10 })`).

## Layout

| Path | What |
| --- | --- |
| `src/lib/game/session.svelte.ts` | lobby + game state machine (host authority, replication, host migration) |
| `src/lib/game/rules.ts` | rounds, stream rotation, round kinds, timers |
| `src/lib/game/lists.ts`, `songs.ts` | guessing lists: word banks, playlists, the host's custom list |
| `src/lib/music/` | guess the song: keyboard, audio engine and samples (from nha.code; samples in `static/audio`, CC BY 3.0) |
| `src/lib/game/werewolf.ts` | werewolf roles, dealing and win rules (the host's game flow is in `session.svelte.ts`) |
| `src/lib/game/live.ts` | tag team: canvas tiles shared between teammates |
| `src/lib/net/` | signaling client, WebRTC peer with chunked messages |
| `src/lib/sketch/` | drawing UI (from notework) |
| `src/lib/components/` | screens: home, settings, lobby, round, reveal, vote, results |
| `src/lib/account.svelte.ts` | optional sign-in and profile sync (Supabase) |
| `supabase/schema.sql` | profiles table and its access rules |
| `worker/` | Cloudflare Worker + Durable Object |
