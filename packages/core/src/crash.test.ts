import { describe, expect, it } from 'vitest';
import { addCrash, cleanError, feedbackReport, mergeFeedback, problemReport, type CrashNote } from './index';

const day = '2026-12-25';
const now = new Date('2026-12-25T10:00:00Z');
const one = (message: string, screen = 'money', closed = false) => ({ message, screen, closed });

describe('cleaning an error', () => {
  it('keeps the name of the part of the program that failed', () => {
    expect(cleanError(new TypeError("Cannot read property 'title' of undefined"))).toBe("TypeError: Cannot read property 'title' of undefined");
  });

  it('takes out quoted text, which may be something typed', () => {
    expect(cleanError(new Error('No such task "Call the bank"'))).toBe('No such task "…"');
    expect(cleanError("can't save 'Gym fees' for now")).toBe('can\'t save "…" for now');
    expect(cleanError("Cannot read property 'Call the bank' of null")).toBe('Cannot read property "…" of null');
  });

  it('takes out addresses, long numbers and everything after the first line', () => {
    expect(cleanError('Failed for someone@example.com at https://x.test/a?b=1 id 987654\nrent 500'))
      .toBe('Failed for (email) at (address) id #');
  });

  it('reads errors that are plain objects, and says so when there is nothing to read', () => {
    expect(cleanError({ message: 'Network request failed' })).toBe('Network request failed');
    expect(cleanError(undefined)).toBe('Unknown problem');
  });

  it('cuts a long one short', () => expect(cleanError('x'.repeat(900))).toHaveLength(200));
});

describe('keeping errors', () => {
  it('counts a repeat and remembers that the app closed', () => {
    let list = addCrash([], one('Boom', 'money', true), day, now);
    list = addCrash(list, one('Boom'), day, new Date('2026-12-25T11:00:00Z'));
    expect(list).toEqual([{ message: 'Boom', screen: 'money', closed: true, day, at: '2026-12-25T11:00:00.000Z', count: 2 }]);
  });

  it('drops old ones and keeps only the last twenty', () => {
    let list: CrashNote[] = addCrash([], one('old'), '2026-11-01', new Date('2026-11-01T10:00:00Z'));
    for (let i = 0; i < 25; i++) list = addCrash(list, one(`e${i}`), day, now);
    expect(list).toHaveLength(20);
    expect(list.map((c) => c.message)).not.toContain('old');
    expect(list[19]?.message).toBe('e24');
  });
});

describe('sending them', () => {
  const list = addCrash([], one('Boom', 'money', true), day, now);
  const meta = { app: '1.0.0', device: 'Android 16' };

  it('is part of the feedback', () => {
    const report = feedbackReport(mergeFeedback(null), day, { ...meta, parts: [], message: '', problems: list });
    expect(report).toMatch(/Problems the app noticed\n- Boom \(Money · 25 Dec, .+ · the app closed\)/);
  });

  it('leaves the part out when there are none', () => {
    expect(feedbackReport(mergeFeedback(null), day, { ...meta, parts: [], message: '' })).not.toContain('Problems');
  });

  it('can be sent on its own', () => {
    const report = problemReport(list, day, meta);
    expect(report).toContain('RE:SET problem · 25 Dec');
    expect(report).toContain('- Boom (Money');
  });
});
