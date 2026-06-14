'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { ActionsMenu } from '@/components/ui/ActionsMenu'
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { Order, PaginatedResponse, User, UserRole } from '@/lib/types'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

// ─── Constants ────────────────────────────────────────────────────────────────

const ROLE_OPTIONS: SelectOption[] = [
  { value: '',         label: 'All Roles'  },
  { value: 'customer', label: 'Customers'  },
  { value: 'driver',   label: 'Drivers'    },
  { value: 'admin',    label: 'Admins'     },
]

const roleBadgeColor: Record<UserRole, 'blue' | 'orange' | 'gray'> = {
  admin:    'blue',
  driver:   'orange',
  customer: 'gray',
}

type DeletePending = { userId: number; name: string } | null

// ─── View User Modal ──────────────────────────────────────────────────────────

function UserDetailModal({ userId, onClose }: { userId: number; onClose: () => void }) {
  const [user,    setUser]    = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [ordersPage, setOrdersPage] = useState(1)

  useEffect(() => {
    setOrdersPage(1)
    adminApi.getUser(userId)
      .then(setUser)
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [userId])

  const orders: Order[] = user?.orders_as_customer ?? user?.orders_as_driver ?? []
  const ordersPageSize = 6
  const ordersLastPage = Math.max(1, Math.ceil(orders.length / ordersPageSize))
  const currentOrdersPage = Math.min(ordersPage, ordersLastPage)
  const pagedOrders = orders.slice(
    (currentOrdersPage - 1) * ordersPageSize,
    currentOrdersPage * ordersPageSize,
  )

  return (
    <Modal open onClose={onClose} title="User Details" maxWidth="lg">
      {loading || !user ? (
        <div className="py-8 text-center text-gray-400 text-sm">Loading…</div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Name</p>
              <p className="font-medium text-gray-800">{user.name}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Email</p>
              <p className="text-gray-700 break-all">{user.email}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Phone</p>
              <p className="text-gray-700">{user.phone || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Role</p>
              <Badge color={roleBadgeColor[user.role]}>{user.role}</Badge>
            </div>
            {user.created_at && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Joined</p>
                <p className="text-gray-500 text-xs">{format(new Date(user.created_at), 'dd MMM yyyy')}</p>
              </div>
            )}
            {user.driver_profile && (
              <>
                <div>
                  <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Vehicle Plate</p>
                  <p className="font-mono text-gray-700">{user.driver_profile.vehicle_plate}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Capacity</p>
                  <p className="text-gray-700">{user.driver_profile.vehicle_capacity_liters.toLocaleString()} L</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Driver Status</p>
                  <Badge color={user.driver_profile.is_approved ? 'green' : 'yellow'}>
                    {user.driver_profile.is_approved ? 'Approved' : 'Pending'}
                  </Badge>
                </div>
              </>
            )}
          </div>

          {orders.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
                {user.role === 'driver' ? `Deliveries (${orders.length})` : `Orders (${orders.length})`}
              </p>
              <div className="border border-gray-100 rounded-lg overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      <th className="text-left px-3 py-2 text-gray-500 font-semibold">ID</th>
                      <th className="text-left px-3 py-2 text-gray-500 font-semibold">
                        {user.role === 'driver' ? 'Customer' : 'Driver'}
                      </th>
                      <th className="text-left px-3 py-2 text-gray-500 font-semibold">Qty</th>
                      <th className="text-left px-3 py-2 text-gray-500 font-semibold">Status</th>
                      <th className="text-left px-3 py-2 text-gray-500 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pagedOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-gray-50">
                        <td className="px-3 py-2 font-mono text-gray-400">#{o.id}</td>
                        <td className="px-3 py-2 text-gray-600">
                          {user.role === 'driver' ? (o.customer?.name ?? '—') : (o.driver?.name ?? 'Unassigned')}
                        </td>
                        <td className="px-3 py-2 text-gray-600">{o.quantity_liters.toLocaleString()} L</td>
                        <td className="px-3 py-2"><OrderStatusBadge status={o.status} /></td>
                        <td className="px-3 py-2 text-gray-400">{format(new Date(o.created_at), 'dd MMM yy')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={currentOrdersPage}
                lastPage={ordersLastPage}
                total={orders.length}
                onPrev={() => setOrdersPage((page) => Math.max(1, page - 1))}
                onNext={() => setOrdersPage((page) => Math.min(ordersLastPage, page + 1))}
              />
            </div>
          )}
          {orders.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-2">
              {user.role === 'driver' ? 'No deliveries yet.' : 'No orders yet.'}
            </p>
          )}
        </div>
      )}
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
        <p className="text-xs text-gray-400">Email and role cannot be changed here.</p>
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
  onView,
  onEdit,
  onApprove,
  onSuspend,
  onDelete,
  acting,
}: {
  user: User
  onView: () => void
  onEdit: () => void
  onApprove: () => void
  onSuspend: () => void
  onDelete: () => void
  acting: boolean
}) {
  const isApproved = user.driver_profile?.is_approved

  const actions = [
    {
      label: 'View Profile',
      variant: 'ghost' as const,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>,
      onClick: onView,
    },
    {
      label: 'Edit Details',
      variant: 'secondary' as const,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>,
      onClick: onEdit,
    },
    {
      label: 'Approve Driver',
      variant: 'primary' as const,
      hidden: user.role !== 'driver' || !!isApproved,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>,
      onClick: onApprove,
    },
    {
      label: 'Suspend Driver',
      variant: 'danger' as const,
      hidden: user.role !== 'driver' || !isApproved,
      loading: acting,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>,
      onClick: onSuspend,
    },
    {
      label: 'Delete User',
      variant: 'danger' as const,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>,
      onClick: onDelete,
    },
  ]

  const meta = [
    { label: 'Role',   value: <Badge color={roleBadgeColor[user.role]}>{user.role}</Badge> },
    { label: 'Email',  value: user.email },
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
      subtitle={user.email}
      meta={meta}
      actions={actions}
    />
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminUsersPage(): React.JSX.Element {
  const [data,    setData]    = useState<PaginatedResponse<User> | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [search,  setSearch]  = useState<string>('')
  const [role,    setRole]    = useState<string>('')
  const [page,    setPage]    = useState<number>(1)

  const [viewUserId,    setViewUserId]    = useState<number | null>(null)
  const [editUser,      setEditUser]      = useState<User | null>(null)
  const [deletePending, setDeletePending] = useState<DeletePending>(null)
  const [deleting,      setDeleting]      = useState(false)
  const [acting,        setActing]        = useState<boolean>(false)
  const [pending,       setPending]       = useState<{ userId: number; type: 'approve' | 'suspend' } | null>(null)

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

  function handleUserSaved(updated: User) {
    setEditUser(null)
    setData((prev) => prev ? { ...prev, data: prev.data.map((u) => u.id === updated.id ? updated : u) } : prev)
  }

  const users = data?.data ?? []

  return (
    <DashboardLayout title="Manage Users">
      <div className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <Input
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="flex-1 min-w-0 max-w-xs"
          />
          <Select
            value={role}
            options={ROLE_OPTIONS}
            onChange={(e) => { setRole(e.target.value); setPage(1) }}
            className="w-40"
          />
        </div>

        {loading ? (
          <PageLoader />
        ) : users.length === 0 ? (
          <EmptyState emoji="👤" title="No users found" description="Try adjusting your search or filter." />
        ) : (
          <Card padding={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead className="border-b border-gray-100">
                  <tr>
                    {['Name', 'Email', 'Phone', 'Role', 'Status', 'Actions'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider last:w-24">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-800">{user.name}</td>
                      <td className="px-4 py-3 text-gray-500 max-w-[180px] truncate">{user.email}</td>
                      <td className="px-4 py-3 text-gray-500">{user.phone || '—'}</td>
                      <td className="px-4 py-3"><Badge color={roleBadgeColor[user.role]}>{user.role}</Badge></td>
                      <td className="px-4 py-3">
                        {user.role === 'driver'
                          ? <Badge color={user.driver_profile?.is_approved ? 'green' : 'yellow'}>{user.driver_profile?.is_approved ? 'Approved' : 'Pending'}</Badge>
                          : <Badge color="gray">Active</Badge>}
                      </td>
                      <td className="px-4 py-3">
                        <UserRow user={user} acting={acting}
                          onView={() => setViewUserId(user.id)}
                          onEdit={() => setEditUser(user)}
                          onApprove={() => setPending({ userId: user.id, type: 'approve' })}
                          onSuspend={() => setPending({ userId: user.id, type: 'suspend' })}
                          onDelete={() => setDeletePending({ userId: user.id, name: user.name })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 pb-3">
              <Pagination currentPage={data?.current_page ?? 1} lastPage={data?.last_page ?? 1} total={data?.total} onPrev={() => setPage((p) => p - 1)} onNext={() => setPage((p) => p + 1)} />
            </div>
          </Card>
        )}
      </div>

      {viewUserId !== null && <UserDetailModal userId={viewUserId} onClose={() => setViewUserId(null)} />}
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
    </DashboardLayout>
  )
}
