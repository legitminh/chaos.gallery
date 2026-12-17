/**
 * The player's place in a lobby, kept so a closed or reloaded page can take it back while matchmaking
 * still holds it (see GRACE_MS in worker/src/index.ts). Not player data: the names stay clear of `isPlayerKey`.
 */
export interface Seat { code: string; id: string; key: string }

const SEAT_KEY = 'lobby-seat:chaos-gallery';
/** This tab's seat first (a reload); the browser's last one covers a tab that was closed and opened again. */
const stores = () => [() => sessionStorage, () => localStorage];
let release: (() => void) | undefined;

function read(store: () => Storage): Seat | undefined {
  try {
    const seat = JSON.parse(store().getItem(SEAT_KEY) ?? 'null') as Partial<Seat> | null;
    return seat && typeof seat.code === 'string' && typeof seat.id === 'string' && typeof seat.key === 'string' ? seat as Seat : undefined;
  } catch { return undefined; }
}

/** Held by the tab that sits here, and let go by the browser when that tab goes away. */
async function claim(id: string): Promise<boolean> {
  if (!navigator.locks) return true;
  return await new Promise<boolean>((resolve) => {
    void navigator.locks.request(`chaos-gallery-seat:${id}`, { ifAvailable: true }, (lock) => {
      resolve(!!lock);
      return lock ? new Promise<void>((done) => { release?.(); release = done; }) : undefined;
    }).catch(() => resolve(true));
  });
}

export function saveSeat(seat: Seat) {
  for (const store of stores()) { try { store().setItem(SEAT_KEY, JSON.stringify(seat)); } catch { /* unavailable */ } }
  void claim(seat.id);
}

/** A seat to take back, unless another tab is sitting in it. */
export async function takeSeat(): Promise<Seat | undefined> {
  for (const store of stores()) { const seat = read(store); if (seat && await claim(seat.id)) return seat; }
  return undefined;
}

/** Forget a seat (the player left, or it is gone). Another tab's seat is kept. */
export function clearSeat(id: string) {
  for (const store of stores()) { try { if (read(store)?.id === id) store().removeItem(SEAT_KEY); } catch { /* unavailable */ } }
  release?.(); release = undefined;
}
