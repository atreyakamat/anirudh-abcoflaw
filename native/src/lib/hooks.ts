import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, type RequestOptions } from './api';

/** Reads a path from the API. The first word of the key is what `useSend` refreshes. */
export function useGet<T>(path: string, query?: RequestOptions['query'], enabled = true) {
  return useQuery({ queryKey: [path.split('/')[1], path, query ?? {}], queryFn: () => request<T>(path, { query }), enabled });
}

/** Sends a change, then refreshes everything on screen, because one change shows up in several lists. */
export function useSend<T = unknown>() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({ path, ...options }: RequestOptions & { path: string }) => request<T>(path, { method: 'POST', ...options }),
    onSuccess: () => queries.invalidateQueries(),
  });
}

/** Pull-to-refresh that spins only for the person's own pull, not for background loading. */
export function useRefresh(...queries: { refetch: () => Promise<unknown> }[]) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all(queries.map((query) => query.refetch()));
    setRefreshing(false);
  }, [queries]);
  return { refreshing, onRefresh: () => void onRefresh() };
}
