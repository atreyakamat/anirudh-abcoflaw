import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';

/** Parts of the CRM the practice can add when it wants them. */
export interface Extras {
  tasks: boolean;
  attendance: boolean;
}

export const useExtras = () =>
  useQuery<Extras>({ queryKey: ['extras'], queryFn: async () => (await api.extras.list()).data.data, staleTime: 60_000 });
