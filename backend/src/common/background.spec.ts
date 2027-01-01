import { backgroundDone, inBackground } from './background.js';

describe('background work', () => {
  it('is waited for, including work that it starts itself, and a failure does not spread', async () => {
    const done: string[] = [];
    const later = (name: string, then?: () => void) => new Promise<void>((resolve) => setTimeout(() => { done.push(name); then?.(); resolve(); }, 5));
    inBackground(Promise.reject(new Error('phone service is down')));
    inBackground(later('first', () => inBackground(later('second'))));
    await backgroundDone();
    expect(done).toEqual(['first', 'second']);
  });
});
