import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/lib/api';
import type { OrdersFilterParams } from '@/src/types/api';
import type { OrderDocument, OrderNote, OrderPayment, OrderStatus } from '@/src/types/domain';

export function useOrders(params: OrdersFilterParams = {}) {
  return useQuery({
    queryKey: ['orders', params],
    queryFn: () => api.getOrders(params),
  });
}

export function useOrderDetail(id: string | null) {
  return useQuery({
    queryKey: ['order', id],
    queryFn: () => (id ? api.getOrderById(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      api.updateOrderStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });
}

export function useRecordOrderPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, payment }: { orderId: string; payment: Omit<OrderPayment, 'id'> }) =>
      api.recordOrderPayment(orderId, payment),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useRescheduleOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      itemId,
      date,
      time,
      staffId,
    }: {
      orderId: string;
      itemId: string;
      date: string;
      time: string;
      staffId: string;
    }) => api.rescheduleOrderItem(orderId, itemId, { date, time, staffId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useUpdateOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      itemId,
      quantity,
      unitPrice,
      discount,
    }: {
      orderId: string;
      itemId: string;
      quantity: number;
      unitPrice: number;
      discount: number;
    }) => api.updateOrderItem(orderId, itemId, { quantity, unitPrice, discount }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useDuplicateOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, itemId }: { orderId: string; itemId: string }) =>
      api.duplicateOrderItem(orderId, itemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });
}

export function useRemoveOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, itemId }: { orderId: string; itemId: string }) =>
      api.removeOrderItem(orderId, itemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
    },
  });
}

export function useAddOrderNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      text,
      visibility,
    }: {
      orderId: string;
      text: string;
      visibility: OrderNote['visibility'];
    }) => api.addOrderNote(orderId, { text, visibility }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });
}

export function useDeleteOrderNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, noteId }: { orderId: string; noteId: string }) =>
      api.deleteOrderNote(orderId, noteId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });
}

export function useAddOrderDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      name,
      category,
      fileSizeLabel,
      previewDataUrl,
    }: {
      orderId: string;
      name: string;
      category: OrderDocument['category'];
      fileSizeLabel: string;
      previewDataUrl?: string;
    }) => api.addOrderDocument(orderId, { name, category, fileSizeLabel, previewDataUrl }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });
}

export function useDeleteOrderDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, docId }: { orderId: string; docId: string }) =>
      api.deleteOrderDocument(orderId, docId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });
}
