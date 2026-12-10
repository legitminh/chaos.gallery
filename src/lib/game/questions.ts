/** Icebreaker: questions whose answer becomes the first prompt of a stream. */
export const QUESTIONS = [
  'what would your dream house have that no house has?',
  'what is the worst job you can imagine?',
  'what animal would you be for a day?',
  'what is the strangest thing you have eaten?',
  'what would you do with a free afternoon and no phone?',
  'what is a skill you wish you had?',
  'what would your superhero power be, and its downside?',
  'what is your most useless talent?',
  'what would you name a boat?',
  'what is the best snack at 2 am?',
  'what would you bring to a deserted island?',
  'what did you want to be when you were small?',
  'what is a weird habit of yours?',
  'what is the last thing that made you laugh out loud?',
  'what would your theme park ride be?',
  'what is your ideal weekend?',
  'what object in your room has a story?',
  'what would you invent if money were no problem?',
  'what is the most overrated food?',
  'what would your pet say about you?',
  'what is a hobby you tried once and gave up?',
  'what is your favourite smell?',
  'what would be in your museum?',
  'what would you do as ruler of the world for a day?',
  'what is your go-to karaoke disaster?',
  'what is the best gift you have received?',
  'where would you teleport right now?',
  'what would the title of your autobiography be?',
  'what holiday would you add to the calendar?',
  'what is a small thing that makes your day?',
  'what would your restaurant serve?',
  'what is the weirdest dream you remember?',
  'what would you do if you were invisible for an hour?',
  'what is your secret comfort show?',
  'what is a sport you would be terrible at?',
  'what would your alien disguise look like?',
  'what fictional place would you live in?',
  'what is the worst haircut you have had?',
  'what would you put in a time capsule?',
  'what is something you are weirdly good at?'
];

/** One question per seat, all different while they last. */
export function pickQuestions(count: number) {
  const pool = [...QUESTIONS];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return Array.from({ length: count }, (_, i) => pool[i % pool.length]);
}
