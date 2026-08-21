'use client'

import React, { useMemo, useState } from 'react'
import Image from 'next/image'
import { format } from 'date-fns'
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Clock3,
  Edit3,
  ImageIcon,
  MapPin,
  Minus,
  PackageCheck,
  PackageX,
  Phone,
  Plus,
  Power,
  Save,
  Store,
  Trash2,
  TrendingUp,
  Truck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Input, NativeSelect, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { useSupplierWorkspace } from '@/features/marketplace/hooks'
import { getErrorMessage, supplierMarketplaceApi } from '@/lib/api'
import type {
  ListingStatus,
  MarketplaceCategory,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceSupplier,
  OrderStatus,
} from '@/lib/types'

const orderStatusLabels: Record<OrderStatus, string> = {
  pending: 'New order',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  in_progress: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const orderStatusClasses: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-800',
  accepted: 'bg-cyan-50 text-cyan-800',
  preparing: 'bg-violet-50 text-violet-800',
  ready: 'bg-emerald-50 text-emerald-800',
  in_progress: 'bg-blue-50 text-blue-800',
  delivered: 'bg-green-50 text-green-800',
  cancelled: 'bg-red-50 text-red-700',
}

function nextOrderAction(order: MarketplaceOrder): { status: OrderStatus; label: string } | null {
  if (order.status === 'pending') return { status: 'accepted', label: 'Accept order' }
  if (order.status === 'accepted') return { status: 'preparing', label: 'Start preparing' }
  if (order.status === 'preparing') return { status: 'ready', label: 'Mark ready' }
  if (order.status === 'ready' && order.fulfillment_method === 'supplier_delivery') {
    return { status: 'in_progress', label: 'Dispatch order' }
  }
  if (order.status === 'in_progress' && order.fulfillment_method === 'supplier_delivery') {
    return { status: 'delivered', label: 'Mark delivered' }
  }
  return null
}

function canCancelOrder(order: MarketplaceOrder): boolean {
  return ['pending', 'accepted', 'preparing'].includes(order.status)
    || (order.status === 'ready' && order.driver_id === null)
}

interface ProductFormState {
  name: string
  categoryId: string
  description: string
  price: string
  stock: string
  unit: string
  sku: string
  weight: string
  status: ListingStatus
  image: File | null
}

function productForm(product: MarketplaceProduct | null, categories: MarketplaceCategory[], supplierStatus: ListingStatus): ProductFormState {
  return {
    name: product?.name ?? '',
    categoryId: String(product?.category_id ?? categories[0]?.id ?? ''),
    description: product?.description ?? '',
    price: product ? String(product.price) : '',
    stock: product ? String(product.stock) : '0',
    unit: product?.unit ?? 'each',
    sku: product?.sku ?? '',
    weight: product?.weight == null ? '' : String(product.weight),
    status: product?.status ?? (supplierStatus === 'active' ? 'active' : 'draft'),
    image: null,
  }
}

function ProductEditor({
  product,
  categories,
  supplierStatus,
  onClose,
  onSaved,
}: {
  product: MarketplaceProduct | null
  categories: MarketplaceCategory[]
  supplierStatus: ListingStatus
  onClose: () => void
  onSaved: () => Promise<void>
}): React.JSX.Element {
  const [form, setForm] = useState<ProductFormState>(() => productForm(product, categories, supplierStatus))
  const [saving, setSaving] = useState(false)

  function set<K extends keyof ProductFormState>(key: K, value: ProductFormState[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    const payload = new FormData()
    payload.append('name', form.name.trim())
    payload.append('category_id', form.categoryId)
    payload.append('description', form.description.trim())
    payload.append('price', form.price)
    payload.append('stock', form.stock)
    payload.append('unit', form.unit.trim())
    payload.append('sku', form.sku.trim())
    payload.append('weight', form.weight)
    payload.append('status', form.status)
    if (form.image) payload.append('image', form.image)

    setSaving(true)
    try {
      if (product) {
        await supplierMarketplaceApi.updateProduct(product.id, payload)
        toast.success(`${form.name.trim()} updated.`)
      } else {
        await supplierMarketplaceApi.createProduct(payload)
        toast.success(`${form.name.trim()} added to your store.`)
      }
      await onSaved()
      onClose()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={product ? 'Edit product' : 'Add product'} maxWidth="lg">
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Product name" value={form.name} onChange={(event) => set('name', event.target.value)} required />
          <NativeSelect label="Category" value={form.categoryId} onChange={(event) => set('categoryId', event.target.value)} required>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </NativeSelect>
        </div>
        <Textarea label="Description" value={form.description} onChange={(event) => set('description', event.target.value)} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Input label="Price (R)" type="number" min="0" step="0.01" value={form.price} onChange={(event) => set('price', event.target.value)} required />
          <Input label="Stock" type="number" min="0" step="1" value={form.stock} onChange={(event) => set('stock', event.target.value)} required />
          <Input label="Unit" value={form.unit} onChange={(event) => set('unit', event.target.value)} placeholder="each" required />
          <Input label="Weight (kg)" type="number" min="0" step="0.001" value={form.weight} onChange={(event) => set('weight', event.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="SKU" value={form.sku} onChange={(event) => set('sku', event.target.value)} placeholder="Optional unique code" />
          <NativeSelect label="Listing status" value={form.status} onChange={(event) => set('status', event.target.value as ListingStatus)}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="draft">Draft</option>
          </NativeSelect>
        </div>
        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-water-100 bg-white px-3 py-3 text-sm font-semibold text-navy-900">
          <ImageIcon className="h-5 w-5 text-water-700" />
          <span className="min-w-0 flex-1 truncate">{form.image?.name ?? (product?.image_url ? 'Replace product image' : 'Upload product image')}</span>
          <input type="file" accept="image/*" className="sr-only" onChange={(event) => set('image', event.target.files?.[0] ?? null)} />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving} disabled={categories.length === 0}><Save className="h-4 w-4" /> Save product</Button>
        </div>
      </form>
    </Modal>
  )
}

interface StoreFormState {
  businessName: string
  storeName: string
  description: string
  email: string
  phone: string
  address: string
  deliveryRadius: string
  deliveryAreas: string
  weekdayHours: string
  saturdayHours: string
  sundayHours: string
  latitude: string
  longitude: string
  logo: File | null
  banner: File | null
}

function StoreEditor({ supplier, onClose, onSaved }: { supplier: MarketplaceSupplier; onClose: () => void; onSaved: () => Promise<void> }): React.JSX.Element {
  const store = supplier.store
  const [form, setForm] = useState<StoreFormState>({
    businessName: supplier.business_name,
    storeName: store?.name ?? supplier.business_name,
    description: store?.description ?? supplier.description ?? '',
    email: supplier.email ?? '',
    phone: supplier.phone ?? '',
    address: store?.address ?? supplier.address ?? '',
    deliveryRadius: String(store?.delivery_radius_km ?? 10),
    deliveryAreas: supplier.delivery_areas.join(', '),
    weekdayHours: supplier.business_hours.monday_friday ?? '',
    saturdayHours: supplier.business_hours.saturday ?? '',
    sundayHours: supplier.business_hours.sunday ?? '',
    latitude: store?.latitude == null ? '' : String(store.latitude),
    longitude: store?.longitude == null ? '' : String(store.longitude),
    logo: null,
    banner: null,
  })
  const [saving, setSaving] = useState(false)

  function set<K extends keyof StoreFormState>(key: K, value: StoreFormState[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    const areas = form.deliveryAreas.split(',').map((area) => area.trim()).filter(Boolean)
    const storePayload = new FormData()
    storePayload.append('name', form.storeName.trim())
    storePayload.append('description', form.description.trim())
    storePayload.append('address', form.address.trim())
    storePayload.append('delivery_radius_km', form.deliveryRadius)
    storePayload.append('latitude', form.latitude)
    storePayload.append('longitude', form.longitude)
    if (form.logo) storePayload.append('logo', form.logo)
    if (form.banner) storePayload.append('banner', form.banner)

    setSaving(true)
    try {
      await supplierMarketplaceApi.updateProfile({
        business_name: form.businessName.trim(),
        description: form.description.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        delivery_areas: areas,
        business_hours: {
          monday_friday: form.weekdayHours.trim(),
          saturday: form.saturdayHours.trim(),
          sunday: form.sundayHours.trim(),
        },
      })
      await supplierMarketplaceApi.updateStore(storePayload)
      toast.success('Store settings updated.')
      await onSaved()
      onClose()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Store settings" maxWidth="lg">
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Business name" value={form.businessName} onChange={(event) => set('businessName', event.target.value)} required />
          <Input label="Store name" value={form.storeName} onChange={(event) => set('storeName', event.target.value)} required />
        </div>
        <Textarea label="Store description" value={form.description} onChange={(event) => set('description', event.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Contact email" type="email" value={form.email} onChange={(event) => set('email', event.target.value)} />
          <Input label="Contact number" value={form.phone} onChange={(event) => set('phone', event.target.value)} />
        </div>
        <Input label="Store address" value={form.address} onChange={(event) => set('address', event.target.value)} required />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Input label="Delivery radius (km)" type="number" min="0.1" step="0.1" value={form.deliveryRadius} onChange={(event) => set('deliveryRadius', event.target.value)} required />
          <Input label="Latitude" type="number" min="-90" max="90" step="0.0000001" value={form.latitude} onChange={(event) => set('latitude', event.target.value)} />
          <Input label="Longitude" type="number" min="-180" max="180" step="0.0000001" value={form.longitude} onChange={(event) => set('longitude', event.target.value)} />
        </div>
        <Input label="Delivery areas" value={form.deliveryAreas} onChange={(event) => set('deliveryAreas', event.target.value)} helperText="Separate areas with commas" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Monday-Friday" value={form.weekdayHours} onChange={(event) => set('weekdayHours', event.target.value)} placeholder="08:00-18:00" />
          <Input label="Saturday" value={form.saturdayHours} onChange={(event) => set('saturdayHours', event.target.value)} placeholder="08:00-16:00" />
          <Input label="Sunday" value={form.sundayHours} onChange={(event) => set('sundayHours', event.target.value)} placeholder="09:00-14:00" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-water-100 bg-white px-3 py-3 text-sm font-semibold text-navy-900">
            <ImageIcon className="h-5 w-5 text-water-700" /><span className="min-w-0 flex-1 truncate">{form.logo?.name ?? 'Upload store logo'}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => set('logo', event.target.files?.[0] ?? null)} />
          </label>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-water-100 bg-white px-3 py-3 text-sm font-semibold text-navy-900">
            <ImageIcon className="h-5 w-5 text-water-700" /><span className="min-w-0 flex-1 truncate">{form.banner?.name ?? 'Upload store banner'}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => set('banner', event.target.files?.[0] ?? null)} />
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}><Save className="h-4 w-4" /> Save settings</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function SupplierDashboard(): React.JSX.Element {
  const { supplier, categories, products, orders, loading, refresh } = useSupplierWorkspace()
  const [productEditorOpen, setProductEditorOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<MarketplaceProduct | null>(null)
  const [storeEditorOpen, setStoreEditorOpen] = useState(false)
  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({})
  const [productBusy, setProductBusy] = useState<number | null>(null)
  const [orderBusy, setOrderBusy] = useState<number | null>(null)
  const [storeBusy, setStoreBusy] = useState(false)
  const [deletingProduct, setDeletingProduct] = useState<MarketplaceProduct | null>(null)
  const [cancellingOrder, setCancellingOrder] = useState<MarketplaceOrder | null>(null)

  const revenue = useMemo(
    () => orders.filter((order) => order.status === 'delivered').reduce((sum, order) => sum + order.total, 0),
    [orders]
  )
  const pending = orders.filter((order) => order.status === 'pending').length
  const outOfStock = products.filter((product) => product.stock === 0).length
  const storeOpen = supplier?.store?.status === 'active'

  async function updateStatus(order: MarketplaceOrder, status: OrderStatus): Promise<boolean> {
    setOrderBusy(order.id)
    try {
      await supplierMarketplaceApi.updateOrderStatus(order.id, status)
      toast.success(`Order #${order.id} is now ${orderStatusLabels[status].toLowerCase()}.`)
      await refresh()
      return true
    } catch (error) {
      toast.error(getErrorMessage(error))
      return false
    } finally {
      setOrderBusy(null)
    }
  }

  async function updateProduct(product: MarketplaceProduct, values: Record<string, string>): Promise<boolean> {
    const payload = new FormData()
    Object.entries(values).forEach(([key, value]) => payload.append(key, value))
    setProductBusy(product.id)
    try {
      await supplierMarketplaceApi.updateProduct(product.id, payload)
      await refresh()
      return true
    } catch (error) {
      toast.error(getErrorMessage(error))
      return false
    } finally {
      setProductBusy(null)
    }
  }

  async function saveStock(product: MarketplaceProduct): Promise<void> {
    const stock = Number(stockDrafts[product.id] ?? product.stock)
    if (!Number.isInteger(stock) || stock < 0) {
      toast.error('Stock must be a whole number of zero or more.')
      return
    }
    const saved = await updateProduct(product, { stock: String(stock) })
    if (!saved) return
    setStockDrafts((current) => {
      const next = { ...current }
      delete next[product.id]
      return next
    })
    toast.success(`${product.name} stock updated.`)
  }

  async function toggleStore(): Promise<void> {
    if (!supplier?.store) return
    const payload = new FormData()
    payload.append('status', storeOpen ? 'inactive' : 'active')
    setStoreBusy(true)
    try {
      await supplierMarketplaceApi.updateStore(payload)
      toast.success(storeOpen ? 'Store closed.' : 'Store opened.')
      await refresh()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setStoreBusy(false)
    }
  }

  async function confirmDeleteProduct(): Promise<void> {
    if (!deletingProduct) return
    setProductBusy(deletingProduct.id)
    try {
      await supplierMarketplaceApi.deleteProduct(deletingProduct.id)
      toast.success(`${deletingProduct.name} deleted.`)
      setDeletingProduct(null)
      await refresh()
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setProductBusy(null)
    }
  }

  if (loading) return <DashboardLayout title="Store workspace"><PageLoader /></DashboardLayout>
  if (!supplier) return <DashboardLayout title="Store workspace"><div className="p-6 text-sm text-red-700">Supplier profile not found.</div></DashboardLayout>

  return (
    <DashboardLayout title="Store workspace">
      <div className="mx-auto max-w-7xl space-y-8 pb-12">
        <section className="relative min-h-[250px] overflow-hidden rounded-lg bg-navy-950 text-white shadow-card">
          <Image src={supplier.store?.banner_url ?? supplier.banner_url ?? '/images/kasivibes-marketplace-hero.png'} alt="" fill sizes="(max-width: 1024px) 100vw, calc(100vw - 16rem)" className="object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,12,24,0.98)_0%,rgba(7,12,24,0.86)_55%,rgba(7,12,24,0.55)_100%)]" />
          <div className="relative flex min-h-[250px] flex-col justify-end gap-5 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div>
              <div className="mb-4 flex items-center gap-2 text-xs font-black uppercase text-sun-300"><Store className="h-4 w-4" /> Supplier workspace</div>
              <h2 className="text-3xl font-black">{supplier.store?.name ?? supplier.business_name}</h2>
              <p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-white/90">{supplier.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => setStoreEditorOpen(true)}><Edit3 className="h-4 w-4" /> Store settings</Button>
              <Button type="button" variant={storeOpen ? 'danger' : 'primary'} loading={storeBusy} disabled={supplier.status !== 'active'} onClick={() => void toggleStore()} title={supplier.status !== 'active' ? 'Your supplier account must be active first' : undefined}>
                <Power className="h-4 w-4" /> {storeOpen ? 'Close store' : 'Open store'}
              </Button>
            </div>
          </div>
        </section>

        {supplier.status !== 'active' && (
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /> Your supplier account is {supplier.status}. Products and store visibility remain unavailable until an administrator activates it.
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'Products', value: products.length, icon: Box, color: 'text-water-700 bg-water-50' },
            { label: 'Out of stock', value: outOfStock, icon: PackageX, color: 'text-red-700 bg-red-50' },
            { label: 'New orders', value: pending, icon: Clock3, color: 'text-primary-700 bg-primary-50' },
            { label: 'Completed', value: orders.filter((order) => order.status === 'delivered').length, icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-50' },
            { label: 'Delivered value', value: `R${revenue.toFixed(2)}`, icon: TrendingUp, color: 'text-violet-700 bg-violet-50' },
          ].map((item) => (
            <article key={item.label} className="rounded-lg border border-white/80 bg-white/72 p-4 shadow-[0_8px_24px_rgba(11,16,32,0.07)] backdrop-blur-xl">
              <span className={['grid h-9 w-9 place-items-center rounded-lg', item.color].join(' ')}><item.icon className="h-4 w-4" /></span>
              <p className="mt-4 text-2xl font-black text-navy-950">{item.value}</p><p className="text-xs font-semibold text-gray-500">{item.label}</p>
            </article>
          ))}
        </section>

        <section id="orders" className="scroll-mt-6">
          <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-xs font-black uppercase text-primary-700">Fulfilment queue</p><h2 className="mt-1 text-2xl font-black text-navy-950">Store orders</h2></div><span className="text-sm text-gray-500">{orders.length} orders</span></div>
          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="rounded-lg border border-white/80 bg-white/72 p-8 text-center text-sm text-gray-500">New marketplace orders will appear here.</div>
            ) : orders.map((order) => {
              const action = nextOrderAction(order)
              const waitingForDriver = order.status === 'ready' && order.fulfillment_method === 'request_driver'
              return (
                <article key={order.id} className="rounded-lg border border-white/80 bg-white/75 p-4 shadow-[0_8px_24px_rgba(11,16,32,0.07)] backdrop-blur-xl">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sun-100 text-sun-700"><PackageCheck className="h-5 w-5" /></span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-black uppercase text-primary-700">Order #{order.id}</p><span className={['rounded-md px-2 py-1 text-[10px] font-black uppercase', orderStatusClasses[order.status]].join(' ')}>{orderStatusLabels[order.status]}</span></div>
                        <p className="mt-2 font-bold text-navy-950">{order.items.map((item) => `${item.quantity}x ${item.product_name}`).join(', ')}</p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          <span>{format(new Date(order.created_at), 'dd MMM, HH:mm')}</span><span>R{order.total.toFixed(2)}</span><span>{order.fulfillment_method === 'request_driver' ? 'KasiVibes driver' : 'Store delivery'}</span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-600">
                          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-primary-600" /> {order.delivery_address}</span>
                          {order.customer?.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5 text-water-700" /> {order.customer.name} · {order.customer.phone}</span>}
                          {waitingForDriver && <span className="flex items-center gap-1 font-semibold text-water-800"><Truck className="h-3.5 w-3.5" /> {order.driver_id ? 'Driver assigned' : 'Waiting for a driver'}</span>}
                        </div>
                        {order.notes && <p className="mt-2 text-xs italic text-gray-500">{order.notes}</p>}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
                      {canCancelOrder(order) && <Button size="sm" variant="danger" disabled={orderBusy === order.id} onClick={() => setCancellingOrder(order)}>Cancel</Button>}
                      {action && <Button size="sm" loading={orderBusy === order.id} onClick={() => void updateStatus(order, action.status)}>{action.label}</Button>}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <section id="products" className="scroll-mt-6">
          <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-xs font-black uppercase text-water-700">Your catalogue</p><h2 className="mt-1 text-2xl font-black text-navy-950">Products and stock</h2></div><Button type="button" onClick={() => { setEditingProduct(null); setProductEditorOpen(true) }}><Plus className="h-4 w-4" /> Add product</Button></div>
          {products.length === 0 ? (
            <div className="rounded-lg border border-white/80 bg-white/72 p-10 text-center"><Box className="mx-auto h-9 w-9 text-water-600" /><h3 className="mt-3 font-black text-navy-950">No products yet</h3></div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => {
                const stockValue = stockDrafts[product.id] ?? String(product.stock)
                const isOut = product.stock === 0
                return (
                  <article key={product.id} className="overflow-hidden rounded-lg border border-white/80 bg-white/75 shadow-[0_8px_24px_rgba(11,16,32,0.07)] backdrop-blur-xl">
                    <div className="relative aspect-[16/8] bg-gray-100">
                      {product.image_url ? <Image src={product.image_url} alt={product.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" /> : <div className="grid h-full place-items-center"><Box className="h-9 w-9 text-gray-300" /></div>}
                      <span className={['absolute left-3 top-3 rounded-md px-2 py-1 text-[10px] font-black uppercase', isOut ? 'bg-red-600 text-white' : 'bg-navy-950/85 text-white'].join(' ')}>{isOut ? 'Out of stock' : product.status}</span>
                      <div className="absolute right-3 top-3 flex gap-1">
                        <button type="button" title={`Edit ${product.name}`} aria-label={`Edit ${product.name}`} onClick={() => { setEditingProduct(product); setProductEditorOpen(true) }} className="grid h-8 w-8 place-items-center rounded-lg bg-white/90 text-navy-950 shadow-sm backdrop-blur"><Edit3 className="h-4 w-4" /></button>
                        <button type="button" title={`Delete ${product.name}`} aria-label={`Delete ${product.name}`} onClick={() => setDeletingProduct(product)} className="grid h-8 w-8 place-items-center rounded-lg bg-white/90 text-red-700 shadow-sm backdrop-blur"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-water-700">{product.category?.name}</p><h3 className="mt-1 font-black text-navy-950">{product.name}</h3></div><div className="text-right"><p className="text-lg font-black text-navy-950">R{product.price.toFixed(2)}</p><p className="text-xs text-gray-500">per {product.unit}</p></div></div>
                      <div className="mt-4 rounded-lg bg-gray-50 p-3">
                        <div className="mb-2 flex items-center justify-between"><label htmlFor={`stock-${product.id}`} className="text-xs font-black uppercase text-gray-500">Stock quantity</label><span className={['text-xs font-bold', isOut ? 'text-red-700' : 'text-emerald-700'].join(' ')}>{isOut ? 'Unavailable to customers' : `${product.stock} available`}</span></div>
                        <div className="grid grid-cols-[36px_minmax(0,1fr)_36px_auto] gap-2">
                          <button type="button" aria-label={`Decrease ${product.name} stock`} onClick={() => setStockDrafts((current) => ({ ...current, [product.id]: String(Math.max(0, Number(stockValue || 0) - 1)) }))} className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 bg-white"><Minus className="h-4 w-4" /></button>
                          <input id={`stock-${product.id}`} type="number" min="0" step="1" value={stockValue} onChange={(event) => setStockDrafts((current) => ({ ...current, [product.id]: event.target.value }))} className="min-w-0 rounded-lg border border-water-100 bg-white px-2 text-center text-sm font-bold outline-none focus:ring-2 focus:ring-water-400" />
                          <button type="button" aria-label={`Increase ${product.name} stock`} onClick={() => setStockDrafts((current) => ({ ...current, [product.id]: String(Number(stockValue || 0) + 1) }))} className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 bg-white"><Plus className="h-4 w-4" /></button>
                          <Button type="button" size="sm" loading={productBusy === product.id} disabled={stockValue === String(product.stock)} onClick={() => void saveStock(product)}><Save className="h-4 w-4" /><span className="sr-only sm:not-sr-only">Save</span></Button>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="text-xs text-gray-500">SKU: {product.sku || 'Not set'}</span>
                        <button type="button" role="switch" aria-checked={product.status === 'active'} disabled={productBusy === product.id} onClick={() => void updateProduct(product, { status: product.status === 'active' ? 'inactive' : 'active' })} className={['relative h-6 w-11 rounded-full transition-colors disabled:opacity-50', product.status === 'active' ? 'bg-water-600' : 'bg-gray-300'].join(' ')} aria-label={`${product.status === 'active' ? 'Pause' : 'Activate'} ${product.name}`}>
                          <span className={['absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform', product.status === 'active' ? 'translate-x-6' : 'translate-x-1'].join(' ')} />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {storeEditorOpen && <StoreEditor supplier={supplier} onClose={() => setStoreEditorOpen(false)} onSaved={refresh} />}
      {productEditorOpen && <ProductEditor product={editingProduct} categories={categories} supplierStatus={supplier.status} onClose={() => setProductEditorOpen(false)} onSaved={refresh} />}
      <ConfirmModal open={deletingProduct !== null} title="Delete product?" message={`${deletingProduct?.name ?? 'This product'} will be removed from the store. Existing order records will keep their item snapshot.`} confirmLabel="Delete product" variant="danger" loading={deletingProduct !== null && productBusy === deletingProduct.id} onConfirm={() => void confirmDeleteProduct()} onCancel={() => setDeletingProduct(null)} />
      <ConfirmModal open={cancellingOrder !== null} title="Cancel order?" message={`Order #${cancellingOrder?.id ?? ''} will be cancelled and all reserved quantities will return to stock.`} confirmLabel="Cancel order" variant="danger" loading={cancellingOrder !== null && orderBusy === cancellingOrder.id} onConfirm={() => { if (!cancellingOrder) return; void updateStatus(cancellingOrder, 'cancelled').then((updated) => { if (updated) setCancellingOrder(null) }) }} onCancel={() => setCancellingOrder(null)} />
    </DashboardLayout>
  )
}
