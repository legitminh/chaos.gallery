/**
 * Mode guides: a short, looping animation of how a game plays with given settings, acted out by three
 * pretend players (or teams). The steps come from the same rules the game uses, so a custom mix of
 * modifiers gets a guide too.
 */
import { roundKind, seatFor, teamsOf, totalRounds } from './rules';
import type { Settings } from './types';
import { ROLES, rolesFor, roleSummary } from './werewolf';

export interface Stroke { d: string; color: number; fresh?: boolean }
export type Content =
  | { type: 'text'; lines: string[]; question?: string }
  | { type: 'sketch'; strokes: Stroke[]; blind?: boolean; gap?: boolean; onion?: Stroke[]; tilt?: number }
  | { type: 'empty' };
export interface Card { stream: number; seat: number; content: Content; peek?: Content; home?: boolean }
export interface Step {
  phase: 'work' | 'pass' | 'reveal' | 'vote' | 'pick' | 'guess' | 'standings' | 'wolf';
  caption: string;
  cards: Card[];
  /** The round's length as a share of the longest (speed curves); undefined: no timer. */
  timer?: number;
  /** Reveal: the steps of the first stream; flipbook frames. */
  chain?: Content[];
  frames?: Content[];
  /** Guess the word. */
  artist?: number; words?: string[]; picked?: number; chat?: { seat: number; text: string; correct?: boolean }[];
  /** Werewolf: night or day, a mark over each seat, and who is out. */
  night?: boolean; marks?: string[]; dead?: number[];
}
export interface Guide { seats: number[][]; steps: Step[] }

/** The pretend players. */
export const ACTORS = [{ name: 'ana', color: '#ff006e' }, { name: 'bo', color: '#3a86ff' }, { name: 'cy', color: '#06a77d' }, { name: 'di', color: '#fb5607' }, { name: 'ed', color: '#8338ec' }, { name: 'fay', color: '#c99700' }];

// Doodles in a 100 × 75 box, one per stream, each in a few strokes so they can grow.
const DOODLES = [
  ['M30 45 a20 17 0 1 0 40 0 a20 17 0 1 0 -40 0', 'M33 36 L38 20 L46 31 M54 31 L62 20 L67 36', 'M42 42 h3 M55 42 h3 M47 50 q3 3 6 0', 'M76 60 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M82 57 v6'],
  ['M38 38 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0', 'M50 10 v9 M50 57 v9 M22 38 h9 M69 38 h9 M30 18 l6 6 M70 18 l-6 6', 'M41 35 h7 M52 35 h7 M48 35 h4', 'M44 44 q6 5 12 0'],
  ['M30 30 h40 v25 h-40 z', 'M27 31 L50 12 L73 31', 'M38 55 l-4 12 M62 55 l4 12 M34 67 h-6 M66 67 h6', 'M46 55 v-12 h8 v12']
];
const PROMPTS = [
  ['a cat running a bank', 'a cat counting coins', 'rich kitty', 'a cat robbing a piggy bank', 'tax season'],
  ['a sun wearing sunglasses', 'a cool sun', 'a sun at the beach', 'summer vibes', 'the sun is on holiday'],
  ['a house on chicken legs', 'a walking house', 'a hut going for a stroll', 'moving day', 'a house running late']
];
const STORIES = [
  ['a toaster woke up one day', 'and decided to see the sea', 'so it rolled down the hill', 'straight into a bakery', 'where it finally felt at home'],
  ['the moon was late again', 'because it overslept', 'so the stars covered for it', 'nobody noticed', 'except one owl'],
  ['my sock ran away', 'to join the circus', 'it became a famous juggler', 'and never came back', 'i still have its twin']
];
const QUESTIONS = [['what is your ideal weekend?', 'sleeping until noon'], ['what would you invent?', 'a self-folding shirt'], ['what animal would you be?', 'a very lazy otter']];

/** A bouncing ball, for flipbooks. */
const ball = (frame: number) => { const x = 18 + frame * 18, y = 55 - Math.abs(Math.sin(frame * 1.1)) * 34; return `M${x - 7} ${y} a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M10 66 h80`; };

/** How long round `round` is, as a share of the longest (speed curves). */
function timerShare(settings: Settings, round: number, total: number) {
  if (settings.speed === 'host') return undefined;
  const t = total > 1 ? round / (total - 1) : 0;
  return settings.speed === 'faster' ? (1.5 - t) / 1.5 : settings.speed === 'slower' ? (0.5 + t) / 1.5 : 1;
}

export function buildGuide(settings: Settings): Guide {
  if (settings.type === 'words' || settings.type === 'songs') return wordsGuide(settings);
  if (settings.type === 'werewolf') return wolfGuide();
  const players = ACTORS.slice(0, settings.teamSize === 1 ? 3 : settings.teamSize === 0 ? 3 : Math.min(6, Math.max(2, settings.teamSize) * 2)).map((_, i) => i);
  const seats = teamsOf(players.map(String), settings.teamSize).map((team) => team.map(Number));
  const n = seats.length;
  const total = Math.min(totalRounds(settings, players.length), 5);
  const realTotal = totalRounds(settings, players.length);
  // Show at most five rounds; with bookends keep the last (homecoming) round.
  const rounds = realTotal <= 5 ? Array.from({ length: realTotal }, (_, i) => i) : [0, 1, 2, 3, realTotal - 1];
  const steps: Step[] = [];
  /** Everything each stream holds so far. */
  const history: Content[][] = Array.from({ length: n }, () => []);
  const colorOf = (seat: number, stroke: number) => seats[seat][stroke % seats[seat].length];

  rounds.forEach((round, index) => {
    const kind = roundKind(settings, round, realTotal), home = settings.bookend && round === realTotal - 1 && realTotal > 1;
    if (index > 0) {
      steps.push({ phase: 'pass', caption: home ? 'every stream goes home to the player who started it.' : n === 1 ? 'the team keeps its stream.' : 'every stream moves one seat along.',
        cards: history.map((list, stream) => ({ stream, seat: seatFor(stream, round, n, settings, realTotal), content: list.at(-1) ?? { type: 'empty' } })) });
    }
    const cards: Card[] = [];
    for (let stream = 0; stream < n; stream++) {
      const seat = seatFor(stream, round, n, settings, realTotal), before = history[stream].at(-1), lastSketch = history[stream].findLast((item) => item.type === 'sketch');
      let content: Content;
      if (kind === 'text') {
        if (round === 0 && settings.icebreaker) content = { type: 'text', question: QUESTIONS[stream][0], lines: [QUESTIONS[stream][1]] };
        else if (settings.pattern === 'texts') content = { type: 'text', lines: STORIES[stream].slice(0, index + 1) };
        else content = { type: 'text', lines: [PROMPTS[stream][Math.min(index, 4)]] };
      } else {
        const doodle = DOODLES[stream];
        if (settings.animation) {
          const frame = history[stream].filter((item) => item.type === 'sketch').length;
          content = { type: 'sketch', strokes: [{ d: ball(frame), color: colorOf(seat, frame), fresh: true }], onion: lastSketch?.type === 'sketch' ? lastSketch.strokes.map((s) => ({ ...s, fresh: false })) : undefined };
        } else if (settings.addOn === 'gap' && lastSketch?.type === 'sketch') {
          // One part is blanked out; the next player redraws it in their own way.
          const k = (stream + index) % lastSketch.strokes.length;
          content = { type: 'sketch', strokes: lastSketch.strokes.map((s, i) => i === k ? { ...s, color: colorOf(seat, 0), fresh: true } : { ...s, fresh: false }), gap: true };
        } else if (settings.addOn !== 'off' && lastSketch?.type === 'sketch') {
          const kept = lastSketch.strokes.map((s) => ({ ...s, fresh: false }));
          const next = doodle[kept.length % doodle.length];
          content = { type: 'sketch', strokes: [...kept, { d: next, color: colorOf(seat, kept.length), fresh: true }], gap: settings.addOn === 'gap' };
        } else {
          const count = settings.addOn === 'continue' ? 1 : doodle.length;
          // Each redraw drifts a little from the last one.
          content = { type: 'sketch', strokes: doodle.slice(0, count).map((d, i) => ({ d, color: colorOf(seat, i), fresh: true })), tilt: index ? ((stream + index) % 3 - 1) * 7 + index : 0 };
        }
        if (settings.blind && content.type === 'sketch') content.blind = true;
      }
      const card: Card = { stream, seat, content, home };
      // From memory: what came before shows briefly, then hides.
      if (settings.peekSeconds > 0 && before && !(kind === 'sketch' && (settings.addOn !== 'off' || settings.animation))) card.peek = before;
      cards.push(card);
      history[stream].push(content);
    }
    steps.push({ phase: 'work', caption: workCaption(settings, round, index, realTotal, kind, home, n), cards, timer: timerShare(settings, round, realTotal) });
  });

  // The reveal: the first stream, step by step (or as a flipbook), then the vote.
  const chain = history[0].map((content) => content.type === 'sketch' ? { ...content, blind: false, onion: undefined, strokes: content.strokes.map((s) => ({ ...s, fresh: false })) } : content);
  const finalCards = history.map((list, stream) => ({ stream, seat: stream, content: list.at(-1)! }));
  if (settings.test) steps.push({ phase: 'reveal', caption: 'the host exits when everyone is done, and you are back in the lobby.', cards: [] });
  else {
    steps.push({ phase: 'reveal', caption: settings.animation ? 'the reveal: each flipbook plays back.' : settings.pattern === 'texts' ? 'the reveal: read each story from the start.' : total === 1 ? 'the reveal: everyone\'s drawing, one by one.' : 'the reveal: watch each stream change, step by step.',
      cards: [], chain: settings.animation ? undefined : chain, frames: settings.animation ? chain : undefined });
    if (settings.voteArt || settings.votePrompt) {
      const made = history.flat(), art = made.some((item) => item.type === 'sketch'), lines = made.some((item) => item.type === 'text');
      const what = [settings.voteArt && art ? 'the best art' : '', settings.votePrompt && lines ? 'the best line' : ''].filter(Boolean).join(' and ');
      if (what) steps.push({ phase: 'vote', caption: `everyone votes for ${what}. you can't vote for your own.`, cards: finalCards.map((card) => ({ ...card, content: card.content.type === 'sketch' ? { ...card.content, blind: false, strokes: card.content.strokes.map((s) => ({ ...s, fresh: false })) } : card.content })) });
    }
  }
  return { seats, steps };
}

function workCaption(settings: Settings, round: number, index: number, total: number, kind: 'text' | 'sketch', home: boolean, seats: number) {
  const together = settings.teamSize !== 1 ? ' teammates share one live canvas.' : '';
  const label = settings.test ? '' : `round ${round + 1}: `;
  let text: string;
  if (kind === 'text') {
    if (round === 0) text = settings.icebreaker ? 'everyone answers a question about themselves. the answer is their first prompt.' : settings.pattern === 'texts' ? 'everyone starts a story with one line.' : 'everyone writes a prompt.';
    else if (home) text = 'the starter describes the final drawing of their own stream.';
    else if (settings.pattern === 'texts') text = 'continue the line you got. you only see the last one.';
    else text = 'describe the drawing you got.';
  } else if (settings.test) text = 'draw anything. no timer, no passing.';
  else if (round === 0) text = total === 1 ? 'everyone makes one masterpiece, with a long timer.' : settings.animation ? 'everyone draws the first frame.' : 'everyone draws anything they like.';
  else if (settings.animation) text = 'draw the next frame over a faint copy of the last one.';
  else if (settings.addOn === 'gap') text = 'part of the drawing is blanked out. fill it in.';
  else if (settings.addOn === 'continue') text = 'add to the drawing you got.';
  else if (settings.pattern === 'sketches') text = 'redraw the drawing you got.';
  else text = 'draw the prompt you got.';
  if (kind === 'sketch' && settings.blind) text += ' your strokes stay invisible.';
  if (settings.peekSeconds > 0 && index > 0 && !(kind === 'sketch' && (settings.addOn !== 'off' || settings.animation))) text += ` it hides after ${settings.peekSeconds} s.`;
  if (kind === 'sketch') text += together;
  void seats;
  return label + text;
}

/** Eighth notes, for guess the song. */
const MUSIC = 'M30 58 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0 M44 58 V22 L72 16 V50 M58 50 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0 M44 30 L72 24';

function wordsGuide(settings: Settings): Guide {
  const seats = [[0], [1], [2]], steps: Step[] = [], songs = settings.type === 'songs';
  const turns = songs ? [
    { artist: 0, words: ['Fur Elise', 'Bolero', 'Swan Lake'], picked: 0, doodle: MUSIC, chat: [{ seat: 1, text: 'moonlight sonata?' }, { seat: 2, text: 'fur elise', correct: true }, { seat: 1, text: 'für elise', correct: true }] },
    { artist: 1, words: ['Ode to Joy', 'Habanera', 'Canon in D'], picked: 0, doodle: MUSIC, chat: [{ seat: 2, text: 'jingle bells?' }, { seat: 0, text: 'ode to joy', correct: true }] }
  ] : [
    { artist: 0, words: ['lighthouse', 'pizza', 'umbrella'], picked: 1, doodle: 'M25 60 L50 15 L75 60 Z M38 45 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M54 38 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0', chat: [{ seat: 1, text: 'cheese?' }, { seat: 2, text: 'pizza', correct: true }, { seat: 1, text: 'pizza', correct: true }] },
    { artist: 1, words: ['rocket', 'snail', 'castle'], picked: 0, doodle: 'M50 10 q12 18 8 40 h-16 q-4 -22 8 -40 M42 50 l-8 12 M58 50 l8 12 M48 50 v10', chat: [{ seat: 2, text: 'pencil?' }, { seat: 0, text: 'rocket', correct: true }] }
  ];
  for (const turn of turns) {
    steps.push({ phase: 'pick', caption: `${ACTORS[turn.artist].name} picks one of ${settings.wordChoices} ${songs ? 'songs to play' : 'words to draw'}. only they see them.`, cards: [], artist: turn.artist, words: turn.words.slice(0, Math.max(1, Math.min(3, settings.wordChoices))), picked: turn.picked });
    steps.push({ phase: 'guess', caption: `${ACTORS[turn.artist].name} ${songs ? 'plays it on the keyboard while everyone else listens and guesses the title' : 'draws while everyone else guesses'} in chat. faster guesses score more.${settings.revealSlope ? ' letters show up over time.' : ''}`, cards: [{ stream: 0, seat: turn.artist, content: { type: 'sketch', strokes: [{ d: turn.doodle, color: turn.artist, fresh: true }] } }], artist: turn.artist, words: [turn.words[turn.picked]], chat: turn.chat, timer: 1 });
  }
  steps.push({ phase: 'standings', caption: `after everyone has ${songs ? 'played' : 'drawn'}, the highest score wins.`, cards: [] });
  return { seats, steps };
}

function wolfGuide(): Guide {
  // ana: werewolf, bo: seer, cy: priest, di: villager, ed: hunter.
  const seats = [[0], [1], [2], [3], [4]];
  const steps: Step[] = [
    { phase: 'wolf', night: true, caption: 'night: everyone sleeps. only now does each player see their own role, and every power is used at the same time.', cards: [], marks: ['🐺', '🔮', '✝️', '', ''] },
    { phase: 'wolf', night: true, caption: 'ana the werewolf picks di to kill, bo the seer looks at ana (a werewolf!), and cy the priest blesses bo.', cards: [], marks: ['🐺→di', '🔮→ana', '✝️→bo', '', ''] },
    { phase: 'wolf', caption: 'dawn: di was killed, and was a villager. the dead show their roles.', cards: [], dead: [3], marks: ['', '', '', '🧑‍🌾', ''] },
    { phase: 'wolf', caption: 'day: the living chat, @mention each other, take notes on players, and vote. votes can change until the day ends.', cards: [], dead: [3], marks: ['', '🗳 ana', '🗳 ana', '', '🗳 bo'] },
    { phase: 'wolf', caption: 'the most-voted player is out (a tie saves everyone). ana is voted out: a werewolf. the village wins once every werewolf is dead.', cards: [], dead: [3, 0], marks: ['🐺', '', '', '🧑‍🌾', ''] }
  ];
  return { seats, steps };
}

/** The settings in plain words, for the guide page. */
export function describe(settings: Settings): string[] {
  if (settings.type === 'words') return [`${settings.wordChoices} word choices, ${settings.drawSeconds} s to draw.`, settings.showLength ? 'guessers see how many letters the word has.' : 'the word length stays hidden.'];
  if (settings.type === 'songs') return [`${settings.wordChoices} song choices, ${settings.drawSeconds} s to play.`, 'the artist plays a grid keyboard (keys 0–b, a column per octave); listeners only set their volume.', 'titles are guessed without special characters; case and accents don’t matter.', settings.showLength ? 'guessers see how many letters the title has.' : 'the title length stays hidden.'];
  if (settings.type === 'werewolf') {
    const roles = rolesFor(settings.wolfRoles, 8);
    return [`nights last ${settings.nightSeconds} s, days (talk and vote) ${settings.daySeconds} s.`, `with 8 players: ${roleSummary(roles)}. the host's role list decides who is in play as players join.`,
      ...Object.values(ROLES).map((role) => `${role.icon} ${role.label}: ${role.about}`)];
  }
  const notes: string[] = [];
  const pattern = settings.pattern === 'texts' ? 'every round is writing.' : settings.pattern === 'sketches' ? `${settings.firstKind === 'text' ? 'a written prompt, then' : 'every round is'} drawing.` : `rounds take turns: ${settings.firstKind === 'text' ? 'write, draw, write…' : 'draw, write, draw…'}`;
  notes.push(pattern);
  if (settings.peekSeconds) notes.push(`from memory: what came before disappears after ${settings.peekSeconds} s.`);
  if (settings.blind) notes.push('blindfold: you never see your own strokes until the reveal.');
  if (settings.addOn === 'continue') notes.push('pile on: you draw on top of the drawing you got.');
  if (settings.addOn === 'gap') notes.push('fill the gap: a random part of the drawing you got is blanked out.');
  if (settings.animation) notes.push(`flipbook: each drawing is a frame, played ${Math.round(1000 / Math.max(1, settings.frameMs))} per second.`);
  if (settings.bookend) notes.push('bookends: the last round goes back to whoever started the stream.');
  if (settings.icebreaker) notes.push('icebreaker: the first round answers a question.');
  if (settings.teamSize !== 1) notes.push(settings.teamSize === 0 ? 'everyone is one team on one live canvas.' : `teams of ${settings.teamSize} share a live canvas and one seat.`);
  notes.push(settings.speed === 'host' ? 'no timer: the host ends each round.' : settings.speed === 'faster' ? 'rounds get shorter as the game goes on.' : settings.speed === 'slower' ? 'rounds get longer as the game goes on.' : 'every round has the same timer.');
  return notes;
}

