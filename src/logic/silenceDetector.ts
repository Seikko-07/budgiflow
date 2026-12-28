// ---------------------------------------------------------------------------
// SILENCE DETECTOR – decides when the student has finished talking.
// ---------------------------------------------------------------------------
// The microphone reports a loudness level in dBFS (0 = loudest, -160 = silent).
// A fixed "this is speech" level fails in noisy places, so we keep an estimate
// of the background noise and treat anything clearly above it as speech.
// Pure logic with no device calls, so it is easy to test.
// ---------------------------------------------------------------------------
export type ListenDecision = 'keep-listening' | 'finished' | 'heard-nothing';

const SPEECH_MARGIN_DB = 12; // speech must be this much louder than the room
const QUIETEST_SPEECH_DB = -48; // anything below this is never speech
const STARTING_NOISE_DB = -45;
const NOISE_RISE_DB_PER_SEC = 1.5; // lets the estimate adapt to a noisy room
const PAUSE_AFTER_SPEECH_MS = 1300;
const NO_SPEECH_MS = 7000;
const MAX_LENGTH_MS = 30000;

export function createSilenceDetector(startedAt: number) {
  let noise = STARTING_NOISE_DB;
  let lastUpdate = startedAt;
  let lastSpeech = startedAt;
  let hasSpoken = false;

  return function update(now: number, level: number | undefined): ListenDecision {
    if (now - startedAt > MAX_LENGTH_MS) return 'finished';
    // Some devices do not report loudness. The user then taps to finish.
    if (level === undefined) return 'keep-listening';

    const elapsedSec = (now - lastUpdate) / 1000;
    lastUpdate = now;
    noise = Math.min(level, noise + NOISE_RISE_DB_PER_SEC * elapsedSec);

    if (level > Math.max(noise + SPEECH_MARGIN_DB, QUIETEST_SPEECH_DB)) {
      hasSpoken = true;
      lastSpeech = now;
    }

    const quietFor = now - lastSpeech;
    if (hasSpoken && quietFor > PAUSE_AFTER_SPEECH_MS) return 'finished';
    if (!hasSpoken && quietFor > NO_SPEECH_MS) return 'heard-nothing';
    return 'keep-listening';
  };
}
