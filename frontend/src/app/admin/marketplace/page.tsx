'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import { Boxes, LayoutGrid, PackageCheck, Plus, Search, Store, UsersRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Input, NativeSelect, Textarea } from '@/components/ui/Input'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { useAdminMarketplace } from '@/features/marketplace/hooks'
import { getErrorMessage } from '@/lib/api'
import type { ListingStatus } from '@/lib/types'

type View = 'categories' | 'suppliers' | 'products'

const views: Array<{ value: View; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { value: 'categories', label: 'Categories', icon: LayoutGrid },
  { value: 'suppliers', label: 'Suppliers', icon: UsersRound },
  { value: 'products', label: 'Products', icon: Boxes },
]

export default function AdminMarketplacePage(): React.JSX.Element {
  const marketplace = useAdminMarketplace()
  const [view, setView] = useState<View>('categories')
  const [search, setSearch] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [categoryDescription, setCategoryDescription] = useState('')
  const [saving, setSaving] = useState(false)

  const query = search.trim().toLowerCase()
  const categories = marketplace.categories.filter((item) => !query || `${item.name} ${item.description ?? ''}`.toLowerCase().includes(query))
  const suppliers = marketplace.suppliers.filter((item) => !query || `${item.business_name} ${item.address ?? ''}`.toLowerCase().includes(query))
  const products = marketplace.products.filter((item) => !query || `${item.name} ${item.category?.name ?? ''} ${item.store?.name ?? ''}`.toLowerCase().includes(query))

  async function perform(action: () => Promise<void>): Promise<void> {
    setSaving(true)
    try {
      await action()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function addCategory(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    if (!categoryName.trim()) return
    await perform(async () => {
      await marketplace.createCategory({ name: categoryName.trim(), description: categoryDescription.trim() || undefined })
      setCategoryName('')
      setCategoryDescription('')
    })
  }

  return (
    <DashboardLayout title="Marketplace management">
      <div className="mx-auto max-w-7xl space-y-6 pb-12">
        <section className="flex flex-col gap-5 rounded-lg bg-navy-950 p-6 text-white shadow-card sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-black uppercase text-sun-300"><Store className="h-4 w-4" /> Marketplace operations</div>
            <h2 className="mt-3 text-3xl font-black">Suppliers, products and categories</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">Approve local stores, curate the catalogue and control what customers can buy.</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-center backdrop-blur"><p className="text-xl font-black">{marketplace.suppliers.length}</p><p className="text-[10px] font-bold uppercase text-white/80">Suppliers</p></div>
            <div className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-center backdrop-blur"><p className="text-xl font-black">{marketplace.products.length}</p><p className="text-[10px] font-bold uppercase text-white/80">Products</p></div>
            <div className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-center backdrop-blur"><p className="text-xl font-black">{marketplace.categories.length}</p><p className="text-[10px] font-bold uppercase text-white/80">Categories</p></div>
          </div>
        </section>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex w-full rounded-lg border border-white/80 bg-white/70 p-1 backdrop-blur-xl sm:w-auto">
            {views.map((item) => {
              const Icon = item.icon
              return (
                <button key={item.value} type="button" onClick={() => setView(item.value)} className={['flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-bold transition sm:flex-none', view === item.value ? 'bg-navy-950 text-white shadow-sm' : 'text-gray-500 hover:text-navy-950'].join(' ')}>
                  <Icon className="h-4 w-4" /> {item.label}
                </button>
              )
            })}
          </div>
          <label className="flex w-full items-center gap-2 rounded-lg border border-white/80 bg-white/70 px-3 py-2 backdrop-blur-xl sm:max-w-xs">
            <Search className="h-4 w-4 text-gray-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${view}`} className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray-400" />
          </label>
        </div>

        {marketplace.loading ? <PageLoader /> : view === 'categories' ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section>
              <div className="mb-3 flex items-center justify-between"><h3 className="font-black text-navy-950">Dynamic categories</h3><span className="text-xs text-gray-500">{categories.length} shown</span></div>
              <div className="space-y-2">
                {categories.map((category) => (
                  <article key={category.id} className="flex items-center gap-3 rounded-lg border border-white/80 bg-white/72 p-4 shadow-[0_7px_20px_rgba(11,16,32,0.06)] backdrop-blur-xl">
                    <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-water-50 text-water-700">{category.image_url ? <Image src={category.image_url} alt="" fill sizes="64px" className="object-cover" /> : <span className="grid h-full place-items-center"><LayoutGrid className="h-5 w-5" /></span>}</span>
                    <div className="min-w-0 flex-1"><h4 className="font-black text-navy-950">{category.name}</h4><p className="truncate text-xs text-gray-500">{category.description || 'No description'} · {category.products_count ?? 0} products</p></div>
                    <button type="button" role="switch" aria-checked={category.is_active} disabled={saving} onClick={() => void perform(() => marketplace.setCategoryActive(category, !category.is_active))} className={['relative h-6 w-11 rounded-full transition-colors', category.is_active ? 'bg-water-600' : 'bg-gray-300'].join(' ')} aria-label={`${category.is_active ? 'Pause' : 'Activate'} ${category.name}`}>
                      <span className={['absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform', category.is_active ? 'translate-x-6' : 'translate-x-1'].join(' ')} />
                    </button>
                  </article>
                ))}
              </div>
            </section>

            <form onSubmit={(event) => void addCategory(event)} className="h-fit space-y-4 rounded-lg border border-white/80 bg-white/72 p-5 shadow-card backdrop-blur-xl">
              <div><span className="grid h-9 w-9 place-items-center rounded-lg bg-primary-50 text-primary-700"><Plus className="h-4 w-4" /></span><h3 className="mt-3 text-lg font-black text-navy-950">Add category</h3></div>
              <Input label="Category name" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Electronics" required />
              <Textarea label="Description" value={categoryDescription} onChange={(event) => setCategoryDescription(event.target.value)} placeholder="What customers can find here" />
              <Button type="submit" loading={saving} className="w-full"><Plus className="h-4 w-4" /> Create category</Button>
            </form>
          </div>
        ) : view === 'suppliers' ? (
          <section className="overflow-hidden rounded-lg border border-white/80 bg-white/72 shadow-card backdrop-blur-xl">
            <div className="hidden grid-cols-[1.5fr_1fr_120px_150px] gap-4 border-b border-gray-100 px-5 py-3 text-xs font-black uppercase text-gray-400 md:grid"><span>Supplier</span><span>Store</span><span>Products</span><span>Status</span></div>
            {suppliers.map((supplier) => (
              <article key={supplier.id} className="grid gap-3 border-b border-gray-100 px-4 py-4 last:border-0 md:grid-cols-[1.5fr_1fr_120px_150px] md:items-center md:px-5">
                <div className="flex items-center gap-3"><span className="relative h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100">{supplier.banner_url ? <Image src={supplier.banner_url} alt="" fill sizes="56px" className="object-cover" /> : null}</span><div className="min-w-0"><h3 className="truncate font-black text-navy-950">{supplier.business_name}</h3><p className="mt-1 truncate text-xs text-gray-500">{supplier.address}</p></div></div>
                <div className="text-sm font-semibold text-gray-700">{supplier.store?.name ?? 'No store'}</div>
                <div className="flex items-center gap-2 text-sm text-gray-600"><PackageCheck className="h-4 w-4 text-water-600" /> {supplier.products_count ?? 0}</div>
                <NativeSelect aria-label={`Status for ${supplier.business_name}`} value={supplier.status} disabled={saving} onChange={(event) => void perform(() => marketplace.setSupplierStatus(supplier, event.target.value as ListingStatus))}>
                  {['pending', 'active', 'inactive', 'suspended'].map((status) => <option key={status} value={status}>{status}</option>)}
                </NativeSelect>
              </article>
            ))}
          </section>
        ) : (
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <article key={product.id} className="overflow-hidden rounded-lg border border-white/80 bg-white/72 shadow-[0_8px_24px_rgba(11,16,32,0.07)] backdrop-blur-xl">
                <div className="relative aspect-[16/7] bg-gray-100">{product.image_url ? <Image src={product.image_url} alt={product.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" /> : null}</div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-water-700">{product.category?.name} · {product.store?.name}</p><h3 className="mt-1 font-black text-navy-950">{product.name}</h3></div><span className="text-sm font-black text-navy-950">R{product.price.toFixed(2)}</span></div>
                  <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-3">
                  <NativeSelect label="Listing status" value={product.status} disabled={saving} onChange={(event) => void perform(() => marketplace.updateProduct(product, { status: event.target.value as ListingStatus }))}>
                    {['draft', 'pending', 'active', 'inactive', 'suspended'].map((status) => <option key={status} value={status}>{status}</option>)}
                  </NativeSelect>
                  <label className="flex h-[42px] items-center gap-2 rounded-lg border border-water-100 bg-white px-3 text-xs font-bold text-gray-600">
                    <input type="checkbox" checked={product.is_featured} disabled={saving} onChange={(event) => void perform(() => marketplace.updateProduct(product, { is_featured: event.target.checked }))} className="h-4 w-4 accent-orange-600" /> Featured
                  </label>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </DashboardLayout>
  )
}
