import { CURRENCY } from '../types';

// 1234.5 -> "GH₵1,234.50"
export function money(n: number): string {
  const [whole, pesewas] = Math.abs(n).toFixed(2).split('.');
  return `${n < 0 ? '−' : ''}${CURRENCY}${whole.replace(/\B(?=(\d{3})+$)/g, ',')}.${pesewas}`;
}
