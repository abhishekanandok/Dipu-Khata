import { useShop } from '../hooks/useShop';
import { useSetupStore } from '../store/setupStore';
import { COPY, type Copy, type Language } from './copy';

/** The shop's saved language, or the one just picked while setting up. */
export function useLanguage(): Language {
  const picked = useSetupStore((s) => s.language);
  return useShop()?.language ?? picked;
}

export const useCopy = (): Copy => COPY[useLanguage()];
