<script lang="ts">
  import { ACTORS, type Content } from '../../game/guide';

  /** One pretend entry: a line of text or a small drawing whose new strokes draw themselves in. */
  let { content, small = false }: { content: Content; small?: boolean } = $props();
  const color = (index: number) => ACTORS[index % ACTORS.length].color;
  let freshPath = $state<SVGPathElement>(), gap = $state<DOMRect>();
  $effect(() => { if (freshPath) gap = freshPath.getBBox(); });
</script>

{#if content.type === 'text'}
  <div class="text" class:small>
    {#if content.question}<span class="question">{content.question}</span>{/if}
    {#each content.lines as line, index (index)}
      <span class="line" class:old={index < content.lines.length - 1}>{line}</span>
    {/each}
  </div>
{:else if content.type === 'sketch'}
  <svg class="sketch" class:small viewBox="0 0 100 75" aria-hidden="true">
    <rect width="100" height="75" fill="#fff" />
    {#each content.onion ?? [] as stroke, index (index)}<path d={stroke.d} stroke={color(stroke.color)} class="onion" />{/each}
    <g transform={content.tilt ? `rotate(${content.tilt} 50 37.5) translate(${content.tilt / 3} 0) scale(${1 - Math.abs(content.tilt) / 120})` : undefined}>
    {#each content.strokes as stroke, index (index)}
      {#if !(content.gap && stroke.fresh)}
        <path d={stroke.d} stroke={color(stroke.color)} class:fresh={stroke.fresh} class:hidden={content.blind && stroke.fresh} pathLength="1" style:--delay={`${index * 0.25}s`} />
      {/if}
    {/each}
    {#if content.gap}
      <!-- The blanked-out part (sized to the stroke that fills it), then the new stroke on top. -->
      {#if gap}<rect class="gap" x={gap.x - 4} y={gap.y - 4} width={gap.width + 8} height={gap.height + 8} />{/if}
      {#each content.strokes.filter((stroke) => stroke.fresh) as stroke, index (index)}
        <path d={stroke.d} stroke={color(stroke.color)} class="fresh late" pathLength="1" bind:this={freshPath} style:--delay={`${0.6 + index * 0.25}s`} />
      {/each}
    {/if}
    </g>
    {#if content.blind}<text x="50" y="40" class="blindfold">🙈</text>{/if}
  </svg>
{:else}<div class="empty"></div>{/if}

<style>
  .sketch { display: block; width: 100%; aspect-ratio: 4 / 3; border-radius: 8px; box-shadow: 0 4px 14px rgb(0 0 0 / .18); }
  path { fill: none; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .fresh { stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 1.1s var(--delay) ease-out forwards; }
  .hidden { opacity: 0; }
  .onion { opacity: .25; }
  /* The gap: blank paper that the new stroke fills in. */
  .gap { fill: #fff; stroke: #999; stroke-width: .8; stroke-dasharray: 3 2; }
  .blindfold { font-size: 18px; text-anchor: middle; dominant-baseline: middle; }
  .text { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 12px 12px 12px 3px; min-height: 3em; justify-content: center;
    background: color-mix(in srgb, var(--accent) 28%, var(--background)); font-weight: 700; font-size: .55em; line-height: 1.3; overflow-wrap: anywhere; }
  .text.small { font-size: .42em; padding: 5px 7px; }
  .question { font-weight: 400; font-style: italic; opacity: .75; }
  .line { animation: type-in .8s ease-out both; }
  .line.old { opacity: .45; font-weight: 400; animation: none; }
  .empty { aspect-ratio: 4 / 3; border-radius: 8px; border: 2px dashed color-mix(in srgb, var(--tertiary) 70%, transparent); }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes type-in { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
  @media (prefers-reduced-motion: reduce) { .fresh { stroke-dashoffset: 0; animation: none; } }
</style>
