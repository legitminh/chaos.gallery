<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { LineTextBox, localized, say } from '@legitminh/keyflow';
  import type { VisualEditor } from 'visual.editor';
  import { Control } from 'visual.editor/keyflow';
  import SketchCanvas from '../sketch/SketchCanvas.svelte';
  import Timer from './Timer.svelte';
  import ConfirmLeave from './ConfirmLeave.svelte';
  import { session } from '../game/session.svelte';
  import { seeded, streamFor } from '../game/rules';
  import { newSketch, sketchDataUrl, hasInk, decodeTo, cutGap, peerLayer, clampSide, type SketchOptions } from '../game/images';
  import { applyTiles, encodeTiles } from '../game/live';
  import type { Entry, EntryKind } from '../game/types';
  import { questionText } from '../game/questions';

  /** One round for this player: write or sketch, then submit (auto-submitted when time runs out). */
  let { round, total, kind, start, deadline }: { round: number; total: number; kind: EntryKind; start: number; deadline: number } = $props();

  const shared = $derived(session.shared!);
  const settings = untrack(() => session.shared!.settings);
  const seat = $derived(session.seat());
  const seated = $derived(seat >= 0);
  const seats = $derived(shared.seats?.length ?? 1);
  const stream = $derived(seated ? streamFor(seat, round, seats, settings, total) : -1);
  const list = $derived(stream >= 0 ? session.streams[stream] ?? [] : []);
  const previous = $derived(round > 0 ? list[round - 1] ?? undefined : undefined);
  /** The stream's latest drawing before this round. */
  const lastSketch = $derived(list.slice(0, round).findLast((entry): entry is Entry => !!entry?.image && entry.kind === 'sketch'));
  const untimed = $derived(!deadline);
  const localDeadline = $derived(session.local(deadline));
  const submitted = $derived(shared.submitted[session.selfId] === round);
  const waitingFor = $derived(shared.order.filter((id) => shared.players.some((player) => player.id === id) && shared.submitted[id] !== round).length);
  const teammates = $derived(seated ? session.team().filter((id) => id !== session.selfId) : []);
  const t = $derived(localized({
    en: { teammate: 'teammate', loadFailed: 'the last drawing could not be loaded.', free: 'free draw. take your time.', nextFrame: 'draw the next frame', fillGap: 'fill in the missing part', addTo: 'add to this drawing',
      masterpiece: 'make a masterpiece. anything goes.', firstFrame: 'draw the first frame', anything: 'draw anything!', leave: 'leave', exitTest: 'exit test', endRound: 'end round', hostExits: 'the host exits the test', noTimer: 'no timer',
      test: 'test', round: 'round {n}/{total}', with: 'with {names}', sent: 'sent · waiting for {n}', teammateSent: 'a teammate sent it · you can keep going', blindfolded: 'blindfolded', memorize: 'memorize it · {n}',
      late: 'this game started before you joined. you’ll be in the next one.', redrawMemory: 'redraw it from memory', redraw: 'redraw this', toRedraw: 'the drawing to redraw', draw: 'draw', fromMemory: '(from memory)',
      nothingWritten: 'nothing was written. draw anything!', done: 'done', edit: 'edit', loading: 'getting the canvas ready…', firstPrompt: 'your answer is the first prompt of your stream.',
      startStory: 'start a story', writePrompt: 'write a prompt', oneLine: 'one line. the next player continues it.', forNext: 'something for the next player to draw. weird is good.',
      endStory: 'end your story', continueStory: 'continue the story', nothingHere: 'nothing was written here. make something up!', cameHome: 'your stream came home. what is this?', whatIs: 'what is this?',
      toDescribe: 'the sketch to describe', nothingDrawn: 'nothing was drawn here. make something up!', prompt: 'prompt', description: 'description', yourAnswer: 'your answer', example: 'a cat running a bank', andThen: 'and then…', describeIt: 'describe it', submit: 'submit' },
    vi: { teammate: 'đồng đội', loadFailed: 'không tải được bức vẽ trước.', free: 'vẽ tự do. cứ thong thả.', nextFrame: 'vẽ khung hình tiếp theo', fillGap: 'vẽ vào phần bị thiếu', addTo: 'vẽ thêm vào bức này',
      masterpiece: 'vẽ một kiệt tác. gì cũng được.', firstFrame: 'vẽ khung hình đầu tiên', anything: 'vẽ gì cũng được!', leave: 'rời đi', exitTest: 'thoát chế độ thử', endRound: 'kết thúc vòng', hostExits: 'chủ phòng sẽ thoát chế độ thử', noTimer: 'không hẹn giờ',
      test: 'thử', round: 'vòng {n}/{total}', with: 'cùng {names}', sent: 'đã gửi · đang chờ {n} người', teammateSent: 'đồng đội đã gửi · bạn có thể vẽ tiếp', blindfolded: 'đang bịt mắt', memorize: 'hãy ghi nhớ · {n}',
      late: 'ván này bắt đầu trước khi bạn vào. bạn sẽ chơi ở ván sau.', redrawMemory: 'vẽ lại theo trí nhớ', redraw: 'vẽ lại bức này', toRedraw: 'bức vẽ cần vẽ lại', draw: 'vẽ', fromMemory: '(theo trí nhớ)',
      nothingWritten: 'không có gì được viết. vẽ gì cũng được!', done: 'xong', edit: 'sửa', loading: 'đang chuẩn bị khung vẽ…', firstPrompt: 'câu trả lời của bạn là đề bài đầu tiên của chuỗi.',
      startStory: 'mở đầu câu chuyện', writePrompt: 'viết một đề bài', oneLine: 'một câu thôi. người tiếp theo sẽ viết tiếp.', forNext: 'một thứ để người tiếp theo vẽ. càng kỳ quặc càng hay.',
      endStory: 'kết thúc câu chuyện của bạn', continueStory: 'viết tiếp câu chuyện', nothingHere: 'ở đây không có gì được viết. hãy tự nghĩ ra!', cameHome: 'chuỗi của bạn đã quay về. đây là gì?', whatIs: 'đây là gì?',
      toDescribe: 'bức vẽ cần tả', nothingDrawn: 'ở đây không có gì được vẽ. hãy tự nghĩ ra!', prompt: 'đề bài', description: 'mô tả', yourAnswer: 'câu trả lời của bạn', example: 'một con mèo làm chủ ngân hàng', andThen: 'rồi sau đó…', describeIt: 'tả nó đi', submit: 'gửi' },
    zh: { teammate: '队友', loadFailed: '无法加载上一幅画。', free: '自由绘画，慢慢来。', nextFrame: '画下一帧', fillGap: '补上缺失的部分', addTo: '在这幅画上继续添加',
      masterpiece: '画一幅杰作，什么都可以。', firstFrame: '画第一帧', anything: '随便画！', leave: '离开', exitTest: '退出试玩', endRound: '结束这一轮', hostExits: '由房主退出试玩', noTimer: '不计时',
      test: '试玩', round: '第 {n}/{total} 轮', with: '和 {names} 一起', sent: '已发送 · 等待 {n} 人', teammateSent: '队友已发送 · 你可以继续画', blindfolded: '蒙眼中', memorize: '记住它 · {n}',
      late: '这局游戏在你加入前就开始了。下一局你就能参加。', redrawMemory: '凭记忆重画', redraw: '重画这幅画', toRedraw: '要重画的画', draw: '画', fromMemory: '（凭记忆）',
      nothingWritten: '什么都没写。随便画！', done: '完成', edit: '修改', loading: '正在准备画布…', firstPrompt: '你的回答就是你这条链的第一个题目。',
      startStory: '开始一个故事', writePrompt: '写一个题目', oneLine: '一句话。下一位玩家会接着写。', forNext: '给下一位玩家画的东西。越怪越好。',
      endStory: '给你的故事结尾', continueStory: '接着写故事', nothingHere: '这里什么都没写。自己编一个！', cameHome: '你的链回来了。这是什么？', whatIs: '这是什么？',
      toDescribe: '要描述的画', nothingDrawn: '这里什么都没画。自己编一个！', prompt: '题目', description: '描述', yourAnswer: '你的回答', example: '一只开银行的猫', andThen: '然后…', describeIt: '描述一下', submit: '提交' },
    'zh-Hant': { teammate: '隊友', loadFailed: '無法載入上一幅畫。', free: '自由繪畫，慢慢來。', nextFrame: '畫下一幀', fillGap: '補上缺失的部分', addTo: '在這幅畫上繼續添加',
      masterpiece: '畫一幅傑作，什麼都可以。', firstFrame: '畫第一幀', anything: '隨便畫！', leave: '離開', exitTest: '退出試玩', endRound: '結束這一輪', hostExits: '由房主退出試玩', noTimer: '不計時',
      test: '試玩', round: '第 {n}/{total} 輪', with: '和 {names} 一起', sent: '已傳送 · 等待 {n} 人', teammateSent: '隊友已傳送 · 你可以繼續畫', blindfolded: '矇眼中', memorize: '記住它 · {n}',
      late: '這局遊戲在你加入前就開始了。下一局你就能參加。', redrawMemory: '憑記憶重畫', redraw: '重畫這幅畫', toRedraw: '要重畫的畫', draw: '畫', fromMemory: '（憑記憶）',
      nothingWritten: '什麼都沒寫。隨便畫！', done: '完成', edit: '修改', loading: '正在準備畫布…', firstPrompt: '你的回答就是你這條鏈的第一個題目。',
      startStory: '開始一個故事', writePrompt: '寫一個題目', oneLine: '一句話。下一位玩家會接著寫。', forNext: '給下一位玩家畫的東西。越怪越好。',
      endStory: '給你的故事結尾', continueStory: '接著寫故事', nothingHere: '這裡什麼都沒寫。自己編一個！', cameHome: '你的鏈回來了。這是什麼？', whatIs: '這是什麼？',
      toDescribe: '要描述的畫', nothingDrawn: '這裡什麼都沒畫。自己編一個！', prompt: '題目', description: '描述', yourAnswer: '你的回答', example: '一隻開銀行的貓', andThen: '然後…', describeIt: '描述一下', submit: '送出' }
  }));
  const teamNames = $derived(teammates.map((id) => session.player(id)?.name ?? t.teammate).join(' & '));
  const question = $derived(round === 0 && stream >= 0 ? shared.questions?.[stream] : undefined);
  const homecoming = $derived(settings.bookend && round === total - 1 && total > 1);
  /** Sketch rounds that build on the last drawing show it on the canvas, not as a reference. */
  const building = settings.addOn !== 'off' || settings.animation;

  // ------------------------------------------------------------------ peek (from memory)
  let now = $state(Date.now());
  onMount(() => { const tick = setInterval(() => now = Date.now(), 250); return () => clearInterval(tick); });
  const peekLeft = $derived(settings.peekSeconds > 0 ? Math.max(0, Math.ceil((session.local(start) + settings.peekSeconds * 1000 - now) / 1000)) : Infinity);
  const hidden = $derived(peekLeft === 0);

  /** Already sent this round: the page was reloaded since. It stays sent, and "edit" starts from it. */
  const sent = untrack(() => submitted ? list[round] ?? undefined : undefined);
  let text = $state(sent?.text ?? ''), editing = $state(!sent), leaving = $state(false);
  let editor = $state.raw<VisualEditor>(), loadError = $state(false);
  let canvas = $state<SketchCanvas>();

  // ------------------------------------------------------------------ the canvas
  let made = false;
  $effect(() => {
    if (kind !== 'sketch' || !seated || made) return;
    // Wait for the stream to arrive before building on its last drawing.
    if (round > 0 && building && !list.length) return;
    made = true;
    untrack(() => void makeEditor());
  });
  async function makeEditor() {
    const width = clampSide(settings.canvasWidth, 4096), height = clampSide(settings.canvasHeight, 3072);
    const options: SketchOptions = { blind: settings.blind, peers: teammates };
    try {
      if (sent?.image) options.base = await decodeTo(sent.image, width, height);
      else if (lastSketch?.image && settings.addOn !== 'off') {
        options.base = await decodeTo(lastSketch.image, width, height);
        if (settings.addOn === 'gap') cutGap(options.base, seeded(`${shared.code}:${stream}:${round}`));
      }
      if (lastSketch?.image && settings.animation) options.onion = await decodeTo(lastSketch.image, width, height);
    } catch (cause) { console.error(cause); loadError = true; }
    editor = newSketch(width, height, options);
  }

  // ------------------------------------------------------------------ tag team: share strokes
  $effect(() => {
    const current = editor;
    if (!current || !teammates.length) return;
    const ink = current.layers.at(-1)!;
    let sentVersion = -1, sentSurface = ink.raster, lastFull = 0;
    const timer = setInterval(() => {
      const surface = current.layers.at(-1)?.raster;
      if (!surface) return;
      // Every few seconds send everything, in case a teammate missed some (a host change, a late canvas).
      const full = surface !== sentSurface || Date.now() - lastFull > 8000;
      if (!full && surface.version === sentVersion) return;
      const data = encodeTiles(surface, full ? -1 : sentVersion);
      sentSurface = surface; sentVersion = surface.version;
      if (full) lastFull = Date.now();
      if (data) session.sendTiles(round, data);
    }, 250);
    session.ontiles = (from, at, data) => {
      const layer = peerLayer(current, from);
      if (at !== round || !layer?.raster) return;
      try { applyTiles(layer.raster, data); canvas?.refresh(); } catch (cause) { console.warn('bad tiles', cause); }
    };
    return () => { clearInterval(timer); session.ontiles = undefined; };
  });

  function submit() {
    if (!seated) return;
    if (kind === 'text') session.submit(round, { text: text.trim().slice(0, 200) });
    else if (editor) { canvas?.finishTransform(); session.submit(round, { image: sent?.image || hasInk(editor) ? sketchDataUrl(editor) : undefined }); }
    editing = false;
  }
  /** Time's up: send whatever is there, unless it was already sent unchanged. */
  function expire() { if (editing) submit(); }

  const sketchPrompt = $derived.by(() => {
    if (settings.test) return t.free;
    if (settings.animation && lastSketch) return t.nextFrame;
    if (settings.addOn === 'gap' && lastSketch) return t.fillGap;
    if (settings.addOn === 'continue' && lastSketch) return t.addTo;
    if (round === 0) return total === 1 ? t.masterpiece : settings.animation ? t.firstFrame : t.anything;
    return '';
  });
</script>

{#snippet leave()}<Control keys="esc" onclick={() => leaving = true}>{t.leave}</Control>{/snippet}
{#snippet timer()}
  {#if !untimed}<Timer deadline={localDeadline} onexpire={expire} />
  {:else if session.isHost && settings.test}<Control onclick={() => session.backToLobby()}>{t.exitTest}</Control>
  {:else if session.isHost}<Control onclick={() => session.endRound()}>{t.endRound}</Control>
  {:else if settings.test}<span class="muted untimed">{t.hostExits}</span>
  {:else}<span class="muted untimed">{t.noTimer}</span>{/if}
{/snippet}
{#snippet status()}
  <span class="muted round-label">{settings.test ? t.test : say(t.round, { n: round + 1, total })}</span>
  {#if teammates.length}<span class="muted">{say(t.with, { names: teamNames })}</span>{/if}
  {#if !editing}<span class="muted" role="status">{say(t.sent, { n: waitingFor })}</span>
  {:else if submitted && teammates.length}<span class="muted" role="status">{t.teammateSent}</span>{/if}
  {#if settings.blind && kind === 'sketch'}<span class="muted">{t.blindfolded}</span>{/if}
{/snippet}
{#snippet peekNote()}
  {#if settings.peekSeconds > 0 && !hidden}<span class="peek" role="status">{say(t.memorize, { n: peekLeft })}</span>{/if}
{/snippet}

{#if !seated}
  <div class="page"><div class="toolbar">{@render leave()}{@render timer()}</div><p>{t.late}</p></div>
{:else if kind === 'sketch'}
  <div class="sketch-round">
    <div class="prompt" aria-live="polite">
      {#if sketchPrompt}<strong class="prompt-text">{sketchPrompt}</strong>
      {:else if previous?.kind === 'sketch' && previous.image}
        <span class="muted">{hidden ? t.redrawMemory : t.redraw}</span>
        {#if !hidden}<img class="reference" src={previous.image} alt={t.toRedraw} />{/if}
        {@render peekNote()}
      {:else}
        <span class="muted">{t.draw}</span>
        {#if hidden}<strong class="prompt-text muted">{t.fromMemory}</strong>
        {:else if previous?.text}<strong class="prompt-text">{previous.text}</strong>
        {:else}<strong class="prompt-text muted">{t.nothingWritten}</strong>{/if}
        {@render peekNote()}
      {/if}
      {#if loadError}<span class="notice">{t.loadFailed}</span>{/if}
    </div>
    {#if editor}
      <SketchCanvas bind:this={canvas} {editor} locked={!editing} slots={settings.brushSlots}>
        {#snippet leading()}{@render leave()}{/snippet}
        <!-- The timer stays in view while transforming. -->
        {#snippet steady()}{@render timer()}{/snippet}
        {#snippet trailing()}
          {#if !settings.test}
            {#if editing}<Control onclick={submit}>{t.done}</Control>{:else}<Control onclick={() => editing = true}>{t.edit}</Control>{/if}
          {/if}
          {@render status()}
        {/snippet}
      </SketchCanvas>
    {:else}<p class="muted loading" aria-live="polite">{t.loading}</p>{/if}
  </div>
{:else}
  <div class="page text-round">
    <div class="toolbar">{@render leave()}{@render timer()}{@render status()}</div>
    {#if round === 0 && question}
      <h1>{questionText(question)}</h1>
      <p class="muted">{t.firstPrompt}</p>
    {:else if round === 0}
      <h1>{settings.pattern === 'texts' ? t.startStory : t.writePrompt}</h1>
      <p class="muted">{settings.pattern === 'texts' ? t.oneLine : t.forNext}</p>
    {:else if previous?.kind === 'text'}
      <h1>{homecoming ? t.endStory : t.continueStory}</h1>
      {#if hidden}<p class="card muted">{t.fromMemory}</p>
      {:else if previous.text}<p class="card line">“{previous.text}”</p>
      {:else}<p class="card muted">{t.nothingHere}</p>{/if}
      {@render peekNote()}
    {:else}
      <h1>{homecoming ? t.cameHome : t.whatIs}</h1>
      {#if hidden}<p class="card muted">{t.fromMemory}</p>
      {:else if previous?.image}<img class="sketch" src={previous.image} alt={t.toDescribe} />
      {:else}<p class="card muted">{t.nothingDrawn}</p>{/if}
      {@render peekNote()}
    {/if}
    <div class="row entry">
      {#if editing}
        <LineTextBox bind:value={text} label={round === 0 ? t.prompt : t.description} placeholder={question ? t.yourAnswer : round === 0 ? t.example : previous?.kind === 'text' ? t.andThen : t.describeIt} maxlength={200}
          onexit={() => { if (text.trim()) submit(); }} />
        <Control onclick={submit} disabled={!text.trim()}>{t.submit}</Control>
      {:else}
        <p class="sent">“{text.trim() || '…'}”</p>
        <Control onclick={() => editing = true}>{t.edit}</Control>
      {/if}
    </div>
  </div>
{/if}

<ConfirmLeave bind:open={leaving} onconfirm={() => session.leave()} />

<style>
  .sketch-round { display: flex; flex-direction: column; height: 100dvh; }
  .prompt { padding: 4px max(16px, calc(var(--min-box) / 3)); font-size: calc(var(--min-box) * .7); display: flex; gap: .6ch; align-items: center; flex-wrap: wrap; }
  .prompt-text { overflow-wrap: anywhere; }
  .reference { height: calc(var(--min-box) * 3); aspect-ratio: 4 / 3; object-fit: contain; background: #fff; border-radius: 8px; box-shadow: 0 4px 16px rgb(0 0 0 / .15); }
  .peek { font-size: .7em; font-weight: 700; color: var(--accent-2); }
  .round-label, .untimed { padding-inline: .5ch; }
  .loading { padding: var(--min-box); }
  .text-round h1 { margin-top: calc(var(--min-box) / 2); }
  .line { font-weight: 600; font-size: calc(var(--min-box) * .6); overflow-wrap: anywhere; }
  .sketch { display: block; width: 100%; max-width: 720px; aspect-ratio: 4 / 3; object-fit: contain; border-radius: 12px; background: #fff;
    box-shadow: 0 8px 30px rgb(0 0 0 / .15); margin: calc(var(--min-box) / 4) 0; }
  .entry :global(.keyflow-textbox), .entry :global(textarea) { min-width: min(70vw, 28ch); }
  .sent { font-weight: 600; overflow-wrap: anywhere; }
</style>
