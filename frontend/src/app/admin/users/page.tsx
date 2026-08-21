'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import type { BadgeColor } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { ActionsMenu } from '@/components/ui/ActionsMenu'
import { useAuth } from '@/context/AuthContext'
import {
  Table,
  TableBody,
  TableCell,
  TableCheckbox,
  TableHead,
  TablePaginationFooter,
  TableRow,
  TableToolbar,
} from '@/components/ui/Table'
import { adminApi, getErrorFields, getErrorMessage } from '@/lib/api'
import { ADMIN_PERMISSIONS, adminCan } from '@/lib/permissions'
import type { PaginatedResponse, User, UserRole } from '@/lib/types'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

// ─── Constants ────────────────────────────────────────────────────────────────

const ROLE_OPTIONS: SelectOption[] = [
  { value: '',         label: 'All Roles'  },
  { value: 'customer', label: 'Customers'  },
  { value: 'supplier', label: 'Suppliers'  },
  { value: 'driver',   label: 'Drivers'    },
  { value: 'admin',    label: 'Admins'     },
]

const roleBadgeColor: Record<UserRole, BadgeColor> = {
  admin:    'blue',
  supplier: 'green',
  driver:   'orange',
  customer: 'gray',
}

type DeletePending = { userId: number; name: string } | null
type BulkDeletePending = Array<{ userId: number; name: string }> | null
type CreateRole = 'customer' | 'driver'

interface CreateUserForm {
  role: CreateRole
  name: string
  phone: string
  password: string
  password_confirmation: string
  default_location_name: string
  vehicle_plate: string
  vehicle_capacity_liters: string
  is_approved: boolean
}

// ─── Create User Modal ────────────────────────────────────────────────────────

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: (u: User) => void }) {
  const [form, setForm] = useState<CreateUserForm>({
    role: 'customer',
    name: '',
    phone: '',
    password: '',
    password_confirmation: '',
    default_location_name: '',
    vehicle_plate: '',
    vehicle_capacity_liters: '',
    is_approved: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  function set(field: keyof CreateUserForm, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  function validate(): boolean {
    const nextErrors: Record<string, string> = {}

    if (!form.name.trim()) nextErrors.name = 'Name is required.'
    if (!form.phone.trim()) nextErrors.phone = 'Cell number is required.'
    if (!form.password) nextErrors.password = 'Password is required.'
    if (form.password && form.password.length < 8) nextErrors.password = 'Password must be at least 8 characters.'
    if (form.password !== form.password_confirmation) {
      nextErrors.password_confirmation = 'Passwords do not match.'
    }

    if (form.role === 'customer' && !form.default_location_name.trim()) {
      nextErrors.default_location_name = 'Place or area name is required.'
    }

    if (form.role === 'driver') {
      if (!form.vehicle_plate.trim()) nextErrors.vehicle_plate = 'Vehicle plate is required.'
      if (!form.vehicle_capacity_liters) nextErrors.vehicle_capacity_liters = 'Vehicle capacity is required.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function save() {
    if (!validate()) return

    setSaving(true)
    try {
      const created = await adminApi.createUser({
        role: form.role,
        name: form.name.trim(),
        phone: form.phone,
        password: form.password,
        password_confirmation: form.password_confirmation,
        default_location_name: form.role === 'customer' ? form.default_location_name.trim() : undefined,
        vehicle_plate: form.role === 'driver' ? form.vehicle_plate.trim() : undefined,
        vehicle_capacity_liters: form.role === 'driver' ? Number(form.vehicle_capacity_liters) : undefined,
        is_approved: form.role === 'driver' ? form.is_approved : undefined,
      })

      toast.success(form.role === 'driver' ? 'Driver created.' : 'Customer created.')
      onCreated(created)
    } catch (err) {
      setErrors(getErrorFields(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Create User" maxWidth="lg">
      <div className="space-y-4">
        <p className="text-sm text-gray-500">
          Use Admin Access for admin accounts. Use this form to create customers or drivers.
        </p>

        <div className="grid grid-cols-2 gap-2 rounded-lg bg-water-50 p-1 ring-1 ring-water-100">
          {(['customer', 'driver'] as CreateRole[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => set('role', role)}
              className={[
                'rounded-md py-2 text-sm font-medium capitalize transition-colors',
                form.role === role
                  ? 'bg-white text-water-700 shadow-sm'
                  : 'text-gray-500 hover:text-navy-900',
              ].join(' ')}
            >
              {role === 'customer' ? 'Customer' : 'Driver'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Full Name" value={form.name} error={errors.name} onChange={(e) => set('name', e.target.value)} required />
          <Input label="Cell Number" type="tel" value={form.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} placeholder="071 234 5678" required />
          <Input label="Password" type="password" value={form.password} error={errors.password} onChange={(e) => set('password', e.target.value)} required />
          <Input label="Confirm Password" type="password" value={form.password_confirmation} error={errors.password_confirmation} onChange={(e) => set('password_confirmation', e.target.value)} required />
        </div>

        {form.role === 'customer' && (
          <div className="space-y-3 rounded-lg border border-water-100 bg-water-50/60 p-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-water-700">
                User Registered Area
              </p>
              <p className="mt-1 text-xs text-gray-500">
                This is the customer area shown on their account.
              </p>
            </div>
            <Input
              label="Area Name"
              value={form.default_location_name}
              error={errors.default_location_name}
              onChange={(e) => set('default_location_name', e.target.value)}
              placeholder="e.g. Praktiseer, Alverton, Ga-Motodi"
              required
            />
          </div>
        )}

        {form.role === 'driver' && (
          <div className="space-y-4 rounded-lg border border-gray-100 p-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-water-700">Driver Details</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Vehicle Plate" value={form.vehicle_plate} error={errors.vehicle_plate} onChange={(e) => set('vehicle_plate', e.target.value)} placeholder="e.g. ABC 123 GP" required />
              <Input label="Tank Capacity (Litres)" type="number" value={form.vehicle_capacity_liters} error={errors.vehicle_capacity_liters} onChange={(e) => set('vehicle_capacity_liters', e.target.value)} placeholder="e.g. 5000" min="100" required />
            </div>
            <label className="flex items-start gap-3 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={form.is_approved}
                onChange={(e) => set('is_approved', e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-gray-300 text-water-700 focus:ring-water-500"
              />
              <span>
                <span className="block font-semibold text-gray-800">Approve this driver immediately</span>
                <span className="text-xs text-gray-500">If unchecked, the driver can log in but cannot accept orders until approved.</span>
              </span>
            </label>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <Button className="flex-1" loading={saving} onClick={() => void save()}>
            {form.role === 'driver' ? 'Create Driver' : 'Create Customer'}
          </Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Edit User Modal ──────────────────────────────────────────────────────────

function EditUserModal({ user, onClose, onSaved }: { user: User; onClose: () => void; onSaved: (u: User) => void }) {
  const [name,   setName]   = useState(user.name)
  const [phone,  setPhone]  = useState(user.phone)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const updated = await adminApi.updateUser(user.id, { name, phone })
      toast.success('User updated.')
      onSaved(updated)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Edit — ${user.name}`} maxWidth="sm">
      <div className="space-y-4">
        <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Phone"     value={phone} onChange={(e) => setPhone(e.target.value)} />
        <p className="text-xs text-gray-400">Role cannot be changed here.</p>
        <div className="flex gap-2 pt-1">
          <Button className="flex-1" loading={saving} onClick={() => void save()}>Save Changes</Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── User Row ─────────────────────────────────────────────────────────────────

function UserRow({
  user,
  onEdit,
  onApprove,
  onSuspend,
  onDelete,
  acting,
  canManageUsers,
  canManageDrivers,
}: {
  user: User
  onEdit: () => void
  onApprove: () => void
  onSuspend: () => void
  onDelete: () => void
  acting: boolean
  canManageUsers: boolean
  canManageDrivers: boolean
}) {
  const isApproved = user.driver_profile?.is_approved

  const actions = [
    {
      label: 'Edit Details',
      variant: 'secondary' as const,
      hidden: !canManageUsers,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>,
      onClick: onEdit,
    },
    {
      label: 'Approve Driver',
      variant: 'primary' as const,
      hidden: !canManageDrivers || user.role !== 'driver' || !!isApproved,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>,
      onClick: onApprove,
    },
    {
      label: 'Suspend Driver',
      variant: 'danger' as const,
      hidden: !canManageDrivers || user.role !== 'driver' || !isApproved,
      loading: acting,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>,
      onClick: onSuspend,
    },
    {
      label: 'Delete User',
      variant: 'danger' as const,
      hidden: !canManageUsers,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>,
      onClick: onDelete,
    },
  ]

  const meta = [
    { label: 'Role',   value: <Badge color={roleBadgeColor[user.role]}>{user.role}</Badge> },
    { label: 'Phone',  value: user.phone || '—' },
    ...(user.driver_profile ? [
      { label: 'Vehicle', value: <span className="font-mono">{user.driver_profile.vehicle_plate}</span> },
      { label: 'Status',  value: <Badge color={isApproved ? 'green' : 'yellow'}>{isApproved ? 'Approved' : 'Pending'}</Badge> },
    ] : []),
    ...(user.created_at ? [
      { label: 'Joined', value: format(new Date(user.created_at), 'dd MMM yyyy') },
    ] : []),
  ]

  return (
    <ActionsMenu
      title={user.name}
      subtitle={user.phone || (user.role === 'admin' ? 'Admin account' : 'Cell number login')}
      meta={meta}
      actions={actions}
    />
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminUsersPage(): React.JSX.Element {
  const { user: currentUser } = useAuth()
  const [data,    setData]    = useState<PaginatedResponse<User> | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [search,  setSearch]  = useState<string>('')
  const [role,    setRole]    = useState<string>('')
  const [page,    setPage]    = useState<number>(1)

  const [showCreateUser, setShowCreateUser] = useState(false)
  const [editUser,      setEditUser]      = useState<User | null>(null)
  const [deletePending, setDeletePending] = useState<DeletePending>(null)
  const [bulkDeletePending, setBulkDeletePending] = useState<BulkDeletePending>(null)
  const [deleting,      setDeleting]      = useState(false)
  const [acting,        setActing]        = useState<boolean>(false)
  const [pending,       setPending]       = useState<{ userId: number; type: 'approve' | 'suspend' } | null>(null)
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([])

  const fetchUsers = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const result = await adminApi.users({ role: role || undefined, search: search || undefined, page })
      setData(result)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [role, search, page])

  useEffect(() => { void fetchUsers() }, [fetchUsers])
  useEffect(() => { setSelectedUserIds([]) }, [role, search, page])

  async function confirmDriverAction(): Promise<void> {
    if (!pending) return
    setActing(true)
    try {
      if (pending.type === 'approve') {
        await adminApi.approveDriver(pending.userId)
        toast.success('Driver approved.')
      } else {
        await adminApi.rejectDriver(pending.userId)
        toast.success('Driver suspended.')
      }
      setPending(null)
      void fetchUsers()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActing(false)
    }
  }

  async function confirmDelete(): Promise<void> {
    if (!deletePending) return
    setDeleting(true)
    try {
      await adminApi.deleteUser(deletePending.userId)
      toast.success(`${deletePending.name} has been deleted.`)
      setDeletePending(null)
      void fetchUsers()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  async function confirmBulkDelete(): Promise<void> {
    if (!bulkDeletePending || bulkDeletePending.length === 0) return
    setDeleting(true)
    let deleted = 0
    let firstError: string | null = null

    for (const user of bulkDeletePending) {
      try {
        await adminApi.deleteUser(user.userId)
        deleted += 1
      } catch (err) {
        firstError ??= `${user.name}: ${getErrorMessage(err)}`
      }
    }

    if (deleted > 0) {
      toast.success(`${deleted} user${deleted === 1 ? '' : 's'} deleted.`)
    }
    if (firstError) {
      toast.error(`Some users could not be deleted. ${firstError}`)
    }

    setDeleting(false)
    setBulkDeletePending(null)
    setSelectedUserIds([])
    void fetchUsers()
  }

  function handleUserSaved(updated: User) {
    setEditUser(null)
    setData((prev) => prev ? { ...prev, data: prev.data.map((u) => u.id === updated.id ? updated : u) } : prev)
  }

  function handleUserCreated() {
    setShowCreateUser(false)
    setPage(1)
    void fetchUsers()
  }

  const users = data?.data ?? []
  const canManageUsers = adminCan(currentUser, ADMIN_PERMISSIONS.MANAGE_USERS)
  const canManageDrivers = adminCan(currentUser, ADMIN_PERMISSIONS.MANAGE_DRIVERS)
  const visibleUserIds = users.map((user) => user.id)
  const selectedUserCount = selectedUserIds.length
  const allVisibleSelected = visibleUserIds.length > 0 && visibleUserIds.every((id) => selectedUserIds.includes(id))
  const someVisibleSelected = !allVisibleSelected && visibleUserIds.some((id) => selectedUserIds.includes(id))

  function toggleVisibleUsers(checked: boolean) {
    setSelectedUserIds((current) => {
      const withoutVisible = current.filter((id) => !visibleUserIds.includes(id))
      return checked ? [...withoutVisible, ...visibleUserIds] : withoutVisible
    })
  }

  function toggleUserSelection(userId: number, checked: boolean) {
    setSelectedUserIds((current) => (
      checked
        ? Array.from(new Set([...current, userId]))
        : current.filter((id) => id !== userId)
    ))
  }

  function selectedUsers(): User[] {
    return users.filter((user) => selectedUserIds.includes(user.id))
  }

  function deleteSelectedUsers() {
    const selected = selectedUsers()
    if (selected.length === 0) {
      toast.error('Select at least one user to delete.')
      return
    }
    setBulkDeletePending(selected.map((user) => ({ userId: user.id, name: user.name })))
  }

  return (
    <DashboardLayout title="Manage Users">
      <div className="space-y-4">
        {loading ? (
          <PageLoader />
        ) : users.length === 0 ? (
          <EmptyState emoji="👤" title="No users found" description="Try adjusting your search or filter." />
        ) : (
          <Table
            minWidth="560px"
            toolbar={
              <TableToolbar
                searchValue={search}
                searchPlaceholder="Search by name or phone..."
                onSearchChange={(value) => { setSearch(value); setPage(1) }}
                filters={
                  <Select
                    value={role}
                    options={ROLE_OPTIONS}
                    onChange={(e) => { setRole(e.target.value); setPage(1) }}
                    className="h-11 w-full sm:w-40"
                  />
                }
                primaryActions={[
                  ...(canManageUsers ? [
                    {
                      label: 'Create User',
                      variant: 'primary' as const,
                      icon: 'plus' as const,
                      onClick: () => setShowCreateUser(true),
                    },
                    {
                      label: 'Delete Selected',
                      variant: 'danger' as const,
                      icon: 'trash' as const,
                      count: selectedUserCount,
                      disabled: selectedUserCount === 0 || deleting,
                      onClick: deleteSelectedUsers,
                    },
                  ] : []),
                ]}
              />
            }
            footer={
              <TablePaginationFooter
                currentPage={data?.current_page ?? 1}
                lastPage={data?.last_page ?? 1}
                total={data?.total}
                perPage={data?.per_page}
                onPrev={() => setPage((p) => p - 1)}
                onNext={() => setPage((p) => p + 1)}
              />
            }
          >
            <TableHead
              columns={[
                ...(canManageUsers ? [{
                  key: 'select',
                  label: (
                    <TableCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      label="Select visible users"
                      onChange={toggleVisibleUsers}
                    />
                  ),
                  className: 'w-12 px-3',
                }] : []),
                'Name',
                'Phone',
                'Role',
                'Status',
                'Actions',
              ]}
            />
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} selected={selectedUserIds.includes(user.id)}>
                  {canManageUsers && (
                    <TableCell className="w-12 px-3">
                      <TableCheckbox
                        checked={selectedUserIds.includes(user.id)}
                        label={`Select ${user.name}`}
                        onChange={(checked) => toggleUserSelection(user.id, checked)}
                      />
                    </TableCell>
                  )}
                  <TableCell className="font-medium text-gray-800">{user.name}</TableCell>
                  <TableCell className="text-gray-500">{user.phone || '—'}</TableCell>
                  <TableCell><Badge color={roleBadgeColor[user.role]}>{user.role}</Badge></TableCell>
                  <TableCell>
                    {user.role === 'driver'
                      ? <Badge color={user.driver_profile?.is_approved ? 'green' : 'yellow'}>{user.driver_profile?.is_approved ? 'Approved' : 'Pending'}</Badge>
                      : <Badge color="gray">Active</Badge>}
                  </TableCell>
                  <TableCell>
                    <UserRow user={user} acting={acting}
                      canManageUsers={canManageUsers}
                      canManageDrivers={canManageDrivers}
                      onEdit={() => setEditUser(user)}
                      onApprove={() => setPending({ userId: user.id, type: 'approve' })}
                      onSuspend={() => setPending({ userId: user.id, type: 'suspend' })}
                      onDelete={() => setDeletePending({ userId: user.id, name: user.name })}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {showCreateUser && <CreateUserModal onClose={() => setShowCreateUser(false)} onCreated={handleUserCreated} />}
      {editUser && <EditUserModal user={editUser} onClose={() => setEditUser(null)} onSaved={handleUserSaved} />}

      <ConfirmModal
        open={pending !== null}
        title={pending?.type === 'approve' ? 'Approve this driver?' : 'Suspend this driver?'}
        message={pending?.type === 'approve' ? 'The driver will be able to accept and fulfil orders immediately.' : 'The driver will no longer be able to accept orders. You can re-approve them later.'}
        confirmLabel={pending?.type === 'approve' ? 'Yes, Approve' : 'Yes, Suspend'}
        variant={pending?.type === 'approve' ? 'primary' : 'danger'}
        loading={acting}
        onConfirm={() => void confirmDriverAction()}
        onCancel={() => setPending(null)}
      />

      <ConfirmModal
        open={deletePending !== null}
        title={`Delete ${deletePending?.name ?? 'this user'}?`}
        message="This will permanently delete the account. Any pending orders will be cancelled and active deliveries unassigned. This cannot be undone."
        confirmLabel="Yes, Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeletePending(null)}
      />

      <ConfirmModal
        open={bulkDeletePending !== null}
        title={`Delete ${bulkDeletePending?.length ?? 0} selected user${bulkDeletePending?.length === 1 ? '' : 's'}?`}
        message="This will permanently delete the selected accounts. Pending customer orders may be cancelled and active driver deliveries may be unassigned."
        confirmLabel="Yes, Delete Selected"
        variant="danger"
        loading={deleting}
        onConfirm={() => void confirmBulkDelete()}
        onCancel={() => setBulkDeletePending(null)}
      />
    </DashboardLayout>
  )
}
