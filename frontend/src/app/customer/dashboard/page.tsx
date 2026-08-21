'use client'

import React, { useDeferredValue, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  Clock3,
  LayoutGrid,
  MapPin,
  Search,
  ShoppingBasket,
  Sparkles,
  Truck,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { useAuth } from '@/context/AuthContext'
import {
  CategoryButton,
  type CartLine,
  MarketplaceCheckout,
  ProductCard,
  ProductDetailModal,
  StoreCard,
  SupplierCard,
} from '@/features/marketplace/components'
import { useMarketplaceCatalog, useMarketplaceOrders } from '@/features/marketplace/hooks'
import type { MarketplaceOrder, MarketplaceProduct } from '@/lib/types'

function orderStatusLabel(status: MarketplaceOrder['status']): string {
  return status.replace('_', ' ')
}

export default function CustomerDashboard(): React.JSX.Element {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const [category, setCategory] = useState('')
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(null)
  const [cart, setCart] = useState<CartLine[]>([])
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<MarketplaceProduct | null>(null)
  const { categories, products, stores, suppliers, loading, error } = useMarketplaceCatalog(
    deferredSearch,
    category,
    deferredSearch ? undefined : selectedSupplierId ?? undefined
  )
  const { data: orderData, loading: ordersLoading, refresh: refreshOrders } = useMarketplaceOrders()

  const orders = orderData?.data ?? []
  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart])
  const cartTotal = useMemo(() => cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0), [cart])
  const cartSupplierCount = useMemo(() => new Set(cart.map((line) => line.product.supplier_id)).size, [cart])
  const selectedSupplier = suppliers.find((supplier) => supplier.id === selectedSupplierId) ?? null

  function quantityFor(productId: number): number {
    return cart.find((line) => line.product.id === productId)?.quantity ?? 0
  }

  function setQuantity(product: MarketplaceProduct, quantity: number): void {
    if (quantity <= 0) {
      setCart((current) => current.filter((line) => line.product.id !== product.id))
      return
    }

    if (quantity > product.stock) {
      toast.error(`Only ${product.stock} units are available.`)
      return
    }

    setCart((current) => {
      const exists = current.some((line) => line.product.id === product.id)
      if (!exists) return [...current, { product, quantity }]
      return current.map((line) => line.product.id === product.id ? { ...line, quantity } : line)
    })
  }

  function completeOrder(): void {
    setCart([])
    setCheckoutOpen(false)
    void refreshOrders()
  }

  function selectCategory(slug: string): void {
    setCategory(slug)
    setSelectedSupplierId(null)
  }

  return (
    <DashboardLayout title="Marketplace">
      <div className="mx-auto max-w-[1480px] space-y-8 pb-24">
        <section className="vibe-rise relative min-h-[330px] overflow-hidden rounded-lg bg-white shadow-card sm:min-h-[360px]">
          <Image
            src="/images/kasivibes-marketplace-hero.png"
            alt="A local KasiVibes store preparing a mixed marketplace delivery"
            fill
            priority
            loading="eager"
            sizes="(max-width: 1024px) 100vw, calc(100vw - 16rem)"
            className="object-cover object-[64%_center] sm:object-center"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.98)_0%,rgba(255,255,255,0.92)_37%,rgba(255,255,255,0.12)_72%)]" />
          <div className="relative flex min-h-[330px] max-w-2xl flex-col justify-center px-5 py-8 sm:min-h-[360px] sm:px-9 lg:px-12">
            <div className="mb-4 flex items-center gap-2 text-xs font-black uppercase text-primary-700">
              <Sparkles className="h-4 w-4" /> Your kasi, on demand
            </div>
            <h2 className="max-w-xl text-3xl font-black leading-[1.08] text-navy-950 sm:text-5xl">
              What does your day need?
            </h2>
            <p className="mt-4 max-w-lg text-sm font-medium leading-6 text-gray-600 sm:text-base">
              Shop trusted local stores for food, groceries, gas, medicine, building supplies and deliveries.
            </p>

            <div className="mt-6 flex max-w-xl items-center gap-2 rounded-lg border border-white/90 bg-white/82 p-2 shadow-card backdrop-blur-xl">
              <Search className="ml-2 h-5 w-5 shrink-0 text-water-700" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products, stores or essentials"
                className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm font-medium text-navy-950 outline-none placeholder:text-gray-400"
                aria-label="Search the marketplace"
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} className="grid h-9 w-9 place-items-center rounded-lg text-gray-500 hover:bg-gray-100" aria-label="Clear search">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-bold text-navy-800">
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-primary-600" /> {user?.default_location_name ?? 'Your area'}</span>
              <span className="flex items-center gap-1.5"><Clock3 className="h-4 w-4 text-water-600" /> Local stores open now</span>
              <span className="flex items-center gap-1.5"><Truck className="h-4 w-4 text-sun-700" /> Track every delivery</span>
            </div>
          </div>
        </section>

        <section className="vibe-rise vibe-rise-delay-1">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase text-primary-700">Browse the kasi</p>
              <h2 className="mt-1 text-2xl font-black text-navy-950">Shop by category</h2>
            </div>
            <span className="hidden text-sm text-gray-500 sm:block">{categories.length} local categories</span>
          </div>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => selectCategory('')}
              className={[
                'flex min-w-[108px] flex-col items-start gap-3 rounded-lg border p-3 text-left transition-all duration-300',
                category === ''
                  ? 'border-primary-500 bg-primary-50 shadow-[0_12px_28px_rgba(249,115,22,0.16)]'
                  : 'border-white/80 bg-white/70 backdrop-blur-xl hover:-translate-y-1 hover:border-water-200 hover:shadow-card',
              ].join(' ')}
            >
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-navy-950 text-white"><LayoutGrid className="h-5 w-5" /></span>
              <span><span className="block text-sm font-bold text-navy-950">Everything</span><span className="mt-0.5 block text-xs text-gray-500">All products</span></span>
            </button>
            {categories.map((item) => (
              <CategoryButton key={item.id} category={item} active={category === item.slug} onClick={() => selectCategory(category === item.slug ? '' : item.slug)} />
            ))}
          </div>
        </section>

        {stores.length > 0 && !deferredSearch && !category && (
          <section className="vibe-rise vibe-rise-delay-2">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase text-water-700">Near {user?.default_location_name ?? 'you'}</p>
                <h2 className="mt-1 text-2xl font-black text-navy-950">Featured stores</h2>
              </div>
              <button type="button" className="flex items-center gap-1 text-sm font-bold text-water-700">View stores <ArrowRight className="h-4 w-4" /></button>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {stores.slice(0, 3).map((store) => <StoreCard key={store.id} store={store} />)}
            </div>
          </section>
        )}

        {category && !deferredSearch && (
          <section className="vibe-rise vibe-rise-delay-2">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-black uppercase text-water-700">Choose who to shop from</p>
                <h2 className="mt-1 text-2xl font-black text-navy-950">
                  {categories.find((item) => item.slug === category)?.name} suppliers
                </h2>
              </div>
              <p className="text-sm text-gray-500">Select a supplier to see their items</p>
            </div>

            {loading ? (
              <PageLoader />
            ) : suppliers.length === 0 ? (
              <div className="rounded-lg border border-white/80 bg-white/70 p-8 text-center text-sm text-gray-500 backdrop-blur-xl">
                No active suppliers are available in this category yet.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {suppliers.map((supplier) => (
                  <SupplierCard
                    key={supplier.id}
                    supplier={supplier}
                    active={selectedSupplierId === supplier.id}
                    onSelect={() => setSelectedSupplierId(supplier.id)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {(deferredSearch || selectedSupplier) && <section>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase text-sun-700">{selectedSupplier ? selectedSupplier.business_name : 'Search results'}</p>
              <h2 className="mt-1 text-2xl font-black text-navy-950">
                {deferredSearch ? `Results for “${deferredSearch}”` : `Shop ${selectedSupplier?.business_name}`}
              </h2>
            </div>
            <p className="text-sm text-gray-500">{products.length} item{products.length === 1 ? '' : 's'} available</p>
          </div>

          {loading ? (
            <PageLoader />
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">{error}</div>
          ) : products.length === 0 ? (
            <div className="rounded-lg border border-white/80 bg-white/70 p-10 text-center backdrop-blur-xl">
              <Search className="mx-auto h-8 w-8 text-gray-400" />
              <h3 className="mt-3 font-black text-navy-950">No matching products</h3>
              <p className="mt-1 text-sm text-gray-500">Try another search or choose a different category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-5">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantity={quantityFor(product.id)}
                  onAdd={() => setQuantity(product, quantityFor(product.id) + 1)}
                  onDecrease={() => setQuantity(product, quantityFor(product.id) - 1)}
                  onSelect={() => setSelectedProduct(product)}
                />
              ))}
            </div>
          )}
        </section>}

        {!ordersLoading && orders.length > 0 && (
          <section className="border-t border-white/80 pt-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-black uppercase text-water-700">On the move</p>
                <h2 className="mt-1 text-2xl font-black text-navy-950">Recent orders</h2>
              </div>
              <Link href="/customer/orders" className="flex items-center gap-1 text-sm font-bold text-water-700">All orders <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              {orders.slice(0, 3).map((order) => (
                <article key={order.id} className="rounded-lg border border-white/80 bg-white/72 p-4 shadow-[0_8px_24px_rgba(11,16,32,0.07)] backdrop-blur-xl">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="text-xs font-bold uppercase text-primary-700">Order #{order.id}</p><h3 className="mt-1 font-black text-navy-950">{order.store?.name ?? 'Local store'}</h3></div>
                    <span className="rounded-md bg-water-50 px-2 py-1 text-[10px] font-black uppercase text-water-800">{orderStatusLabel(order.status)}</span>
                  </div>
                  <p className="mt-3 text-sm text-gray-600">{order.items.length} item{order.items.length === 1 ? '' : 's'} · <strong className="text-navy-950">R{order.total.toFixed(2)}</strong></p>
                  {order.driver_id && order.status === 'in_progress' && (
                    <Link href={`/customer/orders/${order.id}/tracking`} className="mt-4 flex h-9 items-center justify-center gap-2 rounded-lg bg-navy-950 text-xs font-bold text-white transition hover:bg-water-800">
                      <Truck className="h-4 w-4" /> Track delivery
                    </Link>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => setCheckoutOpen(true)}
          className="fixed bottom-5 right-4 z-30 flex min-w-[220px] items-center justify-between gap-5 rounded-lg bg-navy-950 px-4 py-3 text-white shadow-[0_18px_50px_rgba(11,16,32,0.32)] transition duration-300 hover:-translate-y-1 sm:bottom-7 sm:right-7"
        >
          <span className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-primary-700"><ShoppingBasket className="h-5 w-5" /></span><span className="text-left"><span className="block text-xs font-medium text-white/85">{cartCount} item{cartCount === 1 ? '' : 's'} · {cartSupplierCount} supplier{cartSupplierCount === 1 ? '' : 's'}</span><span className="block text-sm font-black">View basket</span></span></span>
          <span className="text-sm font-black">R{cartTotal.toFixed(2)}</span>
        </button>
      )}

      <ProductDetailModal product={selectedProduct} onClose={() => setSelectedProduct(null)} onAdd={(product) => setQuantity(product, quantityFor(product.id) + 1)} />
      <MarketplaceCheckout open={checkoutOpen} cart={cart} onClose={() => setCheckoutOpen(false)} onQuantity={setQuantity} onPlaced={completeOrder} />
    </DashboardLayout>
  )
}
