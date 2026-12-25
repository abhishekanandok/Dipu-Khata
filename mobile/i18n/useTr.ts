import React from 'react';
import { translate } from './translate';
import { useLanguage } from './useCopy';

/**
 * Gives `tr`, which shows an English phrase in the shop's language. Phrases and codes are listed in
 * hindi.ts; anything not listed, such as a customer's name, comes back unchanged.
 */
export function useTr() {
  const hindi = useLanguage() === 'hi';
  return React.useMemo(() => {
    const tr = (text?: string | null, values?: Record<string, string | number>) =>
      translate(text ?? '', hindi).replace(/\{(\w+)\}/g, (all, key) => String(values?.[key] ?? all));
    return Object.assign(tr, {
      hindi,
      locale: hindi ? 'hi-IN' : 'en-IN',
      /** A material by its Hindi name when it has one. */
      material: (m?: { name?: string; hindiName?: string | null } | null) =>
        (hindi && m?.hindiName) || translate(m?.name ?? '', hindi),
    });
  }, [hindi]);
}

export type Tr = ReturnType<typeof useTr>;
