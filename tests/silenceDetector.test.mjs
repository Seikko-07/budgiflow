import test from 'node:test';
import assert from 'node:assert';
import { createSilenceDetector } from '../src/logic/silenceDetector.ts';

// Feeds the detector one loudness reading every 100 ms, as the microphone does.
function run(loudnessAt, lengthMs = 40000) {
  const detect = createSilenceDetector(0);
  for (let t = 100; t <= lengthMs; t += 100) {
    const decision = detect(t, loudnessAt(t));
    if (decision !== 'keep-listening') return { decision, t };
  }
  return { decision: 'keep-listening', t: lengthMs };
}

// Speech between two times, with short gaps between words. Levels are in decibels.
const talk = (from, to, room, voice) => (t) =>
  (t > from && t < to && t % 700 < 550 ? voice : room) + Math.sin(t) * 2;

test('stops soon after speech in a quiet room', () => {
  const { decision, t } = run(talk(800, 4000, -58, -20));
  assert.equal(decision, 'finished');
  assert(t > 5000 && t < 6500, `stopped at ${t} ms`);
});

test('stops after speech in a noisy canteen', () => {
  const { decision, t } = run(talk(800, 5000, -32, -12));
  assert.equal(decision, 'finished');
  assert(t > 5000 && t < 10000, `stopped at ${t} ms`);
});

test('hears someone who starts talking at once', () => {
  const { decision, t } = run(talk(0, 3000, -55, -22));
  assert.equal(decision, 'finished');
  assert(t > 3000, `stopped at ${t} ms`);
});

test('hears a soft voice', () => assert.equal(run(talk(800, 4000, -65, -40)).decision, 'finished'));

test('gives up when nothing is said', () => assert.equal(run(() => -60).decision, 'heard-nothing'));

test('waits for a tap when the phone reports no loudness', () =>
  assert.equal(run(() => undefined, 20000).decision, 'keep-listening'));
