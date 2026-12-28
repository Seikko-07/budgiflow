// One icon per spending category. Icons tell categories apart, so colour doesn't have to.
import { Feather } from '@expo/vector-icons';
import { TransactionType } from '../types';

interface CategoryLook {
  name: string;
  icon: keyof typeof Feather.glyphMap;
}

export const CATEGORIES: CategoryLook[] = [
  { name: 'Food', icon: 'coffee' },
  { name: 'Transport', icon: 'navigation' },
  { name: 'Data', icon: 'wifi' },
  { name: 'School Materials', icon: 'book-open' },
  { name: 'Other', icon: 'tag' },
];

const INCOME: CategoryLook = {
  name: 'Income',
  icon: 'arrow-down-left',
};

export function categoryLook(name: string | null, type: TransactionType = 'expense'): CategoryLook {
  if (type === 'income') return INCOME;
  return CATEGORIES.find((c) => c.name === name) ?? CATEGORIES[CATEGORIES.length - 1];
}
