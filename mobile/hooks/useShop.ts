import { useQuery } from '@tanstack/react-query';
import type { ShopProfile } from '../domain/shop';
import { api } from '../services/api';

export const shopQuery = { queryKey: ['shop'], queryFn: api.getShop };

/** The shop's own details. Set before any screen behind the first setup can open. */
export const useShop = (): ShopProfile | null | undefined => useQuery(shopQuery).data;
