import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { MissionText, type Situation } from '../src/logic/missionText';

const C = CONFIG.missionText;
const STILL: Situation = { acting: false, danger: false };
const GOING: Situation = { acting: true, danger: false };
const FIGHT: Situation = { acting: true, danger: true };
const run = (m: MissionText, seconds: number, now: Situation) => {
  for (let t = 0; t < seconds; t += 0.05) m.step(0.05, now);
};

describe('words in a mission', () => {
  it('the brief stays while you stand and goes the moment you act', () => {
    const m = new MissionText(C, 'Get in. Get out.');
    run(m, 2, STILL);
    expect(m.briefOpen).toBe(true);
    m.step(0.05, GOING);
    expect(m.briefOpen).toBe(false);
  });

  it('the brief goes by itself in the end', () => {
    const m = new MissionText(C, 'x'.repeat(100));
    run(m, C.briefBase + 100 * C.briefPerChar + 0.2, STILL);
    expect(m.briefOpen).toBe(false);
  });

  it('nobody talks over the brief, or straight after it', () => {
    const m = new MissionText(C, 'Brief');
    m.say({ text: 'Hello' });
    run(m, 1, STILL);
    expect(m.current).toBeNull();
    run(m, C.breath - 0.2, GOING);
    expect(m.current).toBeNull();
    run(m, 0.5, GOING);
    expect(m.current?.text).toBe('Hello');
  });

  it('one line at a time, with a gap', () => {
    const m = new MissionText(C, '');
    m.say({ text: 'One' }, { text: 'Two' });
    m.step(0.05, GOING);
    expect(m.current?.text).toBe('One');
    run(m, C.lineBase + 3 * C.linePerChar + 0.1, GOING);
    expect(m.current).toBeNull();
    run(m, C.gap + 0.1, GOING);
    expect(m.current?.text).toBe('Two');
  });

  it('small talk stops for a fight, and waits; what is urgent does not', () => {
    const m = new MissionText(C, '');
    m.say({ text: 'Nice evening' }, { text: 'Nice moon' });
    m.step(0.05, GOING);
    run(m, 0.1, FIGHT);
    expect(m.current).toBeNull();
    m.say({ text: 'Behind you!', urgent: true });
    run(m, C.gap + 0.1, FIGHT);
    expect(m.current?.text).toBe('Behind you!');
    run(m, 5, FIGHT);
    expect(m.current).toBeNull();
    run(m, 0.2, GOING);
    expect(m.current?.text).toBe('Nice moon');
  });

  it('a line nobody had time for ends up in the notes, not on screen', () => {
    const m = new MissionText(C, '');
    m.say({ text: 'Old news' });
    run(m, C.stale + 0.2, FIGHT);
    run(m, 2, GOING);
    expect(m.current).toBeNull();
    expect(m.log.map((l) => l.text)).toEqual(['Old news']);
  });

  it('the notes keep the last few lines', () => {
    const m = new MissionText(C, '');
    for (let i = 0; i < C.keep + 3; i++) m.say({ text: `${i}`, urgent: true });
    run(m, (C.keep + 3) * 3.2, GOING);
    expect(m.log).toHaveLength(C.keep);
    expect(m.log[C.keep - 1].text).toBe(`${C.keep + 2}`);
  });
});
