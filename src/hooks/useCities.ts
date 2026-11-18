import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type BranchInput, type CityInput } from '@/src/lib/api';

const CITIES_KEY = ['cities-branches'];

export function useCities() {
  return useQuery({
    queryKey: CITIES_KEY,
    queryFn: () => api.getCitiesAndBranches(),
  });
}

export function useToggleBranchActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.toggleBranchActive(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CITIES_KEY });
    },
  });
}

/** Creates a city when `id` is undefined, otherwise updates it. */
export function useSaveCity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: CityInput }) =>
      id ? api.updateCity(id, input) : api.createCity(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CITIES_KEY });
    },
  });
}

/** Creates a branch when `id` is undefined, otherwise updates it. */
export function useSaveBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: BranchInput }) =>
      id ? api.updateBranch(id, input) : api.createBranch(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CITIES_KEY });
    },
  });
}
