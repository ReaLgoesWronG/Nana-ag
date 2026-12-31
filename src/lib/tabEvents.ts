type Listener = () => void;

const listeners = new Map<string, Set<Listener>>();

/** Notify listeners when the user taps the tab that is already active (e.g. Home -> scroll to top). */
export function emitTabReselect(routeName: string): void {
  const set = listeners.get(routeName);
  if (!set) return;
  set.forEach((fn) => fn());
}

export function subscribeTabReselect(routeName: string, listener: Listener): () => void {
  let set = listeners.get(routeName);
  if (!set) {
    set = new Set();
    listeners.set(routeName, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}
