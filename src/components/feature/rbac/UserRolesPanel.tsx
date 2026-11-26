import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { useCities } from '@/src/hooks/useCities';
import { useToast } from '@/src/hooks/useToast';
import { rbacApi, roleBranchRule, type RoleAssignment } from '@/src/lib/realApi';
import { fmtDate, rbacErrorMessage } from './rbacUtils';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const ALL = '__ALL__';

/** Validation of the "add role" form, same rules as the server. */
export function assignFormError(roleKey: string | undefined, branchId: string | null): string | null {
  if (!roleKey) return 'اختاري الدور.';
  const rule = roleBranchRule(roleKey);
  if (rule === 'required' && !branchId) return 'اختاري الفرع لدور مدير الفرع.';
  if (rule === 'forbidden' && branchId) return 'لا يمكن تقييد مدير النظام بفرع.';
  return null;
}

/**
 * W2-F4 (real API only): role assignments of one ADMIN account (GET/POST/PATCH/DELETE /users/:userId/roles).
 * Without any assignment the account is a full administrator (as before RBAC).
 */
export function UserRolesPanel({ userId }: { userId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['user-roles', userId], queryFn: () => rbacApi.userRoles(userId), retry: false });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<RoleAssignment | null>(null);
  const [removing, setRemoving] = useState<RoleAssignment | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['user-roles', userId] });
  const remove = useMutation({
    mutationFn: (a: RoleAssignment) => rbacApi.remove(userId, a.id),
    onSuccess: async () => { toast.success('تم حذف الدور.'); setRemoving(null); await refresh(); },
    onError: (e) => { toast.error(rbacErrorMessage(e)); setRemoving(null); },
  });

  if (query.isLoading) return <LoadingState title="جارٍ تحميل أدوار الحساب" />;
  if (query.isError) return <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />;
  const data = query.data!;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {data.legacyFullAccess
          ? <p className="text-[13px] text-[#5A3F4B]">لا توجد أدوار مُسندة: هذا الحساب يملك كل الصلاحيات (مدير نظام).</p>
          : <p className="text-[13px] text-[#5A3F4B]">صلاحيات الحساب هي مجموع صلاحيات أدواره.</p>}
        <Button variant="primary" size="sm" onClick={() => setAdding(true)}>إضافة دور</Button>
      </div>
      {data.assignments.length === 0 ? (
        <EmptyState title="لا توجد أدوار" description="أضيفي دوراً لتقييد صلاحيات هذا الحساب." />
      ) : (
        <Card variant="list" padding="none">
          <ul className="divide-y divide-[#F3E8EC]">
            {data.assignments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
                <span className="font-bold text-[#2B151F]">{a.roleNameAr}</span>
                <Badge variant={a.branchId ? 'info' : 'neutral'}>{a.branchNameAr ?? 'كل الفروع'}</Badge>
                <span className="text-[#8E717D]">أُسند {fmtDate(a.createdAt)}</span>
                <span className="ms-auto flex gap-2">
                  {roleBranchRule(a.roleKey) !== 'forbidden' && (
                    <Button variant="link" size="sm" onClick={() => setEditing(a)}>تعديل الفرع</Button>
                  )}
                  <Button variant="link" size="sm" onClick={() => setRemoving(a)}>حذف الدور</Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {adding && <AssignRoleModal userId={userId} onClose={() => setAdding(false)} onDone={async () => { setAdding(false); await refresh(); }} />}
      {editing && <EditBranchModal userId={userId} assignment={editing} onClose={() => setEditing(null)} onDone={async () => { setEditing(null); await refresh(); }} />}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove.mutate(removing)}
        loading={remove.isPending}
        variant="danger"
        title="حذف الدور"
        message={removing ? `حذف دور «${removing.roleNameAr}»${removing.branchNameAr ? ` (${removing.branchNameAr})` : ''} من هذا الحساب؟` : ''}
        confirmLabel="حذف الدور"
      />
    </div>
  );
}

function BranchSelect({ value, onChange, allowAll }: { value: string | null; onChange: (v: string | null) => void; allowAll: boolean }) {
  const { data } = useCities();
  const branches = data?.branches ?? [];
  return (
    <Select
      label="الفرع"
      value={value ?? (allowAll ? ALL : '')}
      onChange={(v) => onChange(v === ALL || v === '' ? null : v)}
      placeholder="اختاري الفرع"
      options={[...(allowAll ? [{ value: ALL, label: 'كل الفروع' }] : []), ...branches.map((b) => ({ value: b.id, label: b.nameAr }))]}
    />
  );
}

function AssignRoleModal({ userId, onClose, onDone }: { userId: string; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const roles = useQuery({ queryKey: ['rbac-roles'], queryFn: rbacApi.roles });
  const [roleId, setRoleId] = useState('');
  const [branchId, setBranchId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const roleKey = roles.data?.find((r) => r.id === roleId)?.key;
  const formError = assignFormError(roleKey, branchId);
  const rule = roleKey ? roleBranchRule(roleKey) : 'optional';
  const save = useMutation({
    mutationFn: () => rbacApi.assign(userId, { roleId, ...(branchId ? { branchId } : {}) }),
    onSuccess: async () => { toast.success('تم تعيين الدور.'); await onDone(); },
    onError: (e) => setError(rbacErrorMessage(e)),
  });
  return (
    <Modal open onClose={onClose} title="إضافة دور" size="sm"
      footer={<div className="flex gap-2 justify-end">
        <Button variant="secondary" onClick={onClose}>إلغاء</Button>
        <Button variant="primary" disabled={Boolean(formError)} loading={save.isPending} onClick={() => { setError(''); save.mutate(); }}>إضافة</Button>
      </div>}>
      <div className="space-y-3">
        <Select label="الدور" value={roleId} placeholder="اختاري الدور" onChange={(v) => { setRoleId(v); if (roleBranchRule(roles.data?.find((r) => r.id === v)?.key ?? '') === 'forbidden') setBranchId(null); }}
          options={(roles.data ?? []).map((r) => ({ value: r.id, label: r.nameAr }))} />
        {rule !== 'forbidden' && <BranchSelect value={branchId} onChange={setBranchId} allowAll={rule !== 'required'} />}
        {rule === 'required' && !branchId && <p className="text-[12px] text-[#8E717D]">دور مدير الفرع يتطلب اختيار فرع.</p>}
        {(error || (roleKey && formError)) && <p role="alert" className="text-[13px] text-[#B4232C]">{error || formError}</p>}
      </div>
    </Modal>
  );
}

function EditBranchModal({ userId, assignment, onClose, onDone }: { userId: string; assignment: RoleAssignment; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [branchId, setBranchId] = useState<string | null>(assignment.branchId);
  const [error, setError] = useState('');
  const rule = roleBranchRule(assignment.roleKey);
  const formError = assignFormError(assignment.roleKey, branchId);
  const save = useMutation({
    mutationFn: () => rbacApi.updateBranch(userId, assignment.id, branchId),
    onSuccess: async () => { toast.success('تم تحديث الفرع.'); await onDone(); },
    onError: (e) => setError(rbacErrorMessage(e)),
  });
  return (
    <Modal open onClose={onClose} title={`تعديل فرع دور «${assignment.roleNameAr}»`} size="sm"
      footer={<div className="flex gap-2 justify-end">
        <Button variant="secondary" onClick={onClose}>إلغاء</Button>
        <Button variant="primary" disabled={Boolean(formError) || branchId === assignment.branchId} loading={save.isPending} onClick={() => { setError(''); save.mutate(); }}>حفظ</Button>
      </div>}>
      <div className="space-y-3">
        <BranchSelect value={branchId} onChange={setBranchId} allowAll={rule !== 'required'} />
        {(error || formError) && <p role="alert" className="text-[13px] text-[#B4232C]">{error || formError}</p>}
      </div>
    </Modal>
  );
}
