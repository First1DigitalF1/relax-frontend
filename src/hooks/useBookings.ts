import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/lib/api';
import type { BookingsFilterParams } from '@/src/types/api';
import type { BookingStatus } from '@/src/types/domain';

export function useBookings(params: BookingsFilterParams = {}) {
  return useQuery({
    queryKey: ['bookings', params],
    queryFn: () => api.getBookings(params),
  });
}

export function useUpdateBookingStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: BookingStatus }) =>
      api.updateBookingStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useBulkUpdateBookings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: BookingStatus }) =>
      api.bulkUpdateBookings(ids, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useUpdateBookingLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, locationSent }: { id: string; locationSent: boolean }) =>
      api.updateBookingLocation(id, locationSent),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}
