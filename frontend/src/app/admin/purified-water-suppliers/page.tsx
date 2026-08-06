'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, NativeSelect, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePaginationFooter,
  TableRow,
  TableToolbar,
} from '@/components/ui/Table'
import { adminApi, getErrorFields, getErrorMessage } from '@/lib/api'
import type { PaginatedResponse, PurifiedWaterSupplier } from '@/lib/types'

interface SupplierForm {
  supplier_name: string
  description: string
  contact_number: string
  email: string
  physical_address: string
  is_active: boolean
  supplier_logo: File | null
  remove_supplier_logo: boolean
}

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1
    ? `${parts[0][0]}${parts[1][0]}`
    : (parts[0] ?? 'PW').slice(0, 2)

  return letters.toUpperCase()
}

function emptyForm(supplier?: PurifiedWaterSupplier | null): SupplierForm {
  return {
    supplier_name: supplier?.supplier_name ?? '',
    description: supplier?.description ?? '',
    contact_number: supplier?.contact_number ?? '',
    email: supplier?.email ?? '',
    physical_address: supplier?.physical_address ?? '',
    is_active: supplier?.is_active ?? true,
    supplier_logo: null,
    remove_supplier_logo: false,
  }
}

function SupplierLogo({ supplier, size = 'md' }: { supplier: PurifiedWaterSupplier; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'h-12 w-12 text-xs',
    md: 'h-16 w-16 text-sm',
    lg: 'h-24 w-24 text-xl',
  }

  return (
    <div className={[sizeClasses[size], 'overflow-hidden rounded-lg border border-water-100 bg-water-50'].join(' ')}>
      {supplier.logo_url ? (
        <img src={supplier.logo_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-black text-water-700">
          {initials(supplier.supplier_name)}
        </div>
      )}
    </div>
  )
}

function SupplierViewModal({
  supplier,
  onClose,
}: {
  supplier: PurifiedWaterSupplier
  onClose: () => void
}) {
  return (
    <Modal open onClose={onClose} title="View Purified Supplier" maxWidth="lg">
      <div className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <SupplierLogo supplier={supplier} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-navy-900">{supplier.supplier_name}</h3>
              <Badge color={supplier.is_active ? 'green' : 'gray'}>
                {supplier.is_active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            {supplier.description && (
              <p className="mt-2 text-sm text-gray-600">{supplier.description}</p>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-water-100 bg-water-50 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-water-600">Contact Number</p>
            <p className="mt-1 text-sm font-semibold text-navy-900">{supplier.contact_number ?? 'Not set'}</p>
          </div>
          <div className="rounded-lg border border-water-100 bg-water-50 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-water-600">Email Address</p>
            <p className="mt-1 break-all text-sm font-semibold text-navy-900">{supplier.email ?? 'Not set'}</p>
          </div>
          <div className="rounded-lg border border-water-100 bg-water-50 px-3 py-2 sm:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-water-600">Physical Address</p>
            <p className="mt-1 text-sm font-semibold text-navy-900">{supplier.physical_address ?? 'Not set'}</p>
          </div>
        </div>

        <Button className="w-full" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  )
}

function SupplierModal({
  supplier,
  onClose,
  onSaved,
}: {
  supplier?: PurifiedWaterSupplier | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<SupplierForm>(() => emptyForm(supplier))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const editing = Boolean(supplier)

  function set<K extends keyof SupplierForm>(field: K, value: SupplierForm[K]): void {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  async function save(): Promise<void> {
    const supplierName = form.supplier_name.trim()
    const contactNumber = form.contact_number.trim()
    const email = form.email.trim()

    if (!supplierName) {
      toast.error('Supplier name is required.')
      return
    }
    if (!contactNumber) {
      toast.error('Contact number is required.')
      return
    }
    if (!email) {
      toast.error('Email address is required.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        supplier_name: supplierName,
        description: form.description.trim(),
        contact_number: contactNumber,
        email,
        physical_address: form.physical_address.trim(),
        is_active: form.is_active,
        supplier_logo: form.supplier_logo,
        remove_supplier_logo: form.remove_supplier_logo,
      }

      if (supplier) {
        await adminApi.updatePurifiedWaterSupplier(supplier.id, payload)
        toast.success('Purified water supplier updated.')
      } else {
        await adminApi.createPurifiedWaterSupplier(payload)
        toast.success('Purified water supplier created.')
      }

      onSaved()
    } catch (err) {
      setErrors(getErrorFields(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={editing ? 'Edit Purified Supplier' : 'Create Purified Supplier'} maxWidth="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Supplier Name"
            value={form.supplier_name}
            error={errors.supplier_name}
            onChange={(event) => set('supplier_name', event.target.value)}
            required
          />
          <Input
            label="Contact Number"
            value={form.contact_number}
            error={errors.contact_number}
            onChange={(event) => set('contact_number', event.target.value)}
            required
          />
          <Input
            label="Email Address"
            type="email"
            value={form.email}
            error={errors.email}
            onChange={(event) => set('email', event.target.value)}
            required
          />
          <NativeSelect
            label="Availability Status"
            value={form.is_active ? 'active' : 'inactive'}
            error={errors.is_active}
            onChange={(event) => set('is_active', event.target.value === 'active')}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </NativeSelect>
        </div>

        <Textarea
          label="Supplier Description"
          value={form.description}
          error={errors.description}
          onChange={(event) => set('description', event.target.value)}
        />

        <Textarea
          label="Physical Address"
          value={form.physical_address}
          error={errors.physical_address}
          onChange={(event) => set('physical_address', event.target.value)}
        />

        <div className="rounded-lg border border-water-100 bg-white px-4 py-3">
          <label className="block text-sm font-semibold text-navy-900" htmlFor="supplier-logo">
            Supplier Logo
          </label>
          <input
            id="supplier-logo"
            type="file"
            accept="image/*"
            onChange={(event) => {
              set('supplier_logo', event.target.files?.[0] ?? null)
              if (event.target.files?.[0]) set('remove_supplier_logo', false)
            }}
            className="mt-2 block w-full text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-water-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-water-700 hover:file:bg-water-100"
          />
          {errors.supplier_logo && <p className="mt-1 text-xs text-red-500">{errors.supplier_logo}</p>}

          {supplier?.logo_url && !form.supplier_logo && (
            <div className="mt-3 flex items-center gap-3 rounded-lg bg-water-50 px-3 py-2">
              <SupplierLogo supplier={supplier} size="sm" />
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={form.remove_supplier_logo}
                  onChange={(event) => set('remove_supplier_logo', event.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-water-700 focus:ring-water-500"
                />
                Remove existing logo
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" loading={saving} onClick={() => void save()}>
            {editing ? 'Save Supplier' : 'Create Supplier'}
          </Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default function AdminPurifiedWaterSuppliersPage(): React.JSX.Element {
  const [data, setData] = useState<PaginatedResponse<PurifiedWaterSupplier> | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [viewingSupplier, setViewingSupplier] = useState<PurifiedWaterSupplier | null>(null)
  const [editingSupplier, setEditingSupplier] = useState<PurifiedWaterSupplier | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleteSupplier, setDeleteSupplier] = useState<PurifiedWaterSupplier | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const result = await adminApi.purifiedWaterSuppliers({
        search: search || undefined,
        status: status as 'active' | 'inactive' | '',
        page,
      })
      setData(result)
      setLoadError(null)
    } catch (err) {
      const message = getErrorMessage(err)
      setLoadError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [page, search, status])

  useEffect(() => { void load() }, [load])

  async function confirmDelete(): Promise<void> {
    if (!deleteSupplier) return
    setDeleting(true)
    try {
      await adminApi.deletePurifiedWaterSupplier(deleteSupplier.id)
      toast.success('Purified water supplier deleted.')
      setDeleteSupplier(null)
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const suppliers = data?.data ?? []

  return (
    <DashboardLayout title="Purified Water Suppliers">
      <div className="space-y-4">
        {loading ? (
          <PageLoader />
        ) : loadError ? (
          <EmptyState
            emoji="!"
            title="Suppliers could not be loaded"
            description={loadError}
            action={<Button size="sm" onClick={() => void load()}>Retry</Button>}
          />
        ) : (
          <Table
            minWidth="900px"
            toolbar={
              <TableToolbar
                searchValue={search}
                searchPlaceholder="Search supplier, phone, or email..."
                onSearchChange={(value) => { setSearch(value); setPage(1) }}
                filters={
                  <NativeSelect
                    value={status}
                    onChange={(event) => { setStatus(event.target.value); setPage(1) }}
                    className="h-11 w-full sm:w-40"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </NativeSelect>
                }
                primaryActions={[
                  {
                    label: 'Add Supplier',
                    variant: 'primary',
                    icon: 'plus',
                    onClick: () => setCreating(true),
                  },
                ]}
                secondaryActions={[
                  {
                    label: 'Refresh',
                    icon: 'refresh',
                    onClick: () => void load(),
                  },
                ]}
              />
            }
            footer={
              <TablePaginationFooter
                currentPage={data?.current_page ?? 1}
                lastPage={data?.last_page ?? 1}
                total={data?.total}
                perPage={data?.per_page}
                itemLabel="suppliers"
                onPrev={() => setPage((current) => current - 1)}
                onNext={() => setPage((current) => current + 1)}
              />
            }
          >
            <TableHead columns={['Logo', 'Supplier Name', 'Contact Number', 'Status', 'Created Date', 'Actions']} />
            <TableBody>
              {suppliers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-gray-400">
                    No purified water suppliers found.
                  </TableCell>
                </TableRow>
              ) : (
                suppliers.map((supplier) => (
                  <TableRow key={supplier.id}>
                    <TableCell>
                      <SupplierLogo supplier={supplier} size="sm" />
                    </TableCell>
                    <TableCell>
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800">{supplier.supplier_name}</p>
                        {supplier.email && <p className="truncate text-xs text-gray-400">{supplier.email}</p>}
                      </div>
                    </TableCell>
                    <TableCell>{supplier.contact_number ?? '—'}</TableCell>
                    <TableCell>
                      <Badge color={supplier.is_active ? 'green' : 'gray'}>
                        {supplier.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-gray-400">
                      {supplier.created_at ? format(new Date(supplier.created_at), 'dd MMM yyyy') : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setViewingSupplier(supplier)}>
                          View
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setEditingSupplier(supplier)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => setDeleteSupplier(supplier)}>
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {viewingSupplier && (
        <SupplierViewModal
          supplier={viewingSupplier}
          onClose={() => setViewingSupplier(null)}
        />
      )}

      {creating && (
        <SupplierModal
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false)
            void load()
          }}
        />
      )}

      {editingSupplier && (
        <SupplierModal
          supplier={editingSupplier}
          onClose={() => setEditingSupplier(null)}
          onSaved={() => {
            setEditingSupplier(null)
            void load()
          }}
        />
      )}

      <ConfirmModal
        open={deleteSupplier !== null}
        title={`Delete ${deleteSupplier?.supplier_name ?? 'supplier'}?`}
        message="This permanently deletes the supplier and its purified water products. Existing orders keep their saved product details."
        confirmLabel="Yes, Delete Supplier"
        variant="danger"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteSupplier(null)}
      />
    </DashboardLayout>
  )
}
