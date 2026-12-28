// ---------------------------------------------------------------------------
// MICROPHONE RECORDER
// ---------------------------------------------------------------------------
// listen() records one spoken question. It resolves when the student stops
// talking, when finish() is called, or with null when nothing was said or
// cancel() was called.
// ---------------------------------------------------------------------------
import { Audio } from 'expo-av';
import { createSilenceDetector } from '../logic/silenceDetector';

export interface ListenSession {
  /** File address of the recording, or null if there is nothing to send. */
  result: Promise<string | null>;
  finish: () => void;
  cancel: () => void;
}

const RECORDING_OPTIONS: Audio.RecordingOptions = {
  ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
  android: {
    ...Audio.RecordingOptionsPresets.HIGH_QUALITY.android,
    numberOfChannels: 1,
    bitRate: 64000,
  },
  ios: {
    ...Audio.RecordingOptionsPresets.HIGH_QUALITY.ios,
    numberOfChannels: 1,
    bitRate: 64000,
  },
  isMeteringEnabled: true,
};

export function listen(onLevel: (level: number) => void): ListenSession {
  let end: (keep: boolean) => void = () => {};
  const ended = new Promise<boolean>((resolve) => {
    end = resolve;
  });

  async function record(): Promise<string | null> {
    const permission = await Audio.requestPermissionsAsync();
    if (!permission.granted) {
      throw new Error(
        "BudgiFlow can't use your microphone. Allow it in your phone's settings, then try again."
      );
    }

    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });

    const recording = new Audio.Recording();
    let detect: ReturnType<typeof createSilenceDetector> | null = null;
    recording.setProgressUpdateInterval(100);
    recording.setOnRecordingStatusUpdate((status) => {
      if (!status.isRecording) return;
      const now = Date.now();
      // Start timing at the first update, once the microphone is really open.
      if (!detect) detect = createSilenceDetector(now);
      if (status.metering !== undefined) {
        onLevel(Math.min(1, Math.max(0, (status.metering + 60) / 50)));
      }
      const decision = detect(now, status.metering);
      if (decision === 'finished') end(true);
      if (decision === 'heard-nothing') end(false);
    });

    try {
      await recording.prepareToRecordAsync(RECORDING_OPTIONS);
      await recording.startAsync();
      const keep = await ended;
      return keep ? await stop(recording) : (await stop(recording), null);
    } catch (e) {
      await stop(recording).catch(() => {});
      throw e;
    } finally {
      onLevel(0);
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
    }
  }

  return { result: record(), finish: () => end(true), cancel: () => end(false) };
}

async function stop(recording: Audio.Recording): Promise<string | null> {
  await recording.stopAndUnloadAsync();
  return recording.getURI();
}
