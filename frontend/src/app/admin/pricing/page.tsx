'use client'

import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { PlatformSettings, PriceListCategory } from '@/lib/types'

function fmt(amount: number) {
  return `R ${(amount ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

interface PricingRow {
  id: string
  existingId?: number
  quantity: string
  price: string
}

interface PricingCategoryRow {
  id: string
  existingId?: number
  name: string
  prices: PricingRow[]
}

function makeRowId(): string {
  return `row-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function rowsFromCategory(category: PriceListCategory): PricingRow[] {
  return category.prices.map((price) => ({
    id: price.id ? String(price.id) : makeRowId(),
    existingId: price.id ?? undefined,
    quantity: price.quantity,
    price: String(price.price),
  }))
}

function categoriesFromSettings(settings: PlatformSettings): PricingCategoryRow[] {
  if (settings.price_list_categories.length > 0) {
    return settings.price_list_categories.map((category) => ({
      id: category.id ? String(category.id) : makeRowId(),
      existingId: category.id ?? undefined,
      name: category.name,
      prices: rowsFromCategory(category),
    }))
  }

  return [
    {
      id: makeRowId(),
      name: 'Local Water Supplies',
      prices: Object.entries(settings.delivery_prices)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([litres, price]) => ({
          id: makeRowId(),
          quantity: `${litres}L`,
          price: String(price),
        })),
    },
  ]
}

export default function AdminPricingPage(): React.JSX.Element {
  const [settings, setSettings] = useState<PlatformSettings | null>(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [saving, setSaving]     = useState(false)

  const [editCategories, setEditCategories] = useState<PricingCategoryRow[]>([])
  const [editCommission, setEditCommission] = useState('')
  const [editing, setEditing]       = useState(false)
  const [confirmSave, setConfirmSave] = useState(false)

  function load() {
    setLoading(true)
    adminApi.getSettings()
      .then((data) => {
        setSettings(data)
        setEditCategories(categoriesFromSettings(data))
        setEditCommission(String(data.commission_percent))
        setEditing(false)
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  function startEditing() {
    if (!settings) return
    setEditCategories(categoriesFromSettings(settings))
    setEditCommission(String(settings.commission_percent))
    setEditing(true)
  }

  function cancelEditing() {
    if (!settings) return
    setEditCategories(categoriesFromSettings(settings))
    setEditCommission(String(settings.commission_percent))
    setEditing(false)
    setConfirmSave(false)
  }

  function updateCategory(categoryId: string, value: string) {
    setEditCategories((categories) => categories.map((category) => (
      category.id === categoryId ? { ...category, name: value } : category
    )))
  }

  function addCategory() {
    setEditCategories((categories) => [
      ...categories,
      {
        id: makeRowId(),
        name: '',
        prices: [{ id: makeRowId(), quantity: '', price: '' }],
      },
    ])
  }

  function removeCategory(categoryId: string) {
    setEditCategories((categories) => categories.filter((category) => category.id !== categoryId))
  }

  function updatePriceRow(categoryId: string, rowId: string, field: 'quantity' | 'price', value: string) {
    setEditCategories((categories) => categories.map((category) => (
      category.id === categoryId
        ? {
            ...category,
            prices: category.prices.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)),
          }
        : category
    )))
  }

  function addPriceRow(categoryId: string) {
    setEditCategories((categories) => categories.map((category) => (
      category.id === categoryId
        ? { ...category, prices: [...category.prices, { id: makeRowId(), quantity: '', price: '' }] }
        : category
    )))
  }

  function removePriceRow(categoryId: string, rowId: string) {
    setEditCategories((categories) => categories.map((category) => (
      category.id === categoryId
        ? { ...category, prices: category.prices.filter((row) => row.id !== rowId) }
        : category
    )))
  }

  function nudgeCommission(delta: number) {
    const current = parseFloat(editCommission)
    const next = Math.min(100, Math.max(0, (isNaN(current) ? 0 : current) + delta))
    setEditCommission(next.toFixed(2).replace(/\.00$/, ''))
  }

  function parsePricing(): {
    categories: Array<{
      id?: number
      name: string
      prices: Array<{ id?: number; quantity: string; price: number }>
    }>
    commission: number
  } | null {
    if (editCategories.length === 0) {
      toast.error('Add at least one price list category.')
      return null
    }

    const seenCategoryNames = new Set<string>()
    const categories = []

    for (const category of editCategories) {
      const name = category.name.trim()
      if (!name) {
        toast.error('Every price list category needs a name.')
        return null
      }

      const nameKey = name.toLowerCase()
      if (seenCategoryNames.has(nameKey)) {
        toast.error(`${name} is duplicated. Category names must be unique.`)
        return null
      }
      seenCategoryNames.add(nameKey)

      if (category.prices.length === 0) {
        toast.error(`Add at least one price under ${name}.`)
        return null
      }

      const seenQuantities = new Set<string>()
      const prices = []

      for (const row of category.prices) {
        const quantity = row.quantity.trim()
        if (!quantity) {
          toast.error(`Every price row under ${name} needs a quantity label.`)
          return null
        }

        const quantityKey = quantity.toLowerCase()
        if (seenQuantities.has(quantityKey)) {
          toast.error(`${quantity} is duplicated under ${name}.`)
          return null
        }
        seenQuantities.add(quantityKey)

        if (row.price.trim() === '') {
          toast.error(`Every price row under ${name} needs a price.`)
          return null
        }

        const price = Number(row.price)
        if (isNaN(price) || price < 0) {
          toast.error(`Invalid price for ${quantity}. Enter a valid amount.`)
          return null
        }

        prices.push({
          ...(row.existingId ? { id: row.existingId } : {}),
          quantity,
          price,
        })
      }

      categories.push({
        ...(category.existingId ? { id: category.existingId } : {}),
        name,
        prices,
      })
    }

    if (editCommission.trim() === '') {
      toast.error('Enter a commission percentage.')
      return null
    }

    const commission = Number(editCommission)
    if (isNaN(commission) || commission < 0 || commission > 100) {
      toast.error('Commission percentage must be between 0 and 100.')
      return null
    }

    return { categories, commission }
  }

  function requestSave() {
    if (!parsePricing()) return
    setConfirmSave(true)
  }

  async function savePrices() {
    const parsed = parsePricing()
    if (!parsed) return

    setSaving(true)
    try {
      await adminApi.updateSettings({
        price_list_categories: parsed.categories,
        commission_percent: parsed.commission,
      })
      toast.success('Grouped delivery pricing updated.')
      setConfirmSave(false)
      load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const visibleCategories = editing ? editCategories : (settings ? categoriesFromSettings(settings) : [])

  return (
    <DashboardLayout title="Delivery Pricing">
      <div className="mx-auto max-w-4xl space-y-6">
        {loading && <PageLoader />}
        {error   && <p className="text-sm text-red-500">{error}</p>}

        {settings && (
          <>
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-xl">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Grouped Delivery Price Lists
                  </p>
                  <p className="mt-1 text-sm leading-6 text-gray-500">
                    Customers select a price list first, then choose from the water options inside that category.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400">Commission</p>
                  {editing ? (
                    <div className="mt-1 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        className="grid h-9 w-9 place-items-center rounded-lg border border-water-100 bg-white text-lg font-bold text-water-700"
                        onClick={() => nudgeCommission(-1)}
                        aria-label="Decrease commission"
                      >
                        -
                      </button>
                      <div className="relative w-24">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={editCommission}
                          onChange={(e) => setEditCommission(e.target.value)}
                          className="w-full rounded-lg border border-water-100 bg-white px-3 py-2 pr-7 text-right text-sm font-semibold text-navy-900 shadow-sm focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500">%</span>
                      </div>
                      <button
                        type="button"
                        className="grid h-9 w-9 place-items-center rounded-lg border border-water-100 bg-white text-lg font-bold text-water-700"
                        onClick={() => nudgeCommission(1)}
                        aria-label="Increase commission"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <p className="text-xl font-bold text-gray-800">{settings.commission_percent}%</p>
                  )}
                  <p className="text-xs text-gray-400">of each delivery</p>
                </div>
              </div>
            </Card>

            <div className="space-y-4">
              {visibleCategories.map((category) => (
                <Card key={category.id} padding={false}>
                  <div className="border-b border-gray-100 px-5 py-4">
                    {editing ? (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={category.name}
                          onChange={(e) => updateCategory(category.id, e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-water-100 bg-white px-3 py-2 text-sm font-semibold text-navy-900 shadow-sm focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400"
                          placeholder="Price list category name"
                        />
                        <button
                          type="button"
                          className="rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={editCategories.length <= 1}
                          onClick={() => removeCategory(category.id)}
                        >
                          Remove Category
                        </button>
                      </div>
                    ) : (
                      <div>
                        <h3 className="font-semibold text-gray-800">{category.name}</h3>
                        <p className="mt-0.5 text-sm text-gray-400">{category.prices.length} price option{category.prices.length !== 1 ? 's' : ''}</p>
                      </div>
                    )}
                  </div>

                  <div className="divide-y divide-gray-50">
                    {category.prices.map((row) => (
                      <div key={row.id} className="grid grid-cols-1 gap-3 px-5 py-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                        {editing ? (
                          <>
                            <input
                              type="text"
                              value={row.quantity}
                              onChange={(e) => updatePriceRow(category.id, row.id, 'quantity', e.target.value)}
                              className="w-full rounded-lg border border-water-100 bg-white px-3 py-2 text-sm font-semibold text-navy-900 shadow-sm focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400"
                              placeholder="Quantity, e.g. 2500L or Drum (DROM)"
                            />
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 select-none text-sm font-medium text-gray-400">R</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={row.price}
                                onChange={(e) => updatePriceRow(category.id, row.id, 'price', e.target.value)}
                                className="w-full rounded-lg border border-water-100 bg-white py-2 pl-7 pr-3 text-right text-sm text-navy-900 shadow-sm tabular-nums focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400"
                                placeholder="Price"
                              />
                            </div>
                            <button
                              type="button"
                              className="rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={category.prices.length <= 1}
                              onClick={() => removePriceRow(category.id, row.id)}
                            >
                              Remove
                            </button>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-medium text-gray-800">{row.quantity}</p>
                            <span className="text-sm font-semibold tabular-nums text-gray-700 sm:text-right">
                              {fmt(Number(row.price))}
                            </span>
                            <span />
                          </>
                        )}
                      </div>
                    ))}
                  </div>

                  {editing && (
                    <div className="border-t border-gray-100 px-5 py-4">
                      <Button variant="secondary" size="sm" onClick={() => addPriceRow(category.id)}>
                        Add Price
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>

            {editing ? (
              <Card>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button variant="secondary" className="flex-1" onClick={addCategory}>
                    Add Price List Category
                  </Button>
                  <Button className="flex-1" loading={saving} onClick={requestSave}>
                    Save Pricing
                  </Button>
                  <Button className="flex-1" variant="secondary" disabled={saving} onClick={cancelEditing}>
                    Cancel
                  </Button>
                </div>
              </Card>
            ) : (
              <Button className="w-full" variant="secondary" onClick={startEditing}>
                Edit Grouped Prices
              </Button>
            )}

            <div className="rounded-lg border border-water-100 bg-water-50 px-4 py-3">
              <p className="text-sm text-water-700">
                <strong>How it works:</strong> Customers can only choose prices from the selected price list category.
                Existing orders keep the price and category name that were locked in at order creation.
              </p>
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={confirmSave}
        title="Update grouped delivery pricing?"
        message="This will replace the customer-facing price list categories and prices for future orders. Existing orders keep their original snapshots."
        confirmLabel="Yes, Update Pricing"
        variant="primary"
        loading={saving}
        onConfirm={() => void savePrices()}
        onCancel={() => setConfirmSave(false)}
      />
    </DashboardLayout>
  )
}
