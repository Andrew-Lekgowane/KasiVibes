'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import {
  Box,
  Building2,
  Check,
  ChevronRight,
  CircleGauge,
  Droplets,
  Flame,
  Hammer,
  HeartPulse,
  MapPin,
  Minus,
  Package,
  Plus,
  ShoppingBasket,
  Star,
  Store as StoreIcon,
  Utensils,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '@/context/AuthContext'
import { getErrorMessage } from '@/lib/api'
import type {
  CreateMarketplaceOrderPayload,
  MarketplaceCategory,
  MarketplaceCheckoutResult,
  MarketplaceProduct,
  MarketplaceStore,
  MarketplaceSupplier,
} from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useCreateMarketplaceOrder } from './hooks'

export interface CartLine {
  product: MarketplaceProduct
  quantity: number
}

const LOCATION_REQUEST_TIMEOUT_MS = 12_000

function geolocationErrorMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'Location access is blocked. Allow location access for this site, then try again.'
    case error.POSITION_UNAVAILABLE:
      return 'Your current location is unavailable. Check that device location services are enabled.'
    case error.TIMEOUT:
      return 'Location request timed out. Check your connection and location services, then try again.'
    default:
      return 'Unable to retrieve your current location.'
  }
}

const categoryStyles: Record<string, { className: string; icon: React.ComponentType<{ className?: string }> }> = {
  water: { className: 'bg-cyan-50 text-cyan-700', icon: Droplets },
  gas: { className: 'bg-orange-50 text-orange-700', icon: Flame },
  groceries: { className: 'bg-emerald-50 text-emerald-700', icon: ShoppingBasket },
  medicine: { className: 'bg-rose-50 text-rose-700', icon: HeartPulse },
  'building-materials': { className: 'bg-amber-50 text-amber-800', icon: Building2 },
  hardware: { className: 'bg-slate-100 text-slate-700', icon: Hammer },
  food: { className: 'bg-red-50 text-red-700', icon: Utensils },
  parcels: { className: 'bg-violet-50 text-violet-700', icon: Package },
}

function categoryStyle(slug?: string): { className: string; icon: React.ComponentType<{ className?: string }> } {
  return categoryStyles[slug ?? ''] ?? { className: 'bg-teal-50 text-teal-700', icon: Box }
}

export function CategoryButton({
  category,
  active,
  onClick,
}: {
  category: MarketplaceCategory
  active: boolean
  onClick: () => void
}): React.JSX.Element {
  const style = categoryStyle(category.slug)
  const Icon = style.icon

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group flex min-w-[108px] flex-col items-start gap-3 rounded-lg border p-3 text-left transition-all duration-300',
        active
          ? 'border-primary-500 bg-primary-50 shadow-[0_12px_28px_rgba(249,115,22,0.16)]'
          : 'border-white/80 bg-white/70 backdrop-blur-xl hover:-translate-y-1 hover:border-water-200 hover:shadow-card',
      ].join(' ')}
    >
      <span className={['grid h-10 w-10 place-items-center rounded-lg transition-transform duration-300 group-hover:scale-105', style.className].join(' ')}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-navy-950">{category.name}</span>
        <span className="mt-0.5 block text-xs text-gray-500">{category.products_count ?? 0} items</span>
      </span>
    </button>
  )
}

export function ProductCard({
  product,
  quantity = 0,
  onAdd,
  onDecrease,
  onSelect,
}: {
  product: MarketplaceProduct
  quantity?: number
  onAdd: () => void
  onDecrease: () => void
  onSelect: () => void
}): React.JSX.Element {
  const style = categoryStyle(product.category?.slug)
  const Icon = style.icon

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border border-white/80 bg-white/75 shadow-[0_10px_28px_rgba(11,16,32,0.08)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-card">
      <button type="button" onClick={onSelect} className="relative aspect-[4/3] w-full overflow-hidden bg-gray-50 text-left">
        {product.image_url ? (
          <Image src={product.image_url} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 20vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className={['grid h-full w-full place-items-center', style.className].join(' ')}>
            <Icon className="h-14 w-14 opacity-80 transition-transform duration-500 group-hover:scale-110" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          {product.is_featured && (
            <span className="rounded-md bg-navy-950/88 px-2 py-1 text-[10px] font-bold uppercase text-white backdrop-blur">Featured</span>
          )}
          {product.stock <= 10 && (
            <span className={['rounded-md px-2 py-1 text-[10px] font-bold uppercase', product.stock === 0 ? 'bg-red-600 text-white' : 'bg-sun-300 text-navy-950'].join(' ')}>{product.stock === 0 ? 'Out of stock' : `${product.stock} left`}</span>
          )}
        </div>
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-1 text-xs text-gray-500">
          <StoreIcon className="h-3.5 w-3.5 text-water-600" />
          <span className="truncate">{product.store?.name ?? 'Local store'}</span>
        </div>
        <button type="button" onClick={onSelect} className="mt-2 text-left">
          <h3 className="line-clamp-2 text-sm font-extrabold leading-5 text-navy-950 group-hover:text-primary-700">{product.name}</h3>
        </button>
        <div className="mt-2 flex items-center gap-1 text-xs text-gray-500">
          <Star className="h-3.5 w-3.5 fill-sun-300 text-sun-500" />
          <span className="font-semibold text-navy-800">{product.rating_average > 0 ? product.rating_average.toFixed(1) : 'New'}</span>
          <span>· {product.unit}</span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div>
            <p className="text-lg font-black text-navy-950">R{Number(product.price).toFixed(2)}</p>
            <p className="text-[11px] text-gray-400">per {product.unit}</p>
          </div>

          {quantity > 0 ? (
            <div className="flex h-9 items-center overflow-hidden rounded-lg border border-water-200 bg-water-50">
              <button type="button" onClick={onDecrease} className="grid h-9 w-9 place-items-center text-water-800 hover:bg-water-100" aria-label={`Remove one ${product.name}`}>
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-7 text-center text-sm font-black text-navy-950">{quantity}</span>
              <button type="button" onClick={onAdd} className="grid h-9 w-9 place-items-center text-water-800 hover:bg-water-100" aria-label={`Add another ${product.name}`}>
                <Plus className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAdd}
              disabled={product.stock === 0}
              className="grid h-9 w-9 place-items-center rounded-lg bg-primary-600 text-white shadow-[0_8px_18px_rgba(249,115,22,0.24)] transition hover:-translate-y-0.5 hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:shadow-none disabled:hover:translate-y-0"
              aria-label={product.stock === 0 ? `${product.name} is out of stock` : `Add ${product.name} to basket`}
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export function StoreCard({ store }: { store: MarketplaceStore }): React.JSX.Element {
  return (
    <article className="group relative min-h-[200px] overflow-hidden rounded-lg border border-white/80 bg-navy-950 shadow-card">
      <Image
        src={store.banner_url ?? '/images/kasivibes-marketplace-hero.png'}
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, 50vw"
        className="object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,12,24,0.97)_0%,rgba(7,12,24,0.82)_48%,rgba(7,12,24,0.48)_100%)]" />
      <div className="relative flex min-h-[200px] max-w-sm flex-col justify-end p-5 text-white">
        <div className="mb-auto flex items-center gap-2 text-xs font-bold uppercase">
          <span className="rounded-md bg-water-700 px-2 py-1 text-white">Open</span>
          <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-sun-300 text-sun-300" /> {store.rating_average.toFixed(1)}</span>
        </div>
        <h3 className="text-xl font-black">{store.name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-white/90">{store.description}</p>
        <div className="mt-3 flex items-center justify-between text-xs font-medium text-white/90">
          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {store.address}</span>
          <ChevronRight className="h-4 w-4" />
        </div>
      </div>
    </article>
  )
}

export function SupplierCard({
  supplier,
  active = false,
  onSelect,
}: {
  supplier: MarketplaceSupplier
  active?: boolean
  onSelect: () => void
}): React.JSX.Element {
  const store = supplier.store

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={[
        'group relative min-h-[190px] overflow-hidden rounded-lg border text-left shadow-card transition-all duration-300',
        active
          ? 'border-primary-500 ring-2 ring-primary-200'
          : 'border-white/80 hover:-translate-y-1 hover:border-water-200',
      ].join(' ')}
    >
      <Image
        src={supplier.banner_url ?? store?.banner_url ?? '/images/kasivibes-marketplace-hero.png'}
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, 33vw"
        className="object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,12,24,0.97)_0%,rgba(7,12,24,0.82)_48%,rgba(7,12,24,0.48)_100%)]" />
      <div className="relative flex min-h-[190px] flex-col justify-end p-5 text-white">
        <div className="mb-auto flex items-center justify-between gap-3 text-xs font-bold uppercase">
          <span className="rounded-md bg-water-700 px-2 py-1 text-white">{supplier.products_count ?? 0} items</span>
          {active && <span className="grid h-7 w-7 place-items-center rounded-full bg-primary-500"><Check className="h-4 w-4" /></span>}
        </div>
        <h3 className="text-xl font-black">{supplier.business_name}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-white/90">{supplier.description}</p>
        <div className="mt-3 flex items-center justify-between gap-3 text-xs font-medium text-white/90">
          <span className="flex min-w-0 items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{supplier.address}</span></span>
          <span className="flex shrink-0 items-center gap-1"><Star className="h-3.5 w-3.5 fill-sun-300 text-sun-300" /> {supplier.rating_average.toFixed(1)}</span>
        </div>
      </div>
    </button>
  )
}

export function ProductDetailModal({
  product,
  onClose,
  onAdd,
}: {
  product: MarketplaceProduct | null
  onClose: () => void
  onAdd: (product: MarketplaceProduct) => void
}): React.JSX.Element {
  if (!product) return <></>
  const style = categoryStyle(product.category?.slug)
  const Icon = style.icon

  return (
    <Modal open onClose={onClose} title="Product details" maxWidth="lg">
      <div className="space-y-5">
        <div className={['relative grid aspect-[16/9] place-items-center overflow-hidden rounded-lg', style.className].join(' ')}>
          {product.image_url ? (
            <Image src={product.image_url} alt={product.name} fill sizes="(max-width: 640px) 100vw, 32rem" className="object-cover" />
          ) : (
            <Icon className="h-20 w-20 opacity-80" />
          )}
        </div>
        <div>
          <p className="text-xs font-bold uppercase text-water-700">{product.category?.name} · {product.store?.name}</p>
          <h2 className="mt-2 text-2xl font-black text-navy-950">{product.name}</h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">{product.description}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">Price</p><p className="mt-1 font-black text-navy-950">R{product.price.toFixed(2)}</p></div>
          <div className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">Unit</p><p className="mt-1 font-black text-navy-950">{product.unit}</p></div>
          <div className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-500">In stock</p><p className="mt-1 font-black text-navy-950">{product.stock}</p></div>
        </div>
        <Button type="button" size="lg" className="w-full" disabled={product.stock === 0} onClick={() => { onAdd(product); onClose() }}>
          {product.stock === 0 ? <Package className="h-5 w-5" /> : <ShoppingBasket className="h-5 w-5" />} {product.stock === 0 ? 'Out of stock' : 'Add to basket'}
        </Button>
      </div>
    </Modal>
  )
}

export function MarketplaceCheckout({
  open,
  cart,
  onClose,
  onQuantity,
  onPlaced,
}: {
  open: boolean
  cart: CartLine[]
  onClose: () => void
  onQuantity: (product: MarketplaceProduct, quantity: number) => void
  onPlaced: (checkout: MarketplaceCheckoutResult) => void
}): React.JSX.Element {
  const { user } = useAuth()
  const { createOrder, loading } = useCreateMarketplaceOrder()
  const [address, setAddress] = useState(user?.default_location_name ?? '')
  const [lat, setLat] = useState<number | null>(user?.default_latitude ?? null)
  const [lng, setLng] = useState<number | null>(user?.default_longitude ?? null)
  const [locating, setLocating] = useState(false)
  const [currentLocationSelected, setCurrentLocationSelected] = useState(false)
  const [fulfillmentMethod, setFulfillmentMethod] = useState<CreateMarketplaceOrderPayload['fulfillment_method']>('request_driver')
  const [paymentMethod, setPaymentMethod] = useState<CreateMarketplaceOrderPayload['payment_method']>('pay_on_delivery')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const locationRequestRef = useRef(0)

  useEffect(() => {
    if (open) return

    locationRequestRef.current += 1
    setLocating(false)
  }, [open])

  const total = useMemo(
    () => cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0),
    [cart]
  )
  const supplierGroups = useMemo(() => {
    const groups = new Map<number, { name: string; storeName: string; lines: CartLine[]; subtotal: number }>()

    for (const line of cart) {
      const current = groups.get(line.product.supplier_id) ?? {
        name: line.product.supplier?.business_name ?? line.product.store?.supplier?.business_name ?? 'Local supplier',
        storeName: line.product.store?.name ?? 'Local store',
        lines: [],
        subtotal: 0,
      }
      current.lines.push(line)
      current.subtotal += line.product.price * line.quantity
      groups.set(line.product.supplier_id, current)
    }

    return Array.from(groups.entries())
  }, [cart])

  function useCurrentLocation(): void {
    if (locating) return

    if (!navigator.geolocation) {
      const message = 'Geolocation is not supported by this browser.'
      setLocating(false)
      setError(message)
      toast.error(message)
      return
    }

    const requestId = locationRequestRef.current + 1
    locationRequestRef.current = requestId
    let settled = false

    setLocating(true)
    setCurrentLocationSelected(false)
    setError(null)

    const finishWithError = (message: string): void => {
      if (settled || locationRequestRef.current !== requestId) return
      settled = true
      window.clearTimeout(watchdog)
      setLocating(false)
      setCurrentLocationSelected(false)
      setError(message)
      toast.error(message)
    }

    const watchdog = window.setTimeout(() => {
      finishWithError('Location request timed out. Check your connection and location services, then try again.')
    }, LOCATION_REQUEST_TIMEOUT_MS)

    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (settled || locationRequestRef.current !== requestId) return
          settled = true
          window.clearTimeout(watchdog)

          const { latitude, longitude } = position.coords
          setLat(latitude)
          setLng(longitude)
          setAddress((current) => (
            current.trim()
            || user?.default_location_name?.trim()
            || `Current location (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`
          ))
          setCurrentLocationSelected(true)
          setLocating(false)
          setError(null)
          toast.success('Current location selected')
        },
        (locationError) => finishWithError(geolocationErrorMessage(locationError)),
        {
          enableHighAccuracy: false,
          maximumAge: 5 * 60 * 1000,
          timeout: 10_000,
        }
      )
    } catch {
      finishWithError('The browser could not start location services. Check site permissions and try again.')
    }
  }

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    setError(null)

    if (!address.trim()) {
      setError('Enter the delivery address or area.')
      return
    }
    if (lat === null || lng === null) {
      setError('Set your delivery location before placing the order.')
      return
    }

    try {
      const checkout = await createOrder({
        items: cart.map((line) => ({ product_id: line.product.id, quantity: line.quantity })),
        delivery_type: 'asap',
        fulfillment_method: fulfillmentMethod,
        address: address.trim(),
        lat,
        lng,
        notes: notes.trim() || undefined,
        payment_method: paymentMethod,
      })
      toast.success(`${checkout.order_count} supplier order${checkout.order_count === 1 ? '' : 's'} placed successfully.`)
      onPlaced(checkout)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Your basket" maxWidth="lg">
      <form onSubmit={submit} className="space-y-5">
        <div className="divide-y divide-gray-200 border-y border-gray-200">
          {supplierGroups.map(([supplierId, group]) => (
            <section key={supplierId} className="py-4 first:pt-0 last:pb-0">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-navy-950">{group.name}</p>
                  <p className="truncate text-xs text-gray-500">{group.storeName}</p>
                </div>
                <span className="shrink-0 text-sm font-black text-navy-950">R{group.subtotal.toFixed(2)}</span>
              </div>
              <div className="space-y-2">
                {group.lines.map((line) => (
                  <div key={line.product.id} className="flex items-center gap-3 rounded-lg bg-gray-50/80 p-3">
                    <div className={['grid h-11 w-11 shrink-0 place-items-center rounded-lg', categoryStyle(line.product.category?.slug).className].join(' ')}>
                      <Package className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-navy-950">{line.product.name}</p>
                      <p className="text-xs text-gray-500">R{line.product.price.toFixed(2)} · {line.product.unit}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => onQuantity(line.product, line.quantity - 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-gray-200 bg-white" aria-label={`Remove one ${line.product.name}`}><Minus className="h-3.5 w-3.5" /></button>
                      <span className="w-6 text-center text-sm font-bold">{line.quantity}</span>
                      <button type="button" onClick={() => onQuantity(line.product, line.quantity + 1)} className="grid h-8 w-8 place-items-center rounded-lg border border-gray-200 bg-white" aria-label={`Add another ${line.product.name}`}><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="rounded-lg bg-navy-950 p-4 text-white">
          <div className="flex items-center justify-between text-sm font-medium text-white/90"><span>Products</span><span>R{total.toFixed(2)}</span></div>
          <div className="mt-1 flex items-center justify-between text-sm font-medium text-white/90"><span>Suppliers</span><span>{supplierGroups.length}</span></div>
          <div className="mt-1 flex items-center justify-between text-sm font-medium text-white/90"><span>Delivery</span><span>Calculated per supplier</span></div>
          <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3"><span className="font-bold">Total</span><span className="text-xl font-black">R{total.toFixed(2)}</span></div>
        </div>

        <Input label="Delivery address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="House number, street and area" required />

        <Button
          type="button"
          onClick={useCurrentLocation}
          loading={locating}
          variant="secondary"
          className="w-full"
        >
          <MapPin className="h-4 w-4" /> {locating ? 'Getting Location...' : 'Use My Current Location'}
        </Button>

        {currentLocationSelected && lat !== null && lng !== null && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-green-100 text-green-700">
                <MapPin className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-green-800">Current location selected</p>
                <p className="text-xs text-green-700">Coordinates: {lat.toFixed(6)}, {lng.toFixed(6)}</p>
              </div>
              <Check className="h-5 w-5 shrink-0 text-green-700" />
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Delivery method"
            value={fulfillmentMethod}
            onChange={(event) => setFulfillmentMethod(event.target.value as CreateMarketplaceOrderPayload['fulfillment_method'])}
            options={[
              { value: 'request_driver', label: 'KasiVibes driver' },
              { value: 'supplier_delivery', label: 'Store delivery' },
            ]}
          />
          <Select
            label="Payment"
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value as CreateMarketplaceOrderPayload['payment_method'])}
            options={[
              { value: 'pay_on_delivery', label: 'Pay on delivery' },
              { value: 'payfast', label: 'PayFast' },
            ]}
          />
        </div>
        <Textarea label="Order note" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional instructions for the store or driver" />

        {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

        <Button type="submit" loading={loading} disabled={cart.length === 0} size="lg" className="w-full">
          <CircleGauge className="h-5 w-5" /> Place {supplierGroups.length} supplier order{supplierGroups.length === 1 ? '' : 's'}
        </Button>
      </form>
    </Modal>
  )
}
