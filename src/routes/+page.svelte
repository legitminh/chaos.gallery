<script lang="ts">
  import { onMount } from 'svelte';
  import { Keyflow, Document } from '@legitminh/keyflow';
  import Home from '../lib/components/Home.svelte';
  import Settings from '../lib/components/Settings.svelte';
  import Lobby from '../lib/components/Lobby.svelte';
  import Round from '../lib/components/Round.svelte';
  import Reveal from '../lib/components/Reveal.svelte';
  import Vote from '../lib/components/Vote.svelte';
  import Results from '../lib/components/Results.svelte';
  import WordTurn from '../lib/components/WordTurn.svelte';
  import WordResults from '../lib/components/WordResults.svelte';
  import WolfGame from '../lib/components/WolfGame.svelte';
  import { session, isWolfPhase } from '../lib/game/session.svelte';
  import { initAccount, takeRejoin } from '../lib/account.svelte';
  import { KEYFLOW_OPTIONS } from '../lib/preferences';

  type Screen = '#home' | '#settings' | '#lobby' | '#game';
  const SCREENS: Screen[] = ['#home', '#settings', '#lobby', '#game'];
  let hash = $state<Screen>(SCREENS.includes(location.hash as Screen) ? location.hash as Screen : '#home');
  const inGame = $derived(session.status === 'joined' && !!session.shared && session.phase.name !== 'lobby');
  // The game screen follows the session: it opens when a game starts and closes when it ends.
  const screen = $derived<Screen>(inGame ? '#game' : hash === '#game' ? '#lobby' : hash);

  function go(next: string) { if (location.hash !== next) location.hash = next; hash = next as Screen; }
  $effect(() => { if (location.hash !== screen) history.replaceState(null, '', screen); });
  // Leaving a lobby from the game lands back on the lobby page.
  $effect(() => { if (session.status === 'idle' && hash === '#game') hash = '#lobby'; });

  onMount(() => {
    // Dev builds expose the session for testing in the console.
    if (import.meta.env.DEV) Object.assign(window, { chaos: session });
    const changed = () => { const next = location.hash as Screen; hash = SCREENS.includes(next) ? next : '#home'; };
    addEventListener('hashchange', changed);
    // A signed-in player's saved profile and preferences replace the ones in this browser.
    void initAccount(() => session.updateProfile());
    // Shared links: ?join=CODE, or the lobby the player was in before signing in with Google.
    const params = new URLSearchParams(location.search), rejoin = takeRejoin(), code = params.get('join') ?? rejoin;
    const toLobby = () => { history.replaceState(null, '', location.pathname + '#lobby'); hash = '#lobby'; };
    if (code) toLobby();
    // A page that was closed or reloaded by accident takes its seat back, if it returns soon enough.
    void session.resume(code ?? undefined).then((back) => {
      if (!back && code) void session.joinCode(code);
      else if (back && session.status === 'joined' || session.status === 'connecting') toLobby();
    });
    const unload = (event: BeforeUnloadEvent) => { if (inGame) { event.preventDefault(); event.returnValue = ''; } };
    addEventListener('beforeunload', unload);
    return () => { removeEventListener('hashchange', changed); removeEventListener('beforeunload', unload); };
  });
  /** Screens that fill the viewport and page nothing: drawing, and guessing (the chat scrolls itself). */
  const fullScreen = $derived.by(() => {
    const phase = session.phase;
    return (phase.name === 'round' && phase.kind === 'sketch') || phase.name === 'draw' || phase.name === 'choose' || isWolfPhase(phase);
  });
  const back = () => history.length > 1 && document.referrer === '' ? history.back() : go('#home');
</script>

<Keyflow options={KEYFLOW_OPTIONS}>
  <Document scrollKeys={screen === '#game' && fullScreen ? false : {}}>
    <main class:game={screen === '#game'} aria-label="chaos gallery">
      {#if screen === '#settings'}<Settings back={() => go('#home')} />
      {:else if screen === '#lobby'}<Lobby back={() => go('#home')} />
      {:else if screen === '#game'}
        {@const phase = session.phase}
        {#if phase.name === 'round'}
          {#key `${phase.round}`}<Round round={phase.round} total={phase.total} kind={phase.kind} start={phase.start} deadline={phase.deadline} />{/key}
        {:else if phase.name === 'reveal'}<Reveal stream={phase.stream} step={phase.step} />
        {:else if phase.name === 'vote'}{#key phase.category}<Vote category={phase.category} deadline={phase.deadline} />{/key}
        {:else if phase.name === 'results'}<Results winners={phase.winners} />
        {:else if phase.name === 'choose' || phase.name === 'draw' || phase.name === 'turnEnd'}{#key phase.turn}<WordTurn {phase} />{/key}
        {:else if phase.name === 'standings'}<WordResults />
        {:else if phase.name === 'night' || phase.name === 'dawn' || phase.name === 'day' || phase.name === 'verdict' || phase.name === 'hunt' || phase.name === 'wolfEnd'}<WolfGame {phase} />{/if}
      {:else}<Home {go} />{/if}
    </main>
  </Document>
</Keyflow>
