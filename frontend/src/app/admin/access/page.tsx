'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, NativeSelect } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { adminApi, getErrorFields, getErrorMessage } from '@/lib/api'
import type { AdminAccessSnapshot, AdminPermission, AdminType, User } from '@/lib/types'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

interface AdminForm {
  name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
  admin_type_id: string
}

interface TypeForm {
  name: string
  permissions: string[]
}

function permissionGroups(permissions: AdminPermission[]): Record<string, AdminPermission[]> {
  return permissions.reduce<Record<string, AdminPermission[]>>((groups, permission) => {
    groups[permission.group] ??= []
    groups[permission.group].push(permission)
    return groups
  }, {})
}

function typeOptions(types: AdminType[]) {
  return types.map((type) => (
    <option key={type.id} value={type.id}>
      {type.name}
    </option>
  ))
}

function CreateAdminModal({
  types,
  onClose,
  onCreated,
}: {
  types: AdminType[]
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState<AdminForm>({
    name: '',
    email: '',
    phone: '',
    password: '',
    password_confirmation: '',
    admin_type_id: types[0]?.id ? String(types[0].id) : '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  function set(field: keyof AdminForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  async function save() {
    setSaving(true)
    try {
      await adminApi.createAdmin({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        password_confirmation: form.password_confirmation,
        admin_type_id: Number(form.admin_type_id),
      })
      toast.success('Admin created.')
      onCreated()
    } catch (err) {
      setErrors(getErrorFields(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Create Admin" maxWidth="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Full Name" value={form.name} error={errors.name} onChange={(e) => set('name', e.target.value)} required />
          <Input label="Email" type="email" value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} required />
          <Input label="Phone" value={form.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} />
          <NativeSelect label="Admin Type" value={form.admin_type_id} error={errors.admin_type_id} onChange={(e) => set('admin_type_id', e.target.value)} required>
            {typeOptions(types)}
          </NativeSelect>
          <Input label="Password" type="password" value={form.password} error={errors.password} onChange={(e) => set('password', e.target.value)} required />
          <Input label="Confirm Password" type="password" value={form.password_confirmation} error={errors.password_confirmation} onChange={(e) => set('password_confirmation', e.target.value)} required />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" loading={saving} onClick={() => void save()}>Create Admin</Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  )
}

function TypeModal({
  title,
  permissions,
  initial,
  onClose,
  onSave,
}: {
  title: string
  permissions: AdminPermission[]
  initial: TypeForm
  onClose: () => void
  onSave: (form: TypeForm) => Promise<void>
}) {
  const [form, setForm] = useState<TypeForm>(initial)
  const [saving, setSaving] = useState(false)
  const groups = useMemo(() => permissionGroups(permissions), [permissions])

  function toggle(name: string, checked: boolean) {
    setForm((prev) => ({
      ...prev,
      permissions: checked
        ? Array.from(new Set([...prev.permissions, name]))
        : prev.permissions.filter((permission) => permission !== name),
    }))
  }

  async function save() {
    if (!form.name.trim()) {
      toast.error('Admin type name is required.')
      return
    }
    if (form.permissions.length === 0) {
      toast.error('Choose at least one permission.')
      return
    }

    setSaving(true)
    try {
      await onSave({ ...form, name: form.name.trim() })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={title} maxWidth="lg">
      <div className="space-y-4">
        <Input label="Admin Type Name" value={form.name} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
        <div className="space-y-3">
          {Object.entries(groups).map(([group, items]) => (
            <div key={group} className="rounded-lg border border-gray-100 p-3">
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-gray-500">{group}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {items.map((permission) => (
                  <label key={permission.name} className="flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={form.permissions.includes(permission.name)}
                      onChange={(e) => toggle(permission.name, e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-gray-300 text-water-700 focus:ring-water-500"
                    />
                    <span>{permission.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" loading={saving} onClick={() => void save()}>Save Type</Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  )
}

function AdminRow({
  admin,
  types,
  onChangeType,
}: {
  admin: User
  types: AdminType[]
  onChangeType: (adminId: number, typeId: number) => void
}) {
  return (
    <div className="grid gap-3 rounded-lg border border-water-100 bg-white p-3 sm:grid-cols-[1fr_180px_180px] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-gray-800">{admin.name}</p>
          {admin.admin_type && <Badge color={admin.admin_type === 'Super Admin' ? 'blue' : 'gray'}>{admin.admin_type}</Badge>}
        </div>
        <p className="truncate text-sm text-gray-500">{admin.email}</p>
        {admin.created_at && <p className="text-xs text-gray-400">Joined {format(new Date(admin.created_at), 'dd MMM yyyy')}</p>}
      </div>
      <div className="text-sm text-gray-500">
        <span className="font-semibold text-gray-800">{admin.permissions?.length ?? 0}</span> permissions
      </div>
      <NativeSelect
        value={admin.admin_type_id ?? ''}
        onChange={(e) => onChangeType(admin.id, Number(e.target.value))}
        aria-label={`Change ${admin.name} admin type`}
      >
        {typeOptions(types)}
      </NativeSelect>
    </div>
  )
}

function AdminTypeCard({
  type,
  permissions,
  onEdit,
  onDelete,
}: {
  type: AdminType
  permissions: AdminPermission[]
  onEdit: () => void
  onDelete: () => void
}) {
  const labels = permissions
    .filter((permission) => type.permissions.includes(permission.name))
    .map((permission) => permission.label)

  return (
    <Card>
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-gray-800">{type.name}</h3>
              {type.is_super && <Badge color="blue">Super</Badge>}
            </div>
            <p className="mt-1 text-sm text-gray-500">{type.admins_count} admin{type.admins_count === 1 ? '' : 's'} assigned</p>
          </div>
          <Badge color="green">{type.permissions_count}</Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {labels.slice(0, 6).map((label) => (
            <span key={label} className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">{label}</span>
          ))}
          {labels.length > 6 && <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">+{labels.length - 6} more</span>}
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={type.is_locked} onClick={onEdit}>Edit</Button>
          <Button size="sm" variant="danger" disabled={type.is_locked || type.admins_count > 0} onClick={onDelete}>Delete</Button>
        </div>
      </div>
    </Card>
  )
}

export default function AdminAccessPage(): React.JSX.Element {
  const [snapshot, setSnapshot] = useState<AdminAccessSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [showCreateAdmin, setShowCreateAdmin] = useState(false)
  const [showCreateType, setShowCreateType] = useState(false)
  const [editingType, setEditingType] = useState<AdminType | null>(null)
  const [deleteType, setDeleteType] = useState<AdminType | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setSnapshot(await adminApi.access())
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function changeAdminType(adminId: number, typeId: number) {
    try {
      await adminApi.updateAdminType(adminId, typeId)
      toast.success('Admin type updated.')
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  async function createType(form: TypeForm) {
    try {
      await adminApi.createAdminType(form)
      toast.success('Admin type created.')
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
      throw err
    }
  }

  async function updateType(type: AdminType, form: TypeForm) {
    try {
      await adminApi.updateAdminTypePermissions(type.id, {
        name: form.name,
        permissions: form.permissions,
      })
      toast.success('Admin type updated.')
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
      throw err
    }
  }

  async function confirmDeleteType() {
    if (!deleteType) return
    setDeleting(true)
    try {
      await adminApi.deleteAdminType(deleteType.id)
      toast.success('Admin type deleted.')
      setDeleteType(null)
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const admins = snapshot?.admins ?? []
  const types = snapshot?.admin_types ?? []
  const permissions = snapshot?.permissions ?? []

  return (
    <DashboardLayout title="Admin Access">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-water-100 bg-water-50 px-3 py-2">
              <p className="text-lg font-bold text-water-700">{admins.length}</p>
              <p className="text-xs text-gray-600">Admins</p>
            </div>
            <div className="rounded-lg border border-green-100 bg-green-50 px-3 py-2">
              <p className="text-lg font-bold text-green-700">{types.length}</p>
              <p className="text-xs text-gray-600">Types</p>
            </div>
            <div className="rounded-lg border border-orange-100 bg-orange-50 px-3 py-2">
              <p className="text-lg font-bold text-orange-700">{permissions.length}</p>
              <p className="text-xs text-gray-600">Permissions</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void load()}>Refresh</Button>
            <Button onClick={() => setShowCreateAdmin(true)}>Create Admin</Button>
            <Button variant="secondary" onClick={() => setShowCreateType(true)}>Create Type</Button>
          </div>
        </div>

        {loading ? (
          <PageLoader />
        ) : !snapshot ? (
          <EmptyState title="Access data unavailable" description="Refresh the page and try again." />
        ) : (
          <>
            <Card>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-semibold text-gray-800">Admins</h2>
                <Badge color="gray">{admins.length}</Badge>
              </div>
              <div className="space-y-3">
                {admins.map((admin) => (
                  <AdminRow
                    key={admin.id}
                    admin={admin}
                    types={types}
                    onChangeType={(adminId, typeId) => void changeAdminType(adminId, typeId)}
                  />
                ))}
              </div>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              {types.map((type) => (
                <AdminTypeCard
                  key={type.id}
                  type={type}
                  permissions={permissions}
                  onEdit={() => setEditingType(type)}
                  onDelete={() => setDeleteType(type)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {showCreateAdmin && (
        <CreateAdminModal
          types={types}
          onClose={() => setShowCreateAdmin(false)}
          onCreated={() => { setShowCreateAdmin(false); void load() }}
        />
      )}

      {showCreateType && (
        <TypeModal
          title="Create Admin Type"
          permissions={permissions}
          initial={{ name: '', permissions: ['view dashboard'] }}
          onClose={() => setShowCreateType(false)}
          onSave={createType}
        />
      )}

      {editingType && (
        <TypeModal
          title={`Edit ${editingType.name}`}
          permissions={permissions}
          initial={{ name: editingType.name, permissions: editingType.permissions }}
          onClose={() => setEditingType(null)}
          onSave={(form) => updateType(editingType, form)}
        />
      )}

      <ConfirmModal
        open={deleteType !== null}
        title={`Delete ${deleteType?.name ?? 'admin type'}?`}
        message="This admin type will be removed permanently."
        confirmLabel="Yes, Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void confirmDeleteType()}
        onCancel={() => setDeleteType(null)}
      />
    </DashboardLayout>
  )
}
