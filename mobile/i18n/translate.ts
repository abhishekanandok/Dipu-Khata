import { HINDI, NAMES } from './hindi';

/** Text the app saved in English, such as "Bill #DK-2612-0001", with its Hindi form. */
const SAVED_NOTES: Array<[RegExp, string]> = [
  [/^Bill (#\S+)/, 'बिल $1'],
  [/^Payment against (#\S+)/, 'बिल $1 का भुगतान'],
  [/^Payment Received/, 'पैसा मिला'],
  [/^Cancel Bill (#\S+)/, 'बिल $1 रद्द'],
  [/^Billed & Dispatched (#\S+)/, 'बिल $1 में बिका'],
  [/^Restored from cancelled Bill (#[^\s:]+)/, 'रद्द बिल $1 से वापस'],
  [/^Challan (#\S+) for Sale (#\S+)/, 'चालान $1, बिल $2'],
  [/^Inward Stock: Bill (#\S+) from /, 'माल आया: बिल $1, '],
  [/^Adjustment: /, 'सुधार: '],
];

/** An English phrase or stored code in the chosen language; anything unknown comes back unchanged. */
export function translate(text: string, hindi: boolean): string {
  const name = NAMES[text];
  if (name) return name[hindi ? 1 : 0];
  if (!hindi) return text;
  if (HINDI[text]) return HINDI[text];
  // "Quantity *" and "Driver:" use the entry for the words alone.
  const [, words, ending] = /^(.*?)( \*|:)$/.exec(text) ?? [];
  if (words && HINDI[words]) return HINDI[words] + ending;
  for (const [pattern, form] of SAVED_NOTES) {
    if (pattern.test(text)) {
      return text.replace(pattern, form).replace(/\b(CASH|UPI|BANK|CHEQUE)\b/g, (code) => NAMES[code][1]);
    }
  }
  return text;
}
