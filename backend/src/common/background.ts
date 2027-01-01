const pending = new Set<Promise<unknown>>();

/**
 * Work that carries on after the answer has gone out, like ringing staff phones. A hosted function is frozen as soon as
 * it has answered, so it waits for these first. An ordinary server needs no waiting.
 */
export function inBackground(work: Promise<unknown>): void {
  const tracked = work.catch(() => undefined).finally(() => pending.delete(tracked));
  pending.add(tracked);
}

export async function backgroundDone(): Promise<void> {
  while (pending.size > 0) await Promise.all(pending);
}
