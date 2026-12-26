<script lang="ts">
  import { ExitButton, localized, say } from '@legitminh/keyflow';
  import { onDestroy } from 'svelte';
  import Control from '../../sketch/Control.svelte';
  import Overlay from '../Overlay.svelte';
  import GuideContent from './GuideContent.svelte';
  import { ACTORS, buildGuide, describe, type Step } from '../../game/guide';
  import type { Settings } from '../../game/types';

  /** A page over the lobby explaining a mode, with its rounds acted out by pretend players. The lobby keeps running underneath. */
  let { open = $bindable(false), title, about, settings }: { open?: boolean; title: string; about: string; settings: Settings } = $props();
  const t = $derived(localized({
    en: { how: 'how {game} works', howBefore: 'how ', howAfter: ' works', exitTest: 'exit test → lobby', noTimer: 'no timer · the host ends the round', previous: 'previous', pause: 'pause', play: 'play', next: 'next', step: 'step {n}/{total}', inMode: 'in this mode' },
    vi: { how: 'cách chơi {game}', howBefore: 'cách chơi ', howAfter: '', exitTest: 'thoát chế độ thử → phòng chờ', noTimer: 'không hẹn giờ · chủ phòng kết thúc vòng', previous: 'trước', pause: 'tạm dừng', play: 'phát', next: 'tiếp', step: 'bước {n}/{total}', inMode: 'trong chế độ này' },
    zh: { how: '{game}怎么玩', howBefore: '', howAfter: '怎么玩', exitTest: '退出试玩 → 房间', noTimer: '不计时 · 由房主结束这一轮', previous: '上一步', pause: '暂停', play: '播放', next: '下一步', step: '第 {n}/{total} 步', inMode: '这个模式' },
    'zh-Hant': { how: '{game}怎麼玩', howBefore: '', howAfter: '怎麼玩', exitTest: '退出試玩 → 房間', noTimer: '不計時 · 由房主結束這一輪', previous: '上一步', pause: '暫停', play: '播放', next: '下一步', step: '第 {n}/{total} 步', inMode: '這個模式' }
  }));
  const guide = $derived(buildGuide(settings));
  const notes = $derived(describe(settings));
  const n = $derived(guide.seats.length);
  let index = $state(0), playing = $state(true), frame = $state(0);
  const step = $derived<Step | undefined>(guide.steps[index]);
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const DURATION: Record<Step['phase'], number> = { work: 3400, pass: 1700, reveal: 4200, vote: 3000, pick: 2600, guess: 4600, standings: 3200, wolf: 4200 };
  const duration = (value: Step | undefined) => !value ? 3000 : DURATION[value.phase] + (value.cards.some((card) => card.peek) ? 1200 : 0);
  let timer: ReturnType<typeof setTimeout> | undefined, frames: ReturnType<typeof setInterval> | undefined;
  function schedule() {
    clearTimeout(timer);
    if (!open || !playing) return;
    timer = setTimeout(() => { index = (index + 1) % guide.steps.length; schedule(); }, duration(step));
  }
  $effect(() => { void open; void playing; void index; schedule(); });
  $effect(() => { if (open) { index = 0; playing = !reduced; } });
  // Flipbook frames in the reveal.
  $effect(() => {
    clearInterval(frames);
    if (!open || !step?.frames?.length) return;
    frame = 0;
    frames = setInterval(() => frame = (frame + 1) % step!.frames!.length, Math.max(120, settings.frameMs * 1.4));
  });
  onDestroy(() => { clearTimeout(timer); clearInterval(frames); });
  function go(delta: number) { playing = false; index = (index + delta + guide.steps.length) % guide.steps.length; }

  const left = (seat: number) => `${(seat / n) * 100}%`;
  const color = (actor: number) => ACTORS[actor % ACTORS.length].color;
  const names = (seat: number) => guide.seats[seat]?.map((actor) => ACTORS[actor].name).join(' & ') ?? '';
</script>

<Overlay bind:open label={say(t.how, { game: title })} wide>
  <div class="toolbar">
    <ExitButton on_close={() => open = false} />
    <h1>{t.howBefore}<em>{title}</em>{t.howAfter}</h1>
  </div>
  <p class="about">{about}</p>

  <div class="stage" aria-hidden="true" style:--seats={n}>
    {#if step?.phase === 'wolf'}
      {#key index}
        <div class="wolf-scene" class:night={step.night}>
          {#each guide.seats as team, seat (seat)}
            <div class="wolf-seat" class:dead={step.dead?.includes(seat)} style:--i={seat}>
              <span class="mark">{step.marks?.[seat] ?? ''}</span>
              {#each team as actor (actor)}<span class="avatar big" style:background={color(actor)}>{ACTORS[actor].name[0]}</span>{/each}
              <span class="name">{names(seat)}</span>
            </div>
          {/each}
        </div>
      {/key}
    {:else if step && (step.phase === 'pick' || step.phase === 'guess' || step.phase === 'standings')}
      <div class="seats">
        {#each guide.seats as team, seat (seat)}
          <div class="seat" class:artist={step.artist === seat}>
            {#each team as actor (actor)}<span class="avatar" style:background={color(actor)}>{ACTORS[actor].name[0]}</span>{/each}
            <span class="name">{names(seat)}</span>
          </div>
        {/each}
      </div>
      {#key index}
        <div class="words-scene">
          {#if step.phase === 'pick'}
            <div class="chips">
              {#each step.words ?? [] as word, i (word)}<span class="chip" class:picked={i === step.picked} style:--i={i}>{word}</span>{/each}
            </div>
          {:else if step.phase === 'guess'}
            <div class="guess">
              <div class="canvas">{#each step.cards as card (card.stream)}<GuideContent content={card.content} />{/each}</div>
              <ol class="chat">
                {#each step.chat ?? [] as line, i (i)}
                  <li style:--i={i} class:correct={line.correct}><span class="dot" style:background={color(line.seat)}></span>{line.correct ? `${ACTORS[line.seat].name} guessed it! ✓` : line.text}</li>
                {/each}
              </ol>
            </div>
          {:else}
            <ol class="standings">
              {#each [[2, 940], [0, 880], [1, 610]] as [actor, points], i (actor)}
                <li style:--i={i}><span class="dot" style:background={color(actor)}></span>{ACTORS[actor].name} <strong>{points}</strong>{i === 0 ? ' 🏆' : ''}</li>
              {/each}
            </ol>
          {/if}
        </div>
      {/key}
    {:else if step}
      <div class="seats">
        {#each guide.seats as team, seat (seat)}
          <div class="seat">
            {#each team as actor (actor)}<span class="avatar" style:background={color(actor)}>{ACTORS[actor].name[0]}</span>{/each}
            <span class="name">{names(seat)}</span>
          </div>
        {/each}
      </div>
      {#if step.phase === 'reveal'}
        {#key index}
          <div class="reveal">
            {#if step.frames?.length}
              <div class="flip"><GuideContent content={step.frames[frame % step.frames.length]} /></div>
            {:else if step.chain?.length}
              <ol class="chain">
                {#each step.chain as content, i (i)}<li style:--i={i}><GuideContent {content} small /></li>{/each}
              </ol>
            {:else}<p class="exit">{t.exitTest}</p>{/if}
          </div>
        {/key}
      {:else}
        <div class="cards">
          {#each step.cards as card (card.stream)}
            <div class="slot" style:left={left(card.seat)} class:home={card.home && step.phase === 'work'}>
              {#key index}
                <div class="card-inner" class:passing={step.phase === 'pass'} class:peeking={!!card.peek}>
                  <GuideContent content={card.content} />
                  {#if card.peek}<div class="peek"><GuideContent content={card.peek} /></div>{/if}
                  {#if step.phase === 'vote' && card.stream === 0}<span class="star">★ 2</span>{/if}
                </div>
              {/key}
            </div>
          {/each}
        </div>
      {/if}
    {/if}
  </div>

  {#if step}
    <p class="caption" aria-live="polite">{step.caption}</p>
    {#if step.phase === 'work' || step.phase === 'guess'}
      {#key index}
        {#if step.timer !== undefined}
          <div class="timer" style:--share={step.timer} style:--duration={`${duration(step)}ms`}><span></span></div>
        {:else}<p class="muted no-timer">{t.noTimer}</p>{/if}
      {/key}
    {/if}
  {/if}

  <div class="row">
    <Control onclick={() => go(-1)}>{t.previous}</Control>
    <Control onclick={() => playing = !playing} aria-pressed={playing}>{playing ? t.pause : t.play}</Control>
    <Control onclick={() => go(1)}>{t.next}</Control>
    <span class="muted">{say(t.step, { n: index + 1, total: guide.steps.length })}</span>
  </div>

  <h2>{t.inMode}</h2>
  <ul class="notes">{#each notes as note (note)}<li>{note}</li>{/each}</ul>
</Overlay>

<style>
  h1 em { font-style: normal; color: var(--accent-2); }
  .about { font-size: .8em; }
  .stage { --gutter: 10px; position: relative; padding: 8px 0; }
  .seats { display: grid; grid-template-columns: repeat(var(--seats), 1fr); }
  .seat { display: flex; align-items: center; justify-content: center; gap: 3px; padding: 4px; border-radius: 10px; transition: background .3s; }
  .seat.artist { background: color-mix(in srgb, var(--accent) 30%, transparent); }
  .avatar { width: 1.7em; height: 1.7em; border-radius: 50%; color: #fff; font-weight: 800; display: grid; place-items: center; font-size: .55em; line-height: 1; }
  .name { font-size: .6em; opacity: .75; margin-left: 2px; }
  .cards { position: relative; height: calc((min(100vw, var(--page-max-width)) - 64px) / var(--seats) * .78 + 12px); min-height: 70px; }
  .slot { position: absolute; top: 6px; width: calc(100% / var(--seats)); padding: 0 var(--gutter); transition: left .9s cubic-bezier(.6, 0, .3, 1); }
  .slot.home { filter: drop-shadow(0 0 6px var(--accent)); }
  .card-inner { position: relative; animation: pop .5s ease-out both; }
  .card-inner.passing { animation: none; }
  /* From memory: the previous step sits on top, then fades away. */
  .peek { position: absolute; inset: 0; animation: peek 1.6s ease-in forwards; }
  .peeking > :global(:first-child) { animation: appear .4s 1.4s both; }
  .star { position: absolute; top: -10px; right: -6px; background: var(--accent); color: #000; font-weight: 800; border-radius: 999px; padding: 1px 8px; animation: pop .5s .6s both; }
  .reveal { display: flex; justify-content: center; padding: 8px 0; }
  .chain { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0; justify-content: center; }
  .chain li { width: clamp(70px, 16vw, 130px); animation: pop .4s calc(var(--i) * .45s) both; }
  .flip { width: min(60%, 280px); }
  .exit { font-weight: 700; }
  .words-scene { padding: 10px 0; min-height: 140px; }
  .wolf-scene { display: flex; justify-content: space-around; padding: 18px 8px; border-radius: 14px; transition: background .6s; background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .wolf-scene.night { background: #1b1f3b; color: #e8e8ff; }
  .wolf-seat { display: flex; flex-direction: column; align-items: center; gap: 4px; animation: pop .4s calc(var(--i) * .1s) both; }
  .wolf-seat.dead { opacity: .4; filter: grayscale(1); }
  .wolf-seat .mark { min-height: 1.4em; font-size: .6em; white-space: nowrap; }
  .avatar.big { width: 2.2em; height: 2.2em; font-size: .7em; }
  .chips { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  .chip { padding: 6px 14px; border-radius: 999px; border: 2px solid color-mix(in srgb, var(--tertiary) 70%, transparent); font-weight: 700; animation: pop .4s calc(var(--i) * .15s) both; }
  .chip.picked { animation: pop .4s calc(var(--i) * .15s) both, pick .4s 1.3s forwards; }
  .canvas { max-width: 300px; }
  .guess { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; align-items: start; }
  .chat { font-size: .65em; }
  .chip { font-size: .7em; }
  .chat, .standings { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
  .chat li, .standings li { display: flex; align-items: center; gap: 6px; animation: pop .4s calc(.9s + var(--i) * .9s) both; }
  .chat li.correct { color: #06a77d; font-weight: 700; }
  .standings { align-items: center; font-size: .8em; }
  .standings li { animation-delay: calc(var(--i) * .35s); }
  .dot { width: 12px; height: 12px; border-radius: 50%; flex: none; }
  .caption { font-weight: 700; font-size: .75em; line-height: 1.35 !important; min-height: 2.6em; margin: 4px 0 !important; }
  .timer { height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--tertiary) 40%, transparent); width: calc(var(--share) * 100%); overflow: hidden; }
  .timer span { display: block; height: 100%; background: var(--accent-2); transform-origin: left; animation: deplete var(--duration) linear forwards; }
  .no-timer { margin: 0 !important; font-size: .85em; }
  .notes { margin: 0; padding-left: 1.2em; line-height: 1.45; font-size: .7em; }
  @keyframes pop { from { transform: scale(.85); opacity: 0; } }
  @keyframes peek { 0%, 55% { opacity: 1; filter: none; } 100% { opacity: 0; filter: blur(6px); } }
  @keyframes appear { from { opacity: 0; } }
  @keyframes pick { to { background: var(--accent); color: #000; border-color: var(--accent); transform: scale(1.12); } }
  @keyframes deplete { to { transform: scaleX(0); } }
  @media (prefers-reduced-motion: reduce) { .slot { transition: none; } }
</style>
