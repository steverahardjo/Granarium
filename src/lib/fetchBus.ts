type Listener = (active: number) => void;

let active = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener(active);
}

export const fetchBus = {
  get active(): number {
    return active;
  },

  start(): void {
    active += 1;
    emit();
  },

  done(): void {
    if (active > 0) active -= 1;
    emit();
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
