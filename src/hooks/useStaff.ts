import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/lib/api';

export function useStaff() {
  return useQuery({
    queryKey: ['staff'],
    queryFn: () => api.getStaff(),
  });
}

export function useDrivers() {
  return useQuery({
    queryKey: ['drivers'],
    queryFn: () => api.getDrivers(),
  });
}

export function useToggleStaffActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.toggleStaffActive(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
  });
}

export function useCreateStaffMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      email: string;
      phone: string;
      branchId: string;
      specialty: string;
      bio?: string;
      commissionRate: number;
      workingDays: string[];
      shiftStart: string;
      shiftEnd: string;
      serviceIds: string[];
      hasAccount: boolean;
      active: boolean;
    }) => api.createStaffMember(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      void queryClient.invalidateQueries({ queryKey: ['cities'] });
    },
  });
}

export function useUpdateStaffMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...payload
    }: {
      id: string;
      branchId?: string;
      serviceIds?: string[];
      hasAccount?: boolean;
      active?: boolean;
    }) => api.updateStaffMember(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
    },
  });
}
