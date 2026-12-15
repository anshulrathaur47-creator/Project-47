/**
 * Tiny ordered LRU map. `get` refreshes recency; inserting past `capacity` evicts the least recently
 * used entries and calls `onEvict` for each (used to free canvases / close frames).
 */
export class LruMap<K, V> {
  private readonly m = new Map<K, V>();
  constructor(public capacity: number, private readonly onEvict?: (key: K, value: V) => void) {
    if (!(capacity >= 1)) throw new RangeError('LRU capacity must be >= 1');
  }
  get size(): number { return this.m.size; }
  has(k: K): boolean { return this.m.has(k); }
  /** Read and mark as most recently used. */
  get(k: K): V | undefined {
    const v = this.m.get(k);
    if (v !== undefined) { this.m.delete(k); this.m.set(k, v); }
    return v;
  }
  /** Read without touching recency. */
  peek(k: K): V | undefined { return this.m.get(k); }
  set(k: K, v: V): this {
    const old = this.m.get(k);
    if (old !== undefined) { this.m.delete(k); if (old !== v) this.onEvict?.(k, old); }
    this.m.set(k, v);
    while (this.m.size > this.capacity) {
      const first = this.m.keys().next().value as K;
      const fv = this.m.get(first) as V;
      this.m.delete(first);
      this.onEvict?.(first, fv);
    }
    return this;
  }
  delete(k: K): boolean {
    const v = this.m.get(k);
    if (v === undefined) return false;
    this.m.delete(k);
    this.onEvict?.(k, v);
    return true;
  }
  clear(): void { for (const [k, v] of this.m) this.onEvict?.(k, v); this.m.clear(); }
  values(): IterableIterator<V> { return this.m.values(); }
  entries(): IterableIterator<[K, V]> { return this.m.entries(); }
}
