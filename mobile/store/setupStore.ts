import { create } from 'zustand';
import type { HeapKey } from '../constants/materials';
import type { Language } from '../i18n/copy';

export interface CustomMaterial {
  name: string;
  defaultUnit: string;
}

interface SetupState {
  language: Language;
  shop: { name: string; mobile: string; address: string; gstin: string; upiId: string };
  picked: HeapKey[];
  custom: CustomMaterial[];
  set: (part: Partial<Omit<SetupState, 'set'>>) => void;
}

/** Answers given during the first setup. Nothing is saved until the last step. */
export const useSetupStore = create<SetupState>((set) => ({
  language: 'en',
  shop: { name: '', mobile: '', address: '', gstin: '', upiId: '' },
  picked: ['balu', 'gitti', 'char', 'cement'],
  custom: [],
  set: (part) => set(part),
}));
