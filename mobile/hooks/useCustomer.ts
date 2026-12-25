import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';

/** The chosen customer, read by id so it stays chosen when the search list changes or is cut short. */
export function useCustomer(id: string) {
  return useQuery({
    queryKey: ['customer-record', id],
    queryFn: () => api.getCustomerById(id),
    enabled: !!id,
  }).data;
}
