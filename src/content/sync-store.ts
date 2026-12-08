export type SyncState = {
  running: boolean;
  count: number;
  celebration: number | null;
};

let state: SyncState = { running: false, count: 0, celebration: null };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSyncSnapshot(): SyncState {
  return state;
}

export function setSyncState(patch: Partial<SyncState>): void {
  state = { ...state, ...patch };
  emit();
}

export function celebrate(count: number): void {
  setSyncState({ celebration: count, running: false, count });
}

export function dismissCelebration(): void {
  setSyncState({ celebration: null });
}

export function resetAfterClear(): void {
  state = { running: false, count: 0, celebration: null };
  emit();
}

