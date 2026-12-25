import qrcode from 'qrcode-generator';

export const UPI_ID = /^[a-z0-9._-]{2,256}@[a-z][a-z0-9.-]{1,63}$/i;

interface Payee {
  name: string;
  upiId?: string;
}

/** The link inside a payment QR. Any UPI app opens it with the shop, and the amount if given, filled in. */
export function upiLink(shop: Payee, paise = 0, note = ''): string {
  const parts = [`pa=${shop.upiId}`, `pn=${encodeURIComponent(shop.name)}`];
  if (paise > 0) parts.push(`am=${(paise / 100).toFixed(2)}`);
  parts.push('cu=INR');
  if (note) parts.push(`tn=${encodeURIComponent(note)}`);
  return `upi://pay?${parts.join('&')}`;
}

/** A QR code as an SVG path on a `size` x `size` grid, with the empty border that scanners need. */
export function qrPath(text: string): { size: number; path: string } {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const border = 4;
  const count = code.getModuleCount();
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) path += `M${col + border} ${row + border}h1v1h-1z`;
    }
  }
  return { size: count + border * 2, path };
}

/**
 * What to ask for on a bill. Money received in the khata without naming a bill leaves the bill itself
 * open, so never ask for more than the customer owes in all.
 */
export const billAmountToCollect = (sale: any): number =>
  sale.isCancelled ? 0 : Math.max(0, Math.min(sale.balanceDue, sale.customerId?.currentBalance ?? sale.balanceDue));
