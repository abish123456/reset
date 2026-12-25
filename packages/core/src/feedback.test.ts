import { describe, expect, it } from 'vitest';
import { addNote, clockLabel, countUse, feedbackReport, isSyncedSetting, mergeFeedback, remindIn, sendDue } from './index';

const day = '2026-12-25';
const now = new Date('2026-12-25T10:00:00Z');
const fresh = () => mergeFeedback(null);
const meta = { app: '1.0.0', device: 'Android 16', parts: ['home', 'money', 'work'], message: '' };

describe('keeping what was said', () => {
  it('keeps the words with what the person was doing', () => {
    const s = addNote(fresh(), 'expense', '  too many taps ', day, now);
    expect(s.notes).toEqual([{ at: now.toISOString(), day, activity: 'expense', text: 'too many taps' }]);
  });

  it('keeps nothing when nothing is typed', () => {
    const s = fresh();
    expect(addNote(s, 'task', '   ', day, now)).toBe(s);
  });

  it('keeps words after the counts around them are dropped', () => {
    let s = addNote(countUse(fresh(), 'open:home', '2026-11-01'), 'task', 'old remark', '2026-11-01', new Date('2026-11-01T10:00:00Z'));
    s = countUse(s, 'open:home', day);
    expect(Object.keys(s.days)).toEqual([day]);
    expect(s.notes).toHaveLength(1);
    expect(feedbackReport(s, day, meta)).not.toContain('old remark');
  });

  it('stays on the device', () => expect(isSyncedSetting('feedback')).toBe(false));
});

describe('sending', () => {
  it('is offered a week after counting starts, then when asked to remind', () => {
    const s = countUse(fresh(), 'open:home', day);
    expect(sendDue(fresh(), day)).toBe(false);
    expect(sendDue(s, '2026-12-31')).toBe(false);
    expect(sendDue(s, '2027-01-01')).toBe(true);
    expect(sendDue(remindIn(s, '2027-01-01', 2), '2027-01-02')).toBe(false);
  });

  it('writes it in plain words', () => {
    let s = fresh();
    s = countUse(s, 'open:money', '2026-12-10'); // too old to count
    s = countUse(s, 'open:home', '2026-12-24');
    s = countUse(s, 'open:home', day);
    s = countUse(s, 'done:expense', day);
    s = addNote(s, 'expense', 'long list', day, now);
    expect(feedbackReport(s, day, { ...meta, message: ' Nice ' })).toBe([
      'RE:SET feedback · 19 Dec to 25 Dec', 'App 1.0.0 · Android 16',
      '', 'Message', 'Nice',
      '', 'What was said', `- While adding an expense (25 Dec, ${clockLabel(now.toISOString())}): long list`,
      '', 'Done this week', '- Adding an expense: 1',
      '', 'Opened this week', '- Home: 2',
      '', 'Not opened', 'Money, Work',
    ].join('\n'));
  });
});
