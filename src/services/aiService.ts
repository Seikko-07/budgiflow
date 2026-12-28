// ---------------------------------------------------------------------------
// AI INTEGRATION LAYER (Deepgram, https://console.deepgram.com/)
// ---------------------------------------------------------------------------
// transcribeAudio  speech to text   Nova-3
// getAIAdvice      the assistant    Voice Agent API with GPT-4o mini
// speak            text to speech   Aura-2 Thalia, played with expo-av
//
// Every function throws an Error whose message can be shown to the student.
//
// PRIVACY: records are stored only on the device, but each question sends the
// AI a budget summary, the student's profile answers and up to 25 recent
// transactions (with notes) so it can answer properly.
// ---------------------------------------------------------------------------
import { ASSISTANT_NAME } from '../assistant';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import Constants from 'expo-constants';
import { CURRENCY, FinancialSummary } from '../types';
import { getUserProfile, getTransactions } from '../database/db';
import { buildFinancialSummary } from '../logic/safeToSpend';

// ── API Keys ─────────────────────────────────────────────────────────────────
// Falls back to app.config.js extra.deepgramApiKey so production APK builds work.
// trim() because a pasted key often brings a space or line break with it.
const DEEPGRAM_API_KEY: string = (
  (process.env.EXPO_PUBLIC_DEEPGRAM_API_KEY as string | undefined) ||
  (Constants.expoConfig?.extra?.deepgramApiKey as string | undefined) ||
  ''
).trim();

// ── Endpoints ─────────────────────────────────────────────────────────────────
const DEEPGRAM_STT_URL = 'https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&language=en';
const DEEPGRAM_AGENT_URL = 'wss://agent.deepgram.com/v1/agent/converse';
const DEEPGRAM_TTS_URL = 'https://api.deepgram.com/v1/speak?model=aura-2-thalia-en';

// ── Errors the student can act on ─────────────────────────────────────────────
const OFFLINE = `Can't reach ${ASSISTANT_NAME}. Check your internet connection and try again.`;

function requireKey(): void {
  if (!DEEPGRAM_API_KEY) {
    throw new Error(`${ASSISTANT_NAME} has no Deepgram API key yet. Add EXPO_PUBLIC_DEEPGRAM_API_KEY to .env and restart the app.`);
  }
}

function messageForStatus(status: number): string {
  if (status === 401 || status === 403) return 'Deepgram rejected the API key. Create a new key and update your .env file.';
  if (status === 402) return 'Your Deepgram credit has run out.';
  if (status === 429) return 'Too many requests at once. Wait a moment and try again.';
  return `${ASSISTANT_NAME} had a problem (error ${status}). Please try again.`;
}

// ── System prompt ─────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are ${ASSISTANT_NAME}, the assistant in the BudgiFlow app: a friendly, warm, and highly personalized AI budgeting assistant for a Ghanaian university student.
Your mission is to help the student manage their money better by actively analyzing the financial context they provide:
- Proactively reference their current Safe-to-Spend limit, total income, total expenses, balance, and recent transaction history.
- Check their student profile (name, allowance source, frequency, spending style, and habits) to give tailored suggestions.
- If they are overspending or have high expenses in a certain category, offer practical, non-judgmental advice on how to adjust (e.g. cutting down on Food or Data if those are high).
- Keep replies practical, encouraging, and warm.
- Keep replies concise (2-4 sentences) so they are easy to read.
- Always talk about money in ${CURRENCY} (Ghana Cedis). Write out "Ghana Cedis" in full when mentioning amounts rather than abbreviations like "GH" or "GHS".
- You are NOT a licensed financial advisor and must never claim to be one.`;

// ── Helpers ───────────────────────────────────────────────────────────────────
function summaryToText(s: FinancialSummary): string {
  return [
    `Total income: ${CURRENCY} ${s.totalIncome.toFixed(2)}`,
    `Total expenses: ${CURRENCY} ${s.totalExpenses.toFixed(2)}`,
    `Current balance: ${CURRENCY} ${s.balance.toFixed(2)}`,
    `Top spending category: ${s.topCategory}`,
    `Safe-to-spend per day: ${CURRENCY} ${s.safeToSpend.toFixed(2)}`,
    `Days until next income: ${s.daysRemaining}`,
  ].join('\n');
}

function transactionsToText(transactions: any[]): string {
  if (!transactions || transactions.length === 0) {
    return 'No transactions recorded yet.';
  }
  // Include up to the 25 most recent transactions as context for detailed questions
  return transactions
    .slice(0, 25)
    .map(t => `- [${t.date}] ${t.type.toUpperCase()}: ${CURRENCY} ${t.amount.toFixed(2)} | Category: ${t.category || 'N/A'}${t.note ? ` (${t.note})` : ''}`)
    .join('\n');
}

// ── Chat: Deepgram Voice Agent ────────────────────────────────────────────────
// Connecting takes about as long as answering, so we connect while the student
// is still typing or talking, and keep the line open between questions. Deepgram
// charges for connected time, so a quiet line is closed.
const IDLE_CLOSE_MS = 60000;
const ANSWER_TIMEOUT_MS = 25000;
const KEEP_ALIVE_MS = 5000;

type HistoryItem = { type: 'History'; role: 'user' | 'assistant'; content: string };
let history: HistoryItem[] = []; // lets the assistant follow "and next week?"

interface Line {
  prompt: string;
  voice: boolean;
  closed: boolean;
  ask: (question: string, onSentence: (sentence: string) => void) => Promise<string>;
  close: () => void;
}
let line: Line | null = null;

async function buildPrompt(voice: boolean): Promise<string> {
  const [summary, profile, transactions] = await Promise.all([buildFinancialSummary(), getUserProfile(), getTransactions()]);
  let prompt = SYSTEM_PROMPT;
  if (profile.isOnboarded) {
    prompt += `\n\nStudent Profile:\n- Name: ${profile.username}\n- Allowance Source: ${profile.allowanceSource}\n- Allowance Frequency: ${profile.allowanceFrequency}\n- Spending Style: ${profile.spendingStyle}\n- Spending Habits: ${profile.spendingDescription}`;
  }
  if (voice) {
    prompt += `\n\n[CRITICAL RULE] You are ${ASSISTANT_NAME}, the real-time Voice Agent for BudgiFlow. You must ONLY answer questions directly related to the BudgiFlow app, the student's personal budget, or helping them manage their money. If the user asks about anything else (e.g. general knowledge, history, code, etc.), you must politely decline and state that you are only programmed to help them with budgeting and student finances. Answer in 1-2 short sentences and put the answer itself first. Write out "Ghana Cedis" in full when mentioning amounts so the speech agent pronounces it correctly.`;
  }
  return `${prompt}\n\nHere is the student's current financial summary:\n${summaryToText(summary)}\n\nRecent Transactions:\n${transactionsToText(transactions)}`;
}

function openLine(prompt: string, voice: boolean): Line {
  const ws = new WebSocket(DEEPGRAM_AGENT_URL, ['token', DEEPGRAM_API_KEY]);
  let idle: ReturnType<typeof setTimeout> | undefined;
  let answering: { sentences: string[]; onSentence: (s: string) => void; finish: (error?: string) => void } | null = null;
  let failure = '';

  let markReady = () => {};
  const ready = new Promise<void>((resolve) => {
    markReady = resolve; // also called on failure; `failure` then says why
  });

  const restartIdle = () => {
    clearTimeout(idle);
    idle = setTimeout(() => self.close(), IDLE_CLOSE_MS);
  };
  const keepAlive = setInterval(() => {
    if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'KeepAlive' }));
  }, KEEP_ALIVE_MS);

  const shut = (reason: string) => {
    if (self.closed) return;
    self.closed = true;
    failure = reason;
    clearTimeout(idle);
    clearInterval(keepAlive);
    if (line === self) line = null;
    ws.close();
    markReady();
    answering?.finish(reason);
  };

  const self: Line = {
    prompt,
    voice,
    closed: false,
    close: () => shut(`${ASSISTANT_NAME} did not answer. Please try again.`),
    ask(question, onSentence) {
      clearTimeout(idle);
      return new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => shut(`${ASSISTANT_NAME} took too long to answer. Please try again.`), ANSWER_TIMEOUT_MS);
        const sentences: string[] = [];
        answering = {
          sentences,
          onSentence,
          finish(error) {
            answering = null;
            clearTimeout(timer);
            if (!self.closed) restartIdle();
            // Part of an answer is better than an error.
            const reply = sentences.join(' ').trim();
            if (reply) resolve(reply);
            else reject(new Error(error ?? `${ASSISTANT_NAME} did not answer. Please try again.`));
          },
        };
        ready.then(() => {
          if (self.closed) answering?.finish(failure);
          else ws.send(JSON.stringify({ type: 'InjectUserMessage', content: question }));
        });
      });
    },
  };

  ws.onopen = () => {
    ws.send(
      JSON.stringify({
        type: 'Settings',
        audio: {
          input: { encoding: 'linear16', sample_rate: 16000 },
          // The agent always sends audio too. speak() makes a better copy, so ask
          // for the smallest one: it is a sixth of the data on a slow connection.
          output: { encoding: 'mulaw', sample_rate: 8000, container: 'none' },
        },
        agent: {
          ...(history.length > 0 && { context: { messages: history } }),
          listen: { provider: { type: 'deepgram', model: 'nova-3' } },
          think: { provider: { type: 'open_ai', model: 'gpt-4o-mini' }, prompt },
          speak: { provider: { type: 'deepgram', model: 'aura-2-thalia-en' } },
        },
      })
    );
  };

  ws.onmessage = (event) => {
    if (typeof event.data !== 'string') return; // audio we don't need here
    const msg = JSON.parse(event.data);
    switch (msg.type) {
      case 'SettingsApplied':
        markReady(); // Deepgram rejects questions sent before this message arrives.
        break;
      case 'ConversationText':
        if (msg.role === 'assistant' && answering && msg.content?.trim()) {
          answering.sentences.push(msg.content.trim());
          answering.onSentence(msg.content.trim());
        }
        break;
      case 'AgentAudioDone':
        if (answering?.sentences.length) answering.finish();
        break;
      case 'InjectionRefused':
      case 'Error':
        console.warn('Deepgram agent error:', msg);
        shut(`${ASSISTANT_NAME} had a problem answering. Please try again.`);
        break;
    }
  };

  ws.onerror = (event) => {
    const status = /\b(4\d\d)\b/.exec((event as { message?: string }).message ?? '');
    shut(status ? messageForStatus(Number(status[1])) : OFFLINE);
  };
  ws.onclose = () => self.close();

  restartIdle();
  return self;
}

// Reuses the open line, unless the student's records changed since it was opened.
async function getLine(voice: boolean): Promise<Line> {
  requireKey();
  const prompt = await buildPrompt(voice);
  if (line && !line.closed && line.voice === voice && line.prompt === prompt) return line;
  line?.close();
  line = openLine(prompt, voice);
  return line;
}

/** Connects ahead of the question. Problems are reported when the question is asked. */
export function prepareAssistant(voice: boolean): void {
  getLine(voice).catch(() => {});
}

/** Hangs up, for example when the student interrupts or closes the voice screen. */
export function closeAssistant(): void {
  line?.close();
}

/** Forgets the conversation, so a new user doesn't inherit it. */
export function resetAssistant(): void {
  history = [];
  closeAssistant();
}

/** Asks a question. `onSentence` runs as each sentence arrives; resolves with the whole answer. */
export async function getAIAdvice(
  question: string,
  voice: boolean,
  onSentence: (sentence: string) => void
): Promise<string> {
  const reply = await (await getLine(voice)).ask(question, onSentence);
  history = [
    ...history,
    { type: 'History' as const, role: 'user' as const, content: question },
    { type: 'History' as const, role: 'assistant' as const, content: reply },
  ].slice(-8);
  return reply;
}

// ── STT: Deepgram Nova-3 ──────────────────────────────────────────────────────
// Takes a local recording and returns the words in it ('' if none were heard).
// Deepgram expects the audio file itself as the request body, not a form.
export async function transcribeAudio(audioUri: string): Promise<string> {
  requireKey();
  const { status, body } = await sendRecording(audioUri).catch(() => {
    throw new Error(OFFLINE);
  });
  if (status !== 200) {
    console.warn('Deepgram transcription error:', status, body);
    throw new Error(messageForStatus(status));
  }
  return (JSON.parse(body).results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '').trim();
}

async function sendRecording(uri: string): Promise<{ status: number; body: string }> {
  const Authorization = `Token ${DEEPGRAM_API_KEY}`;
  if (Platform.OS === 'web') {
    const audio = await (await fetch(uri)).blob();
    const res = await fetch(DEEPGRAM_STT_URL, {
      method: 'POST',
      headers: { Authorization, 'Content-Type': audio.type || 'audio/webm' },
      body: audio,
    });
    return { status: res.status, body: await res.text() };
  }
  return FileSystem.uploadAsync(DEEPGRAM_STT_URL, uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: { Authorization, 'Content-Type': 'audio/mp4' },
  });
}

// ── TTS: Deepgram Aura ────────────────────────────────────────────────────────
export interface Speaker {
  /** Adds a sentence. It is fetched straight away and played after the ones before it. */
  say: (sentence: string) => void;
  /** Resolves when everything has been said, or stopSpeaking() is called. */
  done: () => Promise<void>;
}

interface Turn {
  stopped: boolean;
  onStop: () => void;
}
let current: Turn | null = null;

/** Starts a spoken reply. A sentence Deepgram can't deliver is read by the phone's own voice. */
export function startSpeaking(): Speaker {
  stopSpeaking();
  const turn: Turn = { stopped: false, onStop: () => {} };
  current = turn;

  let queue: Promise<void> = Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
    playThroughEarpieceAndroid: false,
  }).catch(() => {});

  return {
    say(sentence) {
      const spoken = toSpoken(sentence);
      if (!spoken || turn.stopped) return;
      const clip = fetchClip(spoken);
      clip.catch(() => {}); // handled below, when its turn comes
      queue = queue.then(async () => {
        try {
          const ready = await clip;
          await playClip(ready, turn);
        } catch (e) {
          if (turn.stopped) return;
          console.warn("Deepgram voice failed, using the phone's voice:", e);
          await speakWithPhone(spoken, turn);
        }
      });
      queue.catch(() => {}); // done() reports it
    },
    done: () => queue,
  };
}

export function stopSpeaking(): void {
  if (!current) return;
  current.stopped = true;
  current.onStop();
  current = null;
}

function toSpoken(text: string): string {
  return text
    .replace(/GH[₵¢S]\s*([\d,.]*\d)/gi, '$1 Ghana Cedis')
    .replace(/GH[₵¢S]/gi, 'Ghana Cedis')
    .replace(/[*_#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1900); // Deepgram accepts up to 2,000 characters
}

interface Clip {
  sound: Audio.Sound;
  uri: string;
}

async function fetchClip(spoken: string): Promise<Clip> {
  requireKey();
  const res = await fetch(DEEPGRAM_TTS_URL, {
    method: 'POST',
    headers: { Authorization: `Token ${DEEPGRAM_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: spoken }),
  }).catch(() => {
    throw new Error(OFFLINE);
  });
  if (!res.ok) throw new Error(messageForStatus(res.status));
  const uri = await saveAudio(await res.arrayBuffer());
  const { sound } = await Audio.Sound.createAsync({ uri }, { volume: 1, isMuted: false });
  return { sound, uri };
}

async function playClip({ sound, uri }: Clip, turn: Turn): Promise<void> {
  let silent: ReturnType<typeof setTimeout> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      turn.onStop = resolve;
      if (turn.stopped) return resolve();
      silent = setTimeout(() => reject(new Error('The sound did not start.')), 4000);
      sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) {
          if (status.error) reject(new Error(status.error));
          return;
        }
        if (status.isPlaying && status.positionMillis > 0) clearTimeout(silent);
        if (status.didJustFinish) resolve();
      });
      sound.playAsync().catch(reject);
    });
  } finally {
    clearTimeout(silent);
    await sound.unloadAsync().catch(() => {});
    if (Platform.OS !== 'web') await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
}

function speakWithPhone(spoken: string, turn: Turn): Promise<void> {
  return new Promise((resolve, reject) => {
    turn.onStop = () => {
      Speech.stop();
      resolve();
    };
    Speech.speak(spoken, {
      language: 'en',
      onDone: () => resolve(),
      onStopped: () => resolve(),
      onError: () => reject(new Error(`${ASSISTANT_NAME} can't speak on this phone, but you can read the answer.`)),
    });
  });
}

async function saveAudio(data: ArrayBuffer): Promise<string> {
  if (Platform.OS === 'web') return URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }));
  const bytes = new Uint8Array(data);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const path = `${FileSystem.cacheDirectory}reply_${Date.now()}.mp3`;
  await FileSystem.writeAsStringAsync(path, btoa(binary), { encoding: FileSystem.EncodingType.Base64 });
  return path;
}
