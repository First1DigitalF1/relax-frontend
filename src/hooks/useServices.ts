import { useQuery } from '@tanstack/react-query';
import { api } from '@/src/lib/api';

export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: () => api.getServices(),
  });
}

export function usePackages() {
  return useQuery({
    queryKey: ['packages'],
    queryFn: () => api.getPackages(),
  });
}
