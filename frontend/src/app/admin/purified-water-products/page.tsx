'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, NativeSelect } from '@/components/ui/Input'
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
import type { PaginatedResponse, PurifiedWaterProduct } from '@/lib/types'

interface ProductForm {
  brand_name: string
  water_size: string
  selling_price: string
  is_active: boolean
  product_image: File | null
  remove_product_image: boolean
}

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

function fmt(amount: number | string): string {
  return `R ${Number(amount).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function emptyForm(product?: PurifiedWaterProduct | null): ProductForm {
  return {
    brand_name: product?.brand_name ?? '',
    water_size: product?.water_size ?? '',
    selling_price: product ? String(product.selling_price) : '',
    is_active: product?.is_active ?? true,
    product_image: null,
    remove_product_image: false,
  }
}

function ProductModal({
  product,
  onClose,
  onSaved,
}: {
  product?: PurifiedWaterProduct | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<ProductForm>(() => emptyForm(product))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const editing = Boolean(product)

  function set<K extends keyof ProductForm>(field: K, value: ProductForm[K]): void {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  async function save(): Promise<void> {
    const brandName = form.brand_name.trim()
    const waterSize = form.water_size.trim()
    const price = Number(form.selling_price)

    if (!brandName) {
      toast.error('Brand name is required.')
      return
    }
    if (!waterSize) {
      toast.error('Water size is required.')
      return
    }
    if (!Number.isFinite(price) || price < 0) {
      toast.error('Enter a valid selling price.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        brand_name: brandName,
        water_size: waterSize,
        selling_price: price,
        is_active: form.is_active,
        product_image: form.product_image,
        remove_product_image: form.remove_product_image,
      }

      if (product) {
        await adminApi.updatePurifiedWaterProduct(product.id, payload)
        toast.success('Purified water product updated.')
      } else {
        await adminApi.createPurifiedWaterProduct(payload)
        toast.success('Purified water product created.')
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
    <Modal open onClose={onClose} title={editing ? 'Edit Purified Product' : 'Create Purified Product'} maxWidth="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Brand Name"
            value={form.brand_name}
            error={errors.brand_name}
            onChange={(event) => set('brand_name', event.target.value)}
            required
          />
          <Input
            label="Water Size"
            value={form.water_size}
            error={errors.water_size}
            placeholder="e.g. 5L, 10L, 20L"
            onChange={(event) => set('water_size', event.target.value)}
            required
          />
          <Input
            label="Selling Price"
            type="number"
            min="0"
            step="0.01"
            value={form.selling_price}
            error={errors.selling_price}
            onChange={(event) => set('selling_price', event.target.value)}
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

        <div className="rounded-lg border border-water-100 bg-white px-4 py-3">
          <label className="block text-sm font-semibold text-navy-900" htmlFor="product-image">
            Product Image
          </label>
          <input
            id="product-image"
            type="file"
            accept="image/*"
            onChange={(event) => {
              set('product_image', event.target.files?.[0] ?? null)
              if (event.target.files?.[0]) set('remove_product_image', false)
            }}
            className="mt-2 block w-full text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-water-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-water-700 hover:file:bg-water-100"
          />
          {errors.product_image && <p className="mt-1 text-xs text-red-500">{errors.product_image}</p>}

          {product?.image_url && !form.product_image && (
            <div className="mt-3 flex items-center gap-3 rounded-lg bg-water-50 px-3 py-2">
              <img src={product.image_url} alt="" className="h-12 w-12 rounded-lg object-cover" />
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={form.remove_product_image}
                  onChange={(event) => set('remove_product_image', event.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-water-700 focus:ring-water-500"
                />
                Remove existing image
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" loading={saving} onClick={() => void save()}>
            {editing ? 'Save Product' : 'Create Product'}
          </Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default function AdminPurifiedWaterProductsPage(): React.JSX.Element {
  const [data, setData] = useState<PaginatedResponse<PurifiedWaterProduct> | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [editingProduct, setEditingProduct] = useState<PurifiedWaterProduct | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleteProduct, setDeleteProduct] = useState<PurifiedWaterProduct | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const result = await adminApi.purifiedWaterProducts({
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
    if (!deleteProduct) return
    setDeleting(true)
    try {
      await adminApi.deletePurifiedWaterProduct(deleteProduct.id)
      toast.success('Purified water product deleted.')
      setDeleteProduct(null)
      void load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const products = data?.data ?? []

  return (
    <DashboardLayout title="Purified Water Products">
      <div className="space-y-4">
        {loading ? (
          <PageLoader />
        ) : loadError ? (
          <EmptyState
            emoji="!"
            title="Products could not be loaded"
            description={loadError}
            action={<Button size="sm" onClick={() => void load()}>Retry</Button>}
          />
        ) : (
          <Table
            minWidth="860px"
            toolbar={
              <TableToolbar
                searchValue={search}
                searchPlaceholder="Search brand or size..."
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
                    label: 'Add Product',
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
                itemLabel="products"
                onPrev={() => setPage((current) => current - 1)}
                onNext={() => setPage((current) => current + 1)}
              />
            }
          >
            <TableHead columns={['Image', 'Brand', 'Size', 'Price', 'Status', 'Created Date', 'Actions']} />
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-gray-400">
                    No purified water products found.
                  </TableCell>
                </TableRow>
              ) : (
                products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="h-12 w-12 overflow-hidden rounded-lg border border-water-100 bg-water-50">
                        {product.image_url ? (
                          <img src={product.image_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold text-water-700">
                            {product.brand_name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-gray-800">{product.brand_name}</TableCell>
                    <TableCell>{product.water_size}</TableCell>
                    <TableCell className="font-semibold text-green-700">{fmt(product.selling_price)}</TableCell>
                    <TableCell>
                      <Badge color={product.is_active ? 'green' : 'gray'}>
                        {product.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-gray-400">
                      {product.created_at ? format(new Date(product.created_at), 'dd MMM yyyy') : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setEditingProduct(product)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => setDeleteProduct(product)}>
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

      {creating && (
        <ProductModal
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false)
            void load()
          }}
        />
      )}

      {editingProduct && (
        <ProductModal
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onSaved={() => {
            setEditingProduct(null)
            void load()
          }}
        />
      )}

      <ConfirmModal
        open={deleteProduct !== null}
        title={`Delete ${deleteProduct?.brand_name ?? 'product'}?`}
        message="This permanently deletes the purified water product. Existing orders keep their saved product details."
        confirmLabel="Yes, Delete Product"
        variant="danger"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteProduct(null)}
      />
    </DashboardLayout>
  )
}
