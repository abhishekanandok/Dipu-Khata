export type HeapKey = 'balu' | 'gitti' | 'char' | 'cement' | 'sariya' | 'eent';

interface CatalogItem {
  key: HeapKey;
  name: string;
  hindiName: string;
  categoryName: string;
  defaultUnit: string;
  /** Low-stock level given to a new shop; it can be changed later. */
  minimumStockAlert: number;
  /** Stock at which the heap in the yard looks half full. */
  half: number;
  match: RegExp;
}

export const CATALOG: CatalogItem[] = [
  { key: 'balu', name: 'Balu', hindiName: 'बालू', categoryName: 'Balu', defaultUnit: 'CFT', minimumStockAlert: 200, half: 900, match: /balu|sand|बालू|रेत/i },
  { key: 'gitti', name: 'Gitti', hindiName: 'गिट्टी', categoryName: 'Gitti', defaultUnit: 'CFT', minimumStockAlert: 200, half: 700, match: /gitti|aggregate|gravel|गिट्टी/i },
  { key: 'char', name: 'Char', hindiName: 'छर', categoryName: 'Char', defaultUnit: 'CFT', minimumStockAlert: 200, half: 400, match: /\bchar\b|chharr?i?|dust|छर/i },
  { key: 'cement', name: 'Cement', hindiName: 'सीमेंट', categoryName: 'Cement', defaultUnit: 'BAG', minimumStockAlert: 50, half: 180, match: /cement|सीमेंट/i },
  { key: 'sariya', name: 'Sariya', hindiName: 'सरिया', categoryName: 'Steel', defaultUnit: 'KG', minimumStockAlert: 500, half: 2000, match: /sariya|saria|steel|tmt|rod|सरिया/i },
  { key: 'eent', name: 'Eent', hindiName: 'ईंट', categoryName: 'Bricks', defaultUnit: 'PIECE', minimumStockAlert: 1000, half: 4000, match: /eent|int\b|brick|ईंट/i },
];

/** Which heap in the yard stands for this material, if any. Its category is the surest sign. */
export const heapOf = (m: { name: string; hindiName?: string; categoryName?: string }) =>
  CATALOG.find((c) => c.categoryName === m.categoryName) ??
  CATALOG.find((c) => c.match.test(`${m.name} ${m.hindiName ?? ''}`));

/** How tall a heap stands for a stock level: nothing at zero, then ever slower up to full. */
export const heapScale = (stock: number, half: number) =>
  stock <= 0 ? 0 : 0.42 + 0.72 * (stock / (stock + half));
