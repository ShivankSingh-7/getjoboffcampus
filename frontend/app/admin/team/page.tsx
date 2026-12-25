'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyRound,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AuthProvider';
import { isOwner } from '@/lib/permissions';
import type { AdminPermission, PermissionDefinition } from '@/lib/types';
import { Button, Input } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';
import { formatDateIST, formatRelativeDate } from '@/lib/format';

interface TeamMember {
  id: string;
  displayName: string;
  email: string;
  role: 'OWNER' | 'ADMIN';
  permissions: AdminPermission[];
  isActive: boolean;
  suspendedAt: string | null;
  suspendedReason: string;
  lastLoginAt: string | null;
  createdAt: string;
  activeSessions: number;
  publishingActivity: {
    jobsCreated: number;
    resourcesCreated: number;
  };
}

export default function OwnerTeamPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [permDefs, setPermDefs] = useState<PermissionDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  // Create Admin Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPerms, setNewPerms] = useState<AdminPermission[]>([]);
  const [creating, setCreating] = useState(false);

  // Edit Admin / Permissions Modal
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPerms, setEditPerms] = useState<AdminPermission[]>([]);
  const [editPassword, setEditPassword] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{
      members: TeamMember[];
      permissionDefinitions: PermissionDefinition[];
    }>('/admin/owner/team');
    if (res.status === 403) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    if (res.ok && res.data) {
      setMembers(res.data.members);
      setPermDefs(res.data.permissionDefinitions);
      if (newPerms.length === 0) {
        setNewPerms(res.data.permissionDefinitions.map((d) => d.key));
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  if (!isOwner(user) || forbidden) {
    return (
      <div className="rounded-[12px] border border-red-200 bg-red-50 p-6 text-sm text-danger flex items-center gap-3">
        <ShieldAlert className="h-5 w-5 shrink-0" />
        <div>
          <p className="font-bold">Owner access required (HTTP 403)</p>
          <p className="mt-0.5">Only the site Owner can manage admin accounts and permissions.</p>
        </div>
      </div>
    );
  }

  const togglePerm = (
    list: AdminPermission[],
    setList: React.Dispatch<React.SetStateAction<AdminPermission[]>>,
    key: AdminPermission
  ) => {
    setList((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    const res = await apiFetch('/admin/owner/team', {
      method: 'POST',
      body: JSON.stringify({
        displayName: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        permissions: newPerms,
      }),
    });
    setCreating(false);
    if (!res.ok) {
      showToast(res.error?.message || 'Could not create admin account.', 'error');
      return;
    }
    showToast('Admin account created.', 'success');
    setCreateOpen(false);
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setNewPerms(permDefs.map((p) => p.key));
    void loadTeam();
  };

  const openEdit = (m: TeamMember) => {
    setEditing(m);
    setEditName(m.displayName);
    setEditEmail(m.email);
    setEditPerms([...m.permissions]);
    setEditPassword('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    const payload: Record<string, unknown> = {
      displayName: editName.trim(),
      email: editEmail.trim(),
      ...(editing.role === 'ADMIN' ? { permissions: editPerms } : {}),
      ...(editPassword.trim() ? { newPassword: editPassword.trim() } : {}),
    };
    const res = await apiFetch(`/admin/owner/team/${editing.id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setSavingEdit(false);
    if (!res.ok) {
      showToast(res.error?.message || 'Failed to update admin.', 'error');
      return;
    }
    showToast('Admin account updated.', 'success');
    setEditing(null);
    void loadTeam();
  };

  const handleSuspendToggle = async (m: TeamMember) => {
    const suspending = m.isActive;
    const confirmed = window.confirm(
      suspending
        ? `Suspend "${m.displayName}" (${m.email})? All active sessions will be revoked immediately.`
        : `Reactivate "${m.displayName}" (${m.email})?`
    );
    if (!confirmed) return;

    const reason = suspending
      ? window.prompt('Optional reason for suspension:', '') || undefined
      : undefined;

    const res = await apiFetch(`/admin/owner/team/${m.id}/suspend`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended: suspending, reason }),
    });
    if (!res.ok) {
      showToast(res.error?.message || 'Action failed.', 'error');
      return;
    }
    showToast(suspending ? 'Admin suspended and sessions revoked.' : 'Admin reactivated.', 'success');
    void loadTeam();
  };

  const handleRevokeSessions = async (m: TeamMember) => {
    if (!window.confirm(`Revoke all active sessions for "${m.displayName}"? They must sign in again immediately.`)) {
      return;
    }
    const res = await apiFetch(`/admin/owner/team/${m.id}/revoke-sessions`, {
      method: 'POST',
    });
    if (!res.ok) {
      showToast(res.error?.message || 'Failed to revoke sessions.', 'error');
      return;
    }
    showToast('All active sessions revoked.', 'success');
    void loadTeam();
  };

  const handleRemove = async (m: TeamMember) => {
    if (
      !window.confirm(
        `Permanently remove admin "${m.displayName}" (${m.email})?\n\nTheir previously published jobs, resources, and companies will be preserved.`
      )
    ) {
      return;
    }
    const res = await apiFetch(`/admin/owner/team/${m.id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      showToast(res.error?.message || 'Failed to remove admin.', 'error');
      return;
    }
    showToast('Admin removed. All previously published content was preserved.', 'success');
    void loadTeam();
  };

  const groupedDefs = ['Content', 'Operations', 'Growth'].map((group) => ({
    group,
    items: permDefs.filter((p) => p.group === group),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy">Team Management</h1>
          <p className="mt-1 text-sm text-muted">
            Owner-exclusive control over admin accounts, granular permissions, and active sessions.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Create Admin
        </Button>
      </div>

      <div className="rounded-[12px] border border-border bg-surface overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[880px]">
          <thead className="bg-canvas text-xs uppercase text-muted border-b border-border">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Role &amp; Status</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3">Activity</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  Loading team members...
                </td>
              </tr>
            ) : (
              members.map((m) => (
                <tr key={m.id} className="hover:bg-canvas/50 align-top">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-navy">{m.displayName}</div>
                    <div className="text-xs text-muted">{m.email}</div>
                    <div className="mt-1 text-[11px] text-muted">
                      Active sessions: <strong className="text-navy">{m.activeSessions}</strong>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 space-y-1.5">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          m.role === 'OWNER'
                            ? 'bg-amber-50 text-warning border border-amber-200'
                            : 'bg-primary-soft text-primary border border-blue-200'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {m.role}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          m.isActive
                            ? 'bg-green-50 text-success'
                            : 'bg-red-50 text-danger'
                        }`}
                      >
                        {m.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {m.role === 'OWNER' ? (
                      <span className="text-xs font-medium text-warning">
                        Unrestricted Owner access
                      </span>
                    ) : (
                      <div className="text-xs text-navy">
                        <strong>{m.permissions.length}</strong> / {permDefs.length} enabled
                        <div className="mt-1 flex flex-wrap gap-1 max-w-[240px]">
                          {m.permissions.map((p) => (
                            <span
                              key={p}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-700"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted">
                    <div>{m.publishingActivity.jobsCreated} job(s)</div>
                    <div>{m.publishingActivity.resourcesCreated} resource(s)</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted">
                    {m.lastLoginAt ? (
                      <>
                        <div>{formatRelativeDate(m.lastLoginAt)}</div>
                        <div className="text-[11px]">{formatDateIST(m.lastLoginAt)}</div>
                      </>
                    ) : (
                      'Never'
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openEdit(m)}>
                        Edit
                      </Button>
                      <button
                        type="button"
                        onClick={() => void handleRevokeSessions(m)}
                        title="Revoke active sessions"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] border border-border bg-surface px-2.5 text-xs font-medium text-navy hover:bg-slate-50 cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                      </button>
                      {m.role === 'ADMIN' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleSuspendToggle(m)}
                            title={m.isActive ? 'Suspend account' : 'Reactivate account'}
                            className={`inline-flex min-h-[36px] items-center gap-1 rounded-[8px] border px-2.5 text-xs font-semibold cursor-pointer ${
                              m.isActive
                                ? 'border-amber-200 bg-amber-50 text-warning hover:bg-amber-100'
                                : 'border-green-200 bg-green-50 text-success hover:bg-green-100'
                            }`}
                          >
                            {m.isActive ? (
                              <UserX className="h-3.5 w-3.5" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemove(m)}
                            title="Remove admin account"
                            className="inline-flex min-h-[36px] items-center rounded-[8px] border border-red-200 bg-red-50 px-2.5 text-danger hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Admin Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Admin Account"
        description="Assign individual permissions using toggles below. Admins cannot escalate roles or access Owner controls."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <Input
            label="Full Name *"
            required
            minLength={2}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Input
            label="Email *"
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <Input
            label="Initial Password *"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            hint="Minimum 8 characters. Ask the admin to change it after signing in."
          />

          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-bold text-navy">Individual Permissions</h3>
            {groupedDefs.map(({ group, items }) => (
              <div key={group} className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {group}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {items.map((def) => {
                    const enabled = newPerms.includes(def.key);
                    return (
                      <label
                        key={def.key}
                        className={`flex items-start gap-2.5 rounded-[8px] border p-2.5 text-xs cursor-pointer transition-colors ${
                          enabled ? 'border-primary bg-primary-soft/60' : 'border-border bg-canvas'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => togglePerm(newPerms, setNewPerms, def.key)}
                          className="mt-0.5 h-4 w-4 accent-primary"
                        />
                        <div>
                          <div className="font-semibold text-navy">{def.label}</div>
                          <div className="text-muted mt-0.5">{def.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create Admin
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Admin / Permissions Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.displayName}` : 'Edit Admin'}
        maxWidthClass="max-w-xl"
      >
        {editing && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <Input
              label="Display Name *"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
            <Input
              label="Email *"
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
            />
            <Input
              label="Reset Password (optional)"
              type="password"
              minLength={8}
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              hint="Leave blank to keep current password. Setting a new password revokes existing sessions."
            />

            {editing.role === 'ADMIN' ? (
              <div className="space-y-3 pt-2">
                <h3 className="text-sm font-bold text-navy">Permission Toggles</h3>
                {groupedDefs.map(({ group, items }) => (
                  <div key={group} className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      {group}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {items.map((def) => {
                        const enabled = editPerms.includes(def.key);
                        return (
                          <label
                            key={def.key}
                            className={`flex items-start gap-2.5 rounded-[8px] border p-2.5 text-xs cursor-pointer transition-colors ${
                              enabled ? 'border-primary bg-primary-soft/60' : 'border-border bg-canvas'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={enabled}
                              onChange={() => togglePerm(editPerms, setEditPerms, def.key)}
                              className="mt-0.5 h-4 w-4 accent-primary"
                            />
                            <div>
                              <div className="font-semibold text-navy">{def.label}</div>
                              <div className="text-muted mt-0.5">{def.description}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-[8px] border border-amber-200 bg-amber-50 p-3 text-xs text-warning">
                Owner accounts always retain unrestricted full platform permissions.
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={savingEdit}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
