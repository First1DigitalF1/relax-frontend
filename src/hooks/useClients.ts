import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/lib/api';
import type { ClientsFilterParams } from '@/src/types/api';
import type { ClientDocument, ClientNote, ClientTag } from '@/src/types/domain';

export function useClients(params: ClientsFilterParams = {}) {
  return useQuery({
    queryKey: ['clients', params],
    queryFn: () => api.getClients(params),
  });
}

export function useClientDetail(id: string | null) {
  return useQuery({
    queryKey: ['client', id],
    queryFn: () => (id ? api.getClientById(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      firstName: string;
      lastName: string;
      phone: string;
      email?: string;
      type: 'INDIVIDUAL' | 'VIP_GROUP';
      tags: ClientTag[];
      isSaudi: boolean;
      cityId: string;
      address: string;
      notes?: string;
    }) => api.createClient(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

export function useImportClients() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      rows: Array<{
        fullName: string;
        phone: string;
        email?: string;
        cityName?: string;
        address?: string;
        notes?: string;
      }>
    ) => api.importClients(rows),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

export function useAddClientNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      clientId,
      text,
      visibility,
    }: {
      clientId: string;
      text: string;
      visibility: ClientNote['visibility'];
    }) => api.addClientNote(clientId, { text, visibility }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      void queryClient.invalidateQueries({ queryKey: ['client'] });
    },
  });
}

export function useDeleteClientNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, noteId }: { clientId: string; noteId: string }) =>
      api.deleteClientNote(clientId, noteId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      void queryClient.invalidateQueries({ queryKey: ['client'] });
    },
  });
}

export function useAddClientDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      clientId,
      name,
      category,
      fileSizeLabel,
      previewDataUrl,
    }: {
      clientId: string;
      name: string;
      category: ClientDocument['category'];
      fileSizeLabel: string;
      previewDataUrl?: string;
    }) => api.addClientDocument(clientId, { name, category, fileSizeLabel, previewDataUrl }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      void queryClient.invalidateQueries({ queryKey: ['client'] });
    },
  });
}

export function useDeleteClientDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, docId }: { clientId: string; docId: string }) =>
      api.deleteClientDocument(clientId, docId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      void queryClient.invalidateQueries({ queryKey: ['client'] });
    },
  });
}
