// ---------------------------------------------------------------------------
// VOICE CONVERSATION – listen, transcribe, answer, speak, then listen again.
// ---------------------------------------------------------------------------
// The whole conversation is one async loop, so only one step can ever be
// running. Starting or ending a conversation changes `turnId`, which makes any
// older loop stop at its next step.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { listen, ListenSession } from '../services/recorder';
import { closeAssistant, prepareAssistant, startSpeaking, stopSpeaking, transcribeAudio } from '../services/aiService';

export type VoicePhase = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking';

export type Ask = (question: string, onSentence: (sentence: string) => void) => Promise<string>;

export function useVoiceConversation(ask: Ask) {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [heard, setHeard] = useState('');
  const [reply, setReply] = useState('');
  const [notice, setNotice] = useState('');
  const level = useRef(new Animated.Value(0)).current; // microphone loudness, 0–1

  const turnId = useRef(0);
  const session = useRef<ListenSession | null>(null);
  const askRef = useRef(ask);
  askRef.current = ask;

  const end = useCallback(() => {
    turnId.current += 1;
    session.current?.cancel();
    session.current = null;
    stopSpeaking();
    closeAssistant();
    setPhase('idle');
  }, []);

  const start = useCallback(async () => {
    const previous = session.current;
    end();
    const id = turnId.current;
    const isCurrent = () => turnId.current === id;
    setNotice('');

    try {
      // Only one recording can be open at a time, so let the last one close.
      await previous?.result.catch(() => {});

      while (isCurrent()) {
        setPhase('listening');
        prepareAssistant(true); // connect while the student is talking
        const current = listen((value) => {
          Animated.timing(level, { toValue: value, duration: 90, useNativeDriver: true }).start();
        });
        session.current = current;
        const uri = await current.result;
        if (!isCurrent()) return;
        session.current = null;

        if (uri) setPhase('transcribing');
        const question = uri ? await transcribeAudio(uri) : '';
        if (!isCurrent()) return;
        if (!question) {
          setNotice("I didn't hear anything. Tap the button and try again.");
          break;
        }

        setHeard(question);
        setReply('');
        setPhase('thinking');

        // Speak each sentence as it arrives instead of waiting for the whole answer.
        const speaker = startSpeaking();
        const answer = await askRef.current(question, (sentence) => {
          if (!isCurrent()) return;
          setReply((soFar) => `${soFar} ${sentence}`.trim());
          setPhase('speaking');
          speaker.say(sentence);
        });
        if (!isCurrent()) return;

        setReply(answer);
        await speaker.done();
      }
    } catch (e) {
      if (!isCurrent()) return;
      console.warn('Voice conversation stopped:', e);
      setNotice(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    }
    if (isCurrent()) setPhase('idle');
  }, [end, level]);

  /** The main button: finish talking, interrupt the reply, or start again. */
  const press = useCallback(() => {
    if (phase === 'listening') session.current?.finish();
    else if (phase === 'speaking') {
      // The loop then listens again. Hanging up also ends an unfinished answer.
      stopSpeaking();
      closeAssistant();
    }
    else if (phase === 'idle') start();
  }, [phase, start]);

  useEffect(() => end, [end]);

  return { phase, heard, reply, notice, level, start, end, press };
}
