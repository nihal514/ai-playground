export function appendDelta(existing: string, incoming: string, maxOverlap = 80): string {
  if (!incoming) return existing;
  if (!existing) return incoming;

  const tail = existing.slice(-maxOverlap);
  const max = Math.min(tail.length, incoming.length);
  let overlap = 0;
  for (let k = max; k > 0; k--) {
    if (tail.endsWith(incoming.slice(0, k))) { overlap = k; break; }
  }
  return existing + incoming.slice(overlap);
}
