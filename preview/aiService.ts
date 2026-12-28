// Preview-only: scripted replies built from the sample data. No network.
import { FinancialSummary } from '../src/types';
import { buildFinancialSummary } from '../src/logic/safeToSpend';
import { money } from '../src/logic/format';
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const QUESTIONS = ['How much can I spend today?', 'Am I spending too much on food?', 'Help me save for next month'];
let q = 0;
export async function transcribeAudio(_: string) { await wait(600); return QUESTIONS[q++ % QUESTIONS.length]; }
function answer(s: FinancialSummary, text: string) {
  if (/save|next month/i.test(text)) return [`Try keeping to ${money(s.safeToSpend * 0.85)} a day instead of ${money(s.safeToSpend)}.`, `Over ${s.daysRemaining} days that leaves you about ${money(s.safeToSpend * 0.15 * s.daysRemaining)} to carry into next month.`];
  if (/food|overspend/i.test(text)) return ["You're within budget.", `${s.topCategory} is your biggest cost so far, so cooking a few meals from your groceries would stretch your ${money(s.balance)} further.`];
  return [`You can safely spend ${money(s.safeToSpend)} today.`, `That keeps your ${money(s.balance)} going for the ${s.daysRemaining} days until your next allowance.`];
}
export async function getAIAdvice(text: string, _voice: boolean, onSentence: (s: string) => void) {
  const sentences = answer(await buildFinancialSummary(), text);
  for (const s of sentences) { await wait(700); onSentence(s); }
  return sentences.join(' ');
}
export function prepareAssistant(_voice: boolean) {}
export function closeAssistant() {}
export function resetAssistant() {}
let cut: (() => void) | null = null;
export function startSpeaking() {
  let queue = Promise.resolve();
  const stopped = new Promise<void>((r) => (cut = r));
  return { say: (t: string) => { queue = queue.then(() => wait(600 + t.length * 30)); }, done: () => Promise.race([queue, stopped]) };
}
export function stopSpeaking() { cut?.(); cut = null; }
