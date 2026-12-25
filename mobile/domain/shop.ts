import { z } from 'zod';
import type { Db } from '../database/types';
import { createMaterial } from './materials';
import { fromRow, now, optionalText, parse } from './shared';
import { UPI_ID } from './upi';

export interface ShopProfile {
  name: string;
  mobile?: string;
  address?: string;
  gstin?: string;
  /** Money paid by QR goes to this UPI ID. */
  upiId?: string;
  language: 'en' | 'hi';
}

const shopSchema = z.object({
  name: z.string().trim().min(2, 'Enter your shop name'),
  mobile: optionalText.refine((v) => !v || /^[+\d][\d\s-]{9,}$/.test(v), 'Enter a 10-digit mobile number'),
  address: optionalText,
  gstin: optionalText
    .transform((v) => v?.toUpperCase())
    .refine((v) => !v || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v), 'GSTIN should be 15 letters and numbers, like 10ABCDE1234F1Z5'),
  upiId: optionalText.refine((v) => !v || UPI_ID.test(v), 'UPI ID should look like name@bank'),
  language: z.enum(['en', 'hi']).default('en'),
});

export async function getShop(db: Db): Promise<ShopProfile | null> {
  const row = await db.get('SELECT * FROM shop_profile WHERE id = 1');
  if (!row) return null;
  const { id, updatedAt, ...shop } = fromRow(row);
  return shop;
}

export async function saveShop(db: Db, data: unknown): Promise<ShopProfile> {
  const input = parse(shopSchema, data);
  await db.run(
    `INSERT INTO shop_profile (id, name, mobile, address, gstin, upiId, language, updatedAt) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, mobile = excluded.mobile, address = excluded.address,
       gstin = excluded.gstin, upiId = excluded.upiId, language = excluded.language, updatedAt = excluded.updatedAt`,
    [input.name, input.mobile ?? null, input.address ?? null, input.gstin ?? null, input.upiId ?? null, input.language, now()]
  );
  return (await getShop(db))!;
}

/** Checks the details without saving them, for the first setup. */
export const checkShop = (data: unknown): ShopProfile => parse(shopSchema, data);

/** First setup: the shop and what it sells are saved together, or not at all. */
export async function setUpShop(db: Db, shop: unknown, materials: unknown[]): Promise<ShopProfile> {
  const saved = await saveShop(db, shop);
  for (const material of materials) await createMaterial(db, material);
  return saved;
}
