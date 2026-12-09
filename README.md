# chaos library

A peer-to-peer party game for the browser: write a prompt, sketch the one you get, describe the sketch you get, pass it on. When the streams are revealed, everyone votes for the best art and the best prompt.

- **App**: SvelteKit (static, hash-routed single page, installable PWA), [Keyflow](https://github.com/legitminh/keyflow) for the keyboard-first UI, [visual.editor](https://github.com/legitminh/visual.editor) as the drawing engine. The sketch UI is adapted from notework.
- **Networking**: the host's browser is authoritative. Players connect to it over WebRTC data channels. Every player keeps a replica of the game, so if the host leaves, the next player to have joined takes over.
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
| `src/lib/game/rules.ts` | rounds, stream rotation |
| `src/lib/net/` | signaling client, WebRTC peer with chunked messages |
| `src/lib/sketch/` | drawing UI (from notework) |
| `src/lib/components/` | screens: home, settings, lobby, round, reveal, vote, results |
| `worker/` | Cloudflare Worker + Durable Object |
