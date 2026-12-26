/**
 * Playlists for "guess the song" (the word banks of guess the word). Titles are what guessers type:
 * letters (any script), digits and spaces only; case and accents don't matter.
 */
import type { Text } from '@legitminh/keyflow';

export interface Song { title: string; composer?: string }
export type PlaylistId = 'classical';
export const PLAYLISTS: { id: PlaylistId; label: Text; songs: Song[] }[] = [
  {
    id: 'classical', label: { en: 'top classical (demo)', vi: 'nhạc cổ điển nổi tiếng (bản thử)', zh: '热门古典乐（演示）', 'zh-Hant': '熱門古典樂（示範）' }, songs: [
      { title: 'Fur Elise', composer: 'Ludwig van Beethoven' },
      { title: 'Moonlight Sonata', composer: 'Ludwig van Beethoven' },
      { title: 'Ode to Joy', composer: 'Ludwig van Beethoven' },
      { title: 'Symphony No 5', composer: 'Ludwig van Beethoven' },
      { title: 'Canon in D', composer: 'Johann Pachelbel' },
      { title: 'Eine kleine Nachtmusik', composer: 'Wolfgang Amadeus Mozart' },
      { title: 'Rondo alla Turca', composer: 'Wolfgang Amadeus Mozart' },
      { title: 'Clair de Lune', composer: 'Claude Debussy' },
      { title: 'Four Seasons', composer: 'Antonio Vivaldi' },
      { title: 'Hall of the Mountain King', composer: 'Edvard Grieg' },
      { title: 'Swan Lake', composer: 'Pyotr Ilyich Tchaikovsky' },
      { title: 'Dance of the Sugar Plum Fairy', composer: 'Pyotr Ilyich Tchaikovsky' },
      { title: '1812 Overture', composer: 'Pyotr Ilyich Tchaikovsky' },
      { title: 'Ride of the Valkyries', composer: 'Richard Wagner' },
      { title: 'Blue Danube', composer: 'Johann Strauss II' },
      { title: 'Toccata and Fugue in D minor', composer: 'Johann Sebastian Bach' },
      { title: 'Air on the G String', composer: 'Johann Sebastian Bach' },
      { title: 'Ave Maria', composer: 'Franz Schubert' },
      { title: 'Gymnopedie No 1', composer: 'Erik Satie' },
      { title: 'William Tell Overture', composer: 'Gioachino Rossini' },
      { title: 'Bolero', composer: 'Maurice Ravel' },
      { title: 'Habanera', composer: 'Georges Bizet' },
      { title: 'Flight of the Bumblebee', composer: 'Nikolai Rimsky-Korsakov' },
      { title: 'Hungarian Dance No 5', composer: 'Johannes Brahms' },
      { title: 'Wedding March', composer: 'Felix Mendelssohn' }
    ]
  }
];

export const playlistOf = (id: string) => PLAYLISTS.find((list) => list.id === id) ?? PLAYLISTS[0];

/** A title as it is played: special characters dropped, letters (any script), digits and single spaces kept. */
export function cleanTitle(text: string) {
  return text.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

/** The composer of a title in a playlist, if it is one of its songs. */
export function composerOf(playlist: string, title: string) {
  return playlistOf(playlist).songs.find((song) => song.title === title)?.composer;
}
