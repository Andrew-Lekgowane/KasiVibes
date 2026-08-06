'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { LocationPicker } from '@/components/maps/LocationPicker'
import { authApi, orderApi, getErrorFields, getErrorMessage } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import type {
  CreateOrderPayload,
  CustomerPaymentMethod,
  DeliveryType,
  PriceListPrice,
  PublicPricing,
  PurifiedWaterProduct,
  PurifiedWaterSupplier,
  SavedLocation,
  WaterType,
} from '@/lib/types'

// ─── Constants ────────────────────────────────────────────────────────────────

const DELIVERY_TYPE_OPTIONS: SelectOption[] = [
  { value: 'asap',      label: 'As Soon As Possible (ASAP)' },
  { value: 'scheduled', label: 'Scheduled Delivery'         },
]

const WATER_TYPE_CLEAN: WaterType = 'clean_drinkable_water'
const WATER_TYPE_PURIFIED: WaterType = 'purified_water'

const WATER_TYPE_OPTIONS: SelectOption[] = [
  { value: WATER_TYPE_CLEAN, label: 'Clean Drinkable Water' },
  { value: WATER_TYPE_PURIFIED, label: 'Purified Water' },
]

const MAX_SAVED_LOCATIONS = 3

function fmt(amount: number) {
  return `R ${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function initials(value: string | null | undefined): string {
  const parts = (value ?? '').trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1
    ? `${parts[0][0]}${parts[1][0]}`
    : (parts[0] ?? 'PW').slice(0, 2)

  return letters.toUpperCase()
}

function purifiedProductName(product: PurifiedWaterProduct): string {
  return product.product_name?.trim() || product.brand_name
}

// ─── Utility: generate unique location ID
function generateLocationId(): string {
  return `loc_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

// ─── Tank item ────────────────────────────────────────────────────────────────

interface TankItem {
  id: number
  price_id: number | ''
}

// ─── Form state shape ─────────────────────────────────────────────────────────

interface OrderFormState {
  water_type: WaterType
  price_list_category_id: number | ''
  tanks: TankItem[]
  selected_purified_supplier_id: number | null
  purified_quantities: Record<number, number>
  delivery_type: DeliveryType
  scheduled_at: string
  address: string
  lat: number | null
  lng: number | null
  notes: string
  save_location: boolean
  payment_method: CustomerPaymentMethod
}

let nextTankId = 1

function makeInitialState(): OrderFormState {
  return {
    water_type: WATER_TYPE_CLEAN,
    price_list_category_id: '',
    tanks:         [{ id: nextTankId++, price_id: '' }],
    selected_purified_supplier_id: null,
    purified_quantities: {},
    delivery_type: 'asap',
    scheduled_at:  '',
    address:       '',
    lat:           null,
    lng:           null,
    notes:         '',
    save_location: false,
    payment_method: 'pay_on_delivery',
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

interface OrderFormProps {
  onClose?: () => void
}

export function OrderForm({ onClose }: OrderFormProps): React.JSX.Element {
  const router = useRouter()

  const { user, setUser } = useAuth()
  const [loading, setLoading]             = useState<boolean>(false)
  const [pricing, setPricing]             = useState<PublicPricing | null>(null)
  const [pricingError, setPricingError]   = useState<string | null>(null)
  const [form, setForm]                   = useState<OrderFormState>(makeInitialState)
  const [errors, setErrors]               = useState<Partial<Record<string, string>>>({})
  const [supplierProducts, setSupplierProducts] = useState<PurifiedWaterProduct[]>([])
  const [supplierProductsLoading, setSupplierProductsLoading] = useState(false)
  const [supplierProductsError, setSupplierProductsError] = useState<string | null>(null)
  const [locationLoading, setLocationLoading] = useState<boolean>(false)
  const [locationNameInput, setLocationNameInput] = useState<string>('')
  const [showLocationNameModal, setShowLocationNameModal] = useState<boolean>(false)
  const [showSavedLocationDropdown, setShowSavedLocationDropdown] = useState<boolean>(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [activeSavedLocationId, setActiveSavedLocationId] = useState<string | null>(null)

  // Fetch prices from backend on mount
  useEffect(() => {
    let cancelled = false

    orderApi.pricing()
      .then((data) => {
        if (cancelled) return
        setPricing(data)
      })
      .catch((e) => {
        if (!cancelled) setPricingError(getErrorMessage(e))
      })

    return () => {
      cancelled = true
    }
  }, [])

  const priceListOptions: SelectOption[] = [
    { value: '', label: 'Select Price List' },
    ...(pricing?.price_list_categories ?? [])
      .filter((category) => category.id !== null)
      .map((category) => ({
        value: category.id as number,
        label: category.name,
      })),
  ]

  const selectedCategory = (pricing?.price_list_categories ?? [])
    .find((category) => category.id === form.price_list_category_id) ?? null

  const selectedPrices = selectedCategory?.prices.filter((price) => price.id !== null) ?? []
  const selectedPriceById = new Map<number, PriceListPrice>(
    selectedPrices.map((price) => [price.id as number, price])
  )
  const purifiedSuppliers = pricing?.purified_water_suppliers?.filter((supplier) => supplier.is_active) ?? []
  const selectedPurifiedSupplier = purifiedSuppliers.find(
    (supplier) => supplier.id === form.selected_purified_supplier_id
  ) ?? null
  const selectedSupplierProducts = supplierProducts.filter((product) => product.is_active)

  const quantityOptions: SelectOption[] = [
    { value: '', label: 'Select Water Option' },
    ...selectedPrices.map((price) => ({
      value: price.id as number,
      label: `${price.quantity} — ${fmt(Number(price.price))}`,
    })),
  ]

  const cleanWaterTotal = pricing
    ? form.tanks.reduce((sum, t) => {
        const p = typeof t.price_id === 'number' ? selectedPriceById.get(t.price_id) : undefined
        return sum + (p ? Number(p.price) : 0)
      }, 0)
    : 0
  const selectedPurifiedRows = selectedSupplierProducts
    .map((product) => ({
      product,
      quantity: form.purified_quantities[product.id] ?? 0,
      unitPrice: Number(product.selling_price),
    }))
    .filter((row) => row.quantity > 0)
  const purifiedWaterTotal = selectedPurifiedRows.reduce((sum, row) => (
    sum + row.unitPrice * row.quantity
  ), 0)
  const totalPrice = form.water_type === WATER_TYPE_PURIFIED ? purifiedWaterTotal : cleanWaterTotal

  const allTanksSelected = form.water_type === WATER_TYPE_CLEAN
    && form.price_list_category_id !== ''
    && form.tanks.every((t) => t.price_id !== '')
  const hasPurifiedSelection = form.water_type === WATER_TYPE_PURIFIED && selectedPurifiedRows.length > 0
  const hasPricedSelection = allTanksSelected || hasPurifiedSelection
  const savedLocations = user?.saved_locations ?? []
  const activeSavedLocation = user?.saved_locations?.find((loc) => loc.id === activeSavedLocationId) ?? null
  const registeredArea = user?.default_location_name?.trim() ?? ''

  function setField<K extends keyof OrderFormState>(field: K, value: OrderFormState[K]): void {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function clearError(field: string): void {
    setErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function setTankSize(tankId: number, qty: number | ''): void {
    setForm((prev) => ({
      ...prev,
      tanks: prev.tanks.map((t) => (t.id === tankId ? { ...t, price_id: qty } : t)),
    }))
  }

  function setWaterType(value: WaterType): void {
    setForm((prev) => ({
      ...prev,
      water_type: value,
      selected_purified_supplier_id: value === WATER_TYPE_PURIFIED ? prev.selected_purified_supplier_id : null,
      purified_quantities: value === WATER_TYPE_PURIFIED ? prev.purified_quantities : {},
    }))
    if (value === WATER_TYPE_CLEAN) {
      setSupplierProducts([])
      setSupplierProductsError(null)
      setSupplierProductsLoading(false)
    }
    setErrors((prev) => {
      const next = { ...prev }
      delete next.water_type
      delete next.price_list_category_id
      delete next.tanks
      delete next.purified_supplier
      delete next.purified_items
      return next
    })
  }

  function setPurifiedQuantity(productId: number, quantity: number): void {
    const nextQuantity = Math.max(0, Math.min(99, quantity))

    setForm((prev) => {
      const quantities = { ...prev.purified_quantities }
      if (nextQuantity === 0) {
        delete quantities[productId]
      } else {
        quantities[productId] = nextQuantity
      }
      return { ...prev, purified_quantities: quantities }
    })
    clearError('purified_items')
    clearError('purified_supplier')
  }

  function adjustPurifiedQuantity(productId: number, delta: number): void {
    setPurifiedQuantity(productId, (form.purified_quantities[productId] ?? 0) + delta)
  }

  async function selectPurifiedSupplier(supplier: PurifiedWaterSupplier): Promise<void> {
    setForm((prev) => ({
      ...prev,
      selected_purified_supplier_id: supplier.id,
      purified_quantities: {},
    }))
    setSupplierProducts([])
    setSupplierProductsError(null)
    clearError('purified_supplier')
    clearError('purified_items')
    setSupplierProductsLoading(true)

    try {
      const products = await orderApi.purifiedWaterProducts(supplier.id)
      setSupplierProducts(products)
    } catch (err) {
      const message = getErrorMessage(err)
      setSupplierProductsError(message)
      toast.error(message)
    } finally {
      setSupplierProductsLoading(false)
    }
  }

  function changePurifiedSupplier(): void {
    setForm((prev) => ({
      ...prev,
      selected_purified_supplier_id: null,
      purified_quantities: {},
    }))
    setSupplierProducts([])
    setSupplierProductsError(null)
    setSupplierProductsLoading(false)
    clearError('purified_supplier')
    clearError('purified_items')
  }

  function setPriceListCategory(value: string): void {
    const categoryId = value === '' ? '' : Number(value)
    setForm((prev) => ({
      ...prev,
      price_list_category_id: categoryId,
      tanks: [{ id: nextTankId++, price_id: '' }],
    }))
    clearError('price_list_category_id')
  }

  function getCurrentLocation(): void {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser.')
      return
    }
    setLocationLoading(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        setField('lat', latitude)
        setField('lng', longitude)
        setActiveSavedLocationId(null)
        setShowSavedLocationDropdown(false)
        clearError('location')
        toast.success('Current location selected')
        setLocationLoading(false)
      },
      (error) => {
        let message = 'Unable to retrieve your location.'
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message = 'Location access denied by user.'
            break
          case error.POSITION_UNAVAILABLE:
            message = 'Location information is unavailable.'
            break
          case error.TIMEOUT:
            message = 'Location request timed out.'
            break
        }
        toast.error(message)
        setLocationLoading(false)
      }
    )
  }

  function addTank(): void {
    setForm((prev) => ({
      ...prev,
      tanks: [...prev.tanks, { id: nextTankId++, price_id: '' }],
    }))
  }

  function removeTank(tankId: number): void {
    setForm((prev) => ({
      ...prev,
      tanks: prev.tanks.filter((t) => t.id !== tankId),
    }))
  }

  async function saveCurrentLocationWithName(): Promise<void> {
    if (!locationNameInput.trim()) {
      toast.error('Please enter a name for this location')
      return
    }

    if (form.lat === null || form.lng === null) {
      toast.error('No location to save')
      return
    }

    if (!user) return

    const savedLocs = user.saved_locations ?? []
    if (savedLocs.length >= MAX_SAVED_LOCATIONS) {
      toast.error(`Maximum ${MAX_SAVED_LOCATIONS} locations allowed`)
      return
    }

    const newLocation: SavedLocation = {
      id: generateLocationId(),
      name: locationNameInput.trim(),
      latitude: form.lat,
      longitude: form.lng,
    }

    try {
      const updated = await authApi.updateLocations({
        default_latitude: form.lat,
        default_longitude: form.lng,
        saved_locations: [...savedLocs, newLocation],
      })

      setUser(updated)
      setLocationNameInput('')
      setShowLocationNameModal(false)
      setShowSavedLocationDropdown(false)
      setActiveSavedLocationId(newLocation.id)
      toast.success(`Location "${newLocation.name}" saved`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  function loadSavedLocation(location: SavedLocation): void {
    setField('lat', location.latitude)
    setField('lng', location.longitude)
    setActiveSavedLocationId(location.id)
    setShowSavedLocationDropdown(false)
    clearError('location')
    toast.success(`Using saved location: ${location.name}`)
  }

  async function confirmDeleteLocation(locationId: string): Promise<void> {
    if (!user) return

    const saved_locations = (user.saved_locations ?? []).filter((loc) => loc.id !== locationId)

    try {
      const updated = await authApi.updateLocations({ saved_locations })
      setUser(updated)
      if (activeSavedLocationId === locationId) {
        setActiveSavedLocationId(null)
        setField('lat', null)
        setField('lng', null)
      }
      if (saved_locations.length === 0) {
        setShowSavedLocationDropdown(false)
      }
      setDeleteConfirmId(null)
      toast.success('Location deleted')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  function validate(): boolean {
    const e: Record<string, string> = {}
    if (form.water_type === WATER_TYPE_CLEAN) {
      if (form.price_list_category_id === '') {
        e.price_list_category_id = 'Select a price list first.'
      }
      if (!form.tanks.length) e.tanks = 'Add at least one tank.'
      form.tanks.forEach((t, i) => {
        if (t.price_id === '') e[`tank_${i}`] = 'Select a size for each tank.'
      })
    } else if (purifiedSuppliers.length === 0) {
      e.purified_supplier = 'No purified water suppliers are available right now.'
    } else if (!form.selected_purified_supplier_id) {
      e.purified_supplier = 'Choose a purified water supplier first.'
    } else if (supplierProductsLoading) {
      e.purified_items = 'Supplier products are still loading.'
    } else if (supplierProductsError) {
      e.purified_items = supplierProductsError
    } else if (selectedSupplierProducts.length === 0) {
      e.purified_items = 'No purified water products are available from this supplier right now.'
    } else if (selectedPurifiedRows.length === 0) {
      e.purified_items = 'Choose at least one purified water product.'
    }
    if (form.lat === null || form.lng === null) {
      e.location = 'Please select a delivery location using your current location or a saved location.'
    }
    if (!form.address.trim()) {
      e.address = 'Enter the place or area name for this delivery.'
    }
    if (form.delivery_type === 'scheduled' && !form.scheduled_at) {
      e.scheduled_at = 'A date and time is required for scheduled deliveries.'
    }
    if (form.payment_method === 'payfast' && !pricing?.customer_payfast_enabled) {
      e.payment_method = pricing?.customer_payfast_disabled_message ?? 'Online payments are not available right now.'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function submitHostedPayment(actionUrl: string, fields: Record<string, string>): void {
    const hostedForm = document.createElement('form')
    hostedForm.method = 'POST'
    hostedForm.action = actionUrl
    hostedForm.style.display = 'none'

    Object.entries(fields).forEach(([name, value]) => {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      input.value = value
      hostedForm.appendChild(input)
    })

    document.body.appendChild(hostedForm)
    hostedForm.submit()
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const payload: CreateOrderPayload = {
        water_type: form.water_type,
        delivery_type: form.delivery_type,
        payment_method: form.payment_method,
        address: form.address.trim(),
        ...(form.lat !== null && { lat: form.lat }),
        ...(form.lng !== null && { lng: form.lng }),
        ...(form.notes         && { notes: form.notes }),
        ...(form.delivery_type === 'scheduled' && { scheduled_at: form.scheduled_at }),
        ...(form.save_location && { save_location: form.save_location }),
      }

      if (form.water_type === WATER_TYPE_CLEAN) {
        payload.price_list_category_id = Number(form.price_list_category_id)
        payload.items = form.tanks.map((t) => ({ price_id: Number(t.price_id) }))
      } else {
        payload.purified_items = selectedPurifiedRows.map((row) => ({
          purified_water_product_id: row.product.id,
          quantity: row.quantity,
        }))
      }

      const order = await orderApi.create(payload)
      if (form.save_location && form.lat !== null && form.lng !== null) {
        const updated = await authApi.updateLocations({
          default_latitude: form.lat,
          default_longitude: form.lng,
          saved_locations: user?.saved_locations ?? [],
        })
        setUser(updated)
      }

      if (form.payment_method === 'payfast') {
        const init = await orderApi.initiatePayfastPayment(order.id)
        toast.success('Order placed. Redirecting to secure payment...')
        submitHostedPayment(init.action_url, init.fields)
        return
      }

      toast.success('Order placed successfully!')
      if (onClose) onClose()
      else router.push('/customer/orders')
    } catch (err) {
      const fieldErrors = getErrorFields(err)
      const nextErrors: Record<string, string> = {}

      if (fieldErrors.address) {
        nextErrors.address = fieldErrors.address
      }

      if (fieldErrors.lat || fieldErrors.lng) {
        nextErrors.location = Array.from(new Set([fieldErrors.lat, fieldErrors.lng].filter(Boolean))).join(' ')
      }

      if (fieldErrors.scheduled_at) {
        nextErrors.scheduled_at = fieldErrors.scheduled_at
      }

      if (fieldErrors.payment_method) {
        nextErrors.payment_method = fieldErrors.payment_method
      }

      if (fieldErrors.price_list_category_id) {
        nextErrors.price_list_category_id = fieldErrors.price_list_category_id
      }

      const purifiedItemsError = fieldErrors.purified_items
        ?? Object.entries(fieldErrors).find(([field]) => field.startsWith('purified_items.'))?.[1]
      if (purifiedItemsError) {
        nextErrors.purified_items = purifiedItemsError
      }

      if (fieldErrors.purified_supplier) {
        nextErrors.purified_supplier = fieldErrors.purified_supplier
      }

      if (Object.keys(nextErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...nextErrors }))
      }

      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const minScheduled = new Date()
  minScheduled.setMinutes(minScheduled.getMinutes() + 5)

  if (pricingError) {
    return <p className="text-red-500 text-sm">Failed to load pricing: {pricingError}</p>
  }

  if (!pricing) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-water-600" />
      </div>
    )
  }

  return (
    <form onSubmit={(e) => { void handleSubmit(e) }} className="space-y-5">
      <Select
        label="Water Type"
        value={form.water_type}
        options={WATER_TYPE_OPTIONS}
        required
        onChange={(e) => setWaterType(e.target.value as WaterType)}
      />

      {form.water_type === WATER_TYPE_CLEAN ? (
        <>
          <Select
            label="Select Price List"
            value={form.price_list_category_id}
            options={priceListOptions}
            error={errors.price_list_category_id}
            required
            onChange={(e) => setPriceListCategory(e.target.value)}
          />

          {/* Tank rows */}
          {selectedCategory ? (
          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-700">
              Water Options {form.tanks.length > 1 && <span className="text-gray-400">({form.tanks.length} options)</span>}
            </label>

            {form.tanks.map((tank, idx) => (
              <div key={tank.id} className="flex items-center gap-2">
                <div className="flex-1">
                  <Select
                    label={form.tanks.length > 1 ? `Option ${idx + 1}` : undefined}
                    value={tank.price_id}
                    options={quantityOptions}
                    error={errors[`tank_${idx}`]}
                    onChange={(e) => {
                      setTankSize(tank.id, e.target.value === '' ? '' : Number(e.target.value))
                      clearError(`tank_${idx}`)
                    }}
                  />
                </div>
                {form.tanks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTank(tank.id)}
                    className="mt-1 p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove tank"
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                )}
              </div>
            ))}

            {errors.tanks && <p className="text-sm text-red-500">{errors.tanks}</p>}

            <button
              type="button"
              onClick={addTank}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-water-600 hover:text-water-800 transition-colors"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Another Tank
            </button>
          </div>
          ) : (
            <div className="rounded-lg border border-water-100 bg-water-50 px-4 py-3 text-sm text-water-800">
              Select a price list to view available water options.
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {!selectedPurifiedSupplier ? (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-gray-700">Purified Water Suppliers</label>

              {purifiedSuppliers.length === 0 ? (
                <div className="rounded-lg border border-yellow-100 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                  No purified water suppliers are available right now.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {purifiedSuppliers.map((supplier) => {
                    const hasProducts = supplier.active_products_count === null
                      || supplier.active_products_count === undefined
                      || supplier.active_products_count > 0

                    return (
                      <div
                        key={supplier.id}
                        className="rounded-lg border border-water-100 bg-white px-4 py-4 shadow-sm transition hover:border-water-200 hover:bg-water-50/40"
                      >
                        <div className="mx-auto h-20 w-20 overflow-hidden rounded-lg border border-water-100 bg-water-50">
                          {supplier.logo_url ? (
                            <img src={supplier.logo_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-lg font-black text-water-700">
                              {initials(supplier.supplier_name)}
                            </div>
                          )}
                        </div>
                        <div className="mt-3 min-w-0 text-center">
                          <p className="truncate text-sm font-bold text-navy-900">{supplier.supplier_name}</p>
                          {supplier.description && (
                            <p className="mt-1 line-clamp-2 text-xs text-gray-500">{supplier.description}</p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="mt-4 w-full"
                          disabled={!hasProducts || supplierProductsLoading}
                          loading={supplierProductsLoading && form.selected_purified_supplier_id === supplier.id}
                          onClick={() => void selectPurifiedSupplier(supplier)}
                        >
                          {hasProducts ? 'View Products' : 'No Products'}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}

              {errors.purified_supplier && <p className="text-sm text-red-500">{errors.purified_supplier}</p>}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 rounded-lg border border-water-100 bg-water-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-water-600">Selected Supplier</p>
                  <p className="truncate text-sm font-bold text-navy-900">{selectedPurifiedSupplier.supplier_name}</p>
                </div>
                <Button type="button" size="sm" variant="secondary" onClick={changePurifiedSupplier}>
                  Change Supplier
                </Button>
              </div>

              <label className="block text-sm font-medium text-gray-700">Purified Water Products</label>

              {supplierProductsLoading ? (
                <div className="flex items-center justify-center rounded-lg border border-water-100 bg-white py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-water-600" />
                </div>
              ) : supplierProductsError ? (
                <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {supplierProductsError}
                </div>
              ) : selectedSupplierProducts.length === 0 ? (
                <div className="rounded-lg border border-yellow-100 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                  No purified water products are available from this supplier right now.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {selectedSupplierProducts.map((product) => {
                    const quantity = form.purified_quantities[product.id] ?? 0
                    const price = Number(product.selling_price)
                    const productName = purifiedProductName(product)

                    return (
                      <div
                        key={product.id}
                        className={[
                          'rounded-lg border px-3 py-3 transition',
                          quantity > 0 ? 'border-water-400 bg-water-50 ring-1 ring-water-100' : 'border-water-100 bg-white hover:bg-water-50/40',
                        ].join(' ')}
                      >
                        <div className="flex gap-3">
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-water-100 bg-water-50">
                            {product.image_url ? (
                              <img
                                src={product.image_url}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-sm font-bold text-water-700">
                                {initials(productName)}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-navy-900">{productName}</p>
                            <p className="mt-0.5 text-xs font-semibold text-water-700">{product.water_size}</p>
                            <p className="mt-1 text-sm font-bold text-green-700">{fmt(price)}</p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3">
                          <span className="text-xs font-medium text-gray-500">Quantity</span>
                          <div className="grid grid-cols-[36px_44px_36px] items-center overflow-hidden rounded-lg border border-water-100 bg-white">
                            <button
                              type="button"
                              disabled={quantity <= 0}
                              onClick={() => adjustPurifiedQuantity(product.id, -1)}
                              className="grid h-9 place-items-center text-lg font-bold text-water-700 hover:bg-water-50 disabled:cursor-not-allowed disabled:text-gray-300"
                              aria-label={`Decrease ${productName} ${product.water_size}`}
                            >
                              -
                            </button>
                            <span className="grid h-9 place-items-center border-x border-water-100 text-sm font-bold text-navy-900 tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustPurifiedQuantity(product.id, 1)}
                              className="grid h-9 place-items-center text-lg font-bold text-water-700 hover:bg-water-50"
                              aria-label={`Increase ${productName} ${product.water_size}`}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {errors.purified_items && <p className="text-sm text-red-500">{errors.purified_items}</p>}
            </div>
          )}
        </div>
      )}

      {/* Price summary */}
      {hasPricedSelection && totalPrice > 0 && (
        <div className="rounded-lg bg-water-50 border border-water-100 px-4 py-3">
          {form.water_type === WATER_TYPE_CLEAN && form.tanks.length > 1 && (
            <ul className="text-sm text-water-600 mb-2 space-y-0.5">
              {form.tanks.map((t, i) => {
                const p = typeof t.price_id === 'number' ? selectedPriceById.get(t.price_id) : undefined
                return (
                  <li key={t.id} className="flex justify-between">
                    <span>Option {i + 1}: {p?.quantity ?? 'Selected option'}</span>
                    <span>{fmt(Number(p?.price ?? 0))}</span>
                  </li>
                )
              })}
            </ul>
          )}
          {form.water_type === WATER_TYPE_PURIFIED && (
            <ul className="text-sm text-water-600 mb-2 space-y-0.5">
              {selectedPurifiedRows.map((row) => (
                <li key={row.product.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {purifiedProductName(row.product)} {row.product.water_size} x {row.quantity}
                  </span>
                  <span className="shrink-0">{fmt(row.unitPrice * row.quantity)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center justify-between">
            <span className="text-sm text-water-700 font-medium">
              {form.water_type === WATER_TYPE_PURIFIED || form.tanks.length > 1 ? 'Total Price' : 'Delivery Price'}
            </span>
            <span className="text-lg font-bold text-water-800">{fmt(totalPrice)}</span>
          </div>
          <p className="text-xs text-water-500 mt-1">
            {form.water_type === WATER_TYPE_PURIFIED
              ? `${selectedPurifiedSupplier?.supplier_name ?? 'Purified Water'} · ${selectedPurifiedRows.length} selected product${selectedPurifiedRows.length === 1 ? '' : 's'}.`
              : (
                <>
                  {selectedCategory?.name ?? 'Selected price list'}
                  {form.tanks.length === 1 && typeof form.tanks[0].price_id === 'number'
                    ? ` · ${selectedPriceById.get(form.tanks[0].price_id)?.quantity ?? 'Selected option'} delivered to your location.`
                    : ` · ${form.tanks.length} selected options.`
                  }
                </>
              )
            }
          </p>
        </div>
      )}

      <div className="space-y-3 rounded-lg border border-water-100 bg-white px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-navy-900">Payment</p>
          <p className="text-xs text-gray-500">Choose how you want to pay for this order.</p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setField('payment_method', 'pay_on_delivery')}
            className={[
              'rounded-lg border px-3 py-3 text-left transition',
              form.payment_method === 'pay_on_delivery'
                ? 'border-water-500 bg-water-50 ring-1 ring-water-200'
                : 'border-gray-200 hover:border-water-200 hover:bg-water-50/50',
            ].join(' ')}
          >
            <span className="block text-sm font-bold text-navy-900">Pay on delivery</span>
            <span className="mt-1 block text-xs text-gray-500">Pay the driver when your water arrives.</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!pricing.customer_payfast_enabled) {
                toast.error(pricing.customer_payfast_disabled_message)
                return
              }
              setField('payment_method', 'payfast')
            }}
            className={[
              'rounded-lg border px-3 py-3 text-left transition',
              form.payment_method === 'payfast'
                ? 'border-water-500 bg-water-50 ring-1 ring-water-200'
                : 'border-gray-200 hover:border-water-200 hover:bg-water-50/50',
              !pricing.customer_payfast_enabled ? 'opacity-60' : '',
            ].join(' ')}
          >
            <span className="block text-sm font-bold text-navy-900">Pay now</span>
            <span className="mt-1 block text-xs text-gray-500">Use secure online payment before delivery.</span>
          </button>
        </div>

        {!pricing.customer_payfast_enabled && (
          <div className="rounded-lg border border-yellow-100 bg-yellow-50 px-3 py-2">
            <p className="text-xs font-semibold text-yellow-900">Pay now unavailable</p>
            <p className="text-sm text-yellow-800">{pricing.customer_payfast_disabled_message}</p>
          </div>
        )}
        {errors.payment_method && <p className="text-sm text-red-500">{errors.payment_method}</p>}
      </div>

      <Select
        label="Delivery Type"
        value={form.delivery_type}
        options={DELIVERY_TYPE_OPTIONS}
        onChange={(e) => setField('delivery_type', e.target.value as DeliveryType)}
      />

      {form.delivery_type === 'scheduled' && (
        <Input
          label="Scheduled Date &amp; Time"
          type="datetime-local"
          value={form.scheduled_at}
          error={errors.scheduled_at}
          min={minScheduled.toISOString().slice(0, 16)}
          onChange={(e) => setField('scheduled_at', e.target.value)}
        />
      )}


       <Button
          type="button"
          onClick={getCurrentLocation}
          loading={locationLoading}
          variant="secondary"
          className="w-full"
        >
          {locationLoading ? 'Getting Location...' : 'Use My Current Location'}
        </Button>



        {form.lat !== null && form.lng !== null && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-green-800">
                    {activeSavedLocation ? `Using saved location: ${activeSavedLocation.name}` : 'Current location selected'}
                  </p>
                  <p className="text-xs text-green-600">
                    Coordinates: {form.lat.toFixed(6)}, {form.lng.toFixed(6)}
                  </p>
                </div>
              </div>
              {activeSavedLocation ? (
                <div className="rounded-md border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700">
                  Already saved
                </div>
              ) : (user?.saved_locations?.length ?? 0) >= MAX_SAVED_LOCATIONS ? (
                <button
                  type="button"
                  disabled
                  className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 cursor-not-allowed"
                >
                  Delete one saved location to add a new one
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLocationNameModal(true)}
                  className="rounded-md border border-green-200 bg-white px-3 py-2 text-xs font-medium text-green-600 hover:bg-green-50 transition whitespace-nowrap"
                >
                  Save Location
                </button>
              )}
            </div>
          </div>
        )}

        {/* <div className="flex items-center">
          <input
            id="save-location"
            type="checkbox"
            checked={form.save_location}
            onChange={(e) => setField('save_location', e.target.checked)}
            className="h-4 w-4 text-water-600 focus:ring-water-500 border-gray-300 rounded"
          />
          <label htmlFor="save-location" className="ml-2 block text-sm text-gray-900">
            Save as default location for this order
          </label>
        </div> */}



      {/* <LocationPicker
        key={form.lat !== null && form.lng !== null ? `${form.lat}-${form.lng}` : 'location-picker-default'}
        defaultLat={form.lat ?? undefined}
        defaultLng={form.lng ?? undefined}
        onLocationSelect={(lat, lng, address) => {
          setField('lat',     lat)
          setField('lng',     lng)
          setField('address', address)
        }}
        error={errors.location}
      /> */}

      <div className="space-y-3">
        {savedLocations.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSavedLocationDropdown((open) => !open)}
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-purple-100 bg-purple-50 px-4 py-3 text-left text-sm font-semibold text-purple-900 transition hover:bg-purple-100"
            >
              <span>Saved locations ({savedLocations.length}/{MAX_SAVED_LOCATIONS})</span>
              <span className="flex items-center gap-2 text-xs font-medium text-purple-700">
                {activeSavedLocation ? activeSavedLocation.name : 'Select'}
                <svg
                  className={`h-4 w-4 transition-transform ${showSavedLocationDropdown ? 'rotate-180' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </button>

            {showSavedLocationDropdown && (
              <div className="mt-2 space-y-2 rounded-lg border border-purple-100 bg-white p-2 shadow-lg">
                {savedLocations.map((loc) => (
                  <div
                    key={loc.id}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2 py-2 transition ${loc.id === activeSavedLocationId ? 'bg-purple-50 ring-1 ring-purple-200' : 'hover:bg-gray-50'}`}
                  >
                    <button
                      type="button"
                      onClick={() => loadSavedLocation(loc)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className={`block truncate text-sm font-semibold ${loc.id === activeSavedLocationId ? 'text-purple-800' : 'text-gray-800'}`}>
                        {loc.name}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)}
                      </span>
                    </button>

                    {loc.id === activeSavedLocationId && (
                      <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
                        Selected
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(loc.id)}
                      className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100 transition"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {errors.location && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {errors.location}
          </div>
        )}

       
      </div>

      {/* Save location with name modal */}
      {showLocationNameModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Save Location</h3>
            <input
              type="text"
              placeholder="e.g. Home, Work, Next door"
              value={locationNameInput}
              onChange={(e) => setLocationNameInput(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-water-500 mb-4"
              onKeyDown={(e) => {
                if (e.key === 'Enter') void saveCurrentLocationWithName()
              }}
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowLocationNameModal(false)
                  setLocationNameInput('')
                }}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveCurrentLocationWithName()}
                disabled={!locationNameInput.trim()}
                className="flex-1 rounded-lg bg-water-600 px-4 py-2 text-sm font-medium text-white hover:bg-water-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg max-w-sm mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Location?</h3>
            <p className="text-sm text-gray-600 mb-6">
              Are you sure you want to delete this saved location? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteLocation(deleteConfirmId)}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <Input
        id="delivery-area-name"
        label="Place / Area Name"
        value={form.address}
        error={errors.address}
        helperText="Adding your area helps drivers respond faster because they can quickly tell where the customer is."
        list={registeredArea ? 'registered-area-options' : undefined}
        placeholder="e.g. Praktiseer, Alverton, Ga-Motodi"
        onChange={(e) => {
          setField('address', e.target.value)
          clearError('address')
        }}
        required
      />
      {registeredArea && (
        <datalist id="registered-area-options">
          <option value={registeredArea} />
        </datalist>
      )}
      {registeredArea && form.address.trim() !== registeredArea && (
        <button
          type="button"
          onClick={() => {
            setField('address', registeredArea)
            clearError('address')
          }}
          className="inline-flex w-fit rounded-md border border-water-100 bg-water-50 px-3 py-1.5 text-xs font-semibold text-water-700 transition hover:bg-water-100"
        >
          Use registered area: {registeredArea}
        </button>
      )}

      <Textarea
        label="Notes (optional)"
        value={form.notes}
        placeholder="Any special instructions for the driver..."
        onChange={(e) => setField('notes', e.target.value)}
      />

      <Button type="submit" loading={loading} size="lg" className="w-full">
        {hasPricedSelection && totalPrice > 0
          ? `${form.payment_method === 'payfast' ? 'Place Order & Pay' : 'Place Order'} — ${fmt(totalPrice)}`
          : 'Place Order'}
      </Button>
    </form>
  )
}
