'use client'

import React, { useDeferredValue, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, LayoutGrid, MapPin, Search, ShieldCheck, Sparkles, Truck, X } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { CategoryButton, ProductCard, ProductDetailModal, StoreCard } from '@/features/marketplace/components'
import { useMarketplaceCatalog } from '@/features/marketplace/hooks'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import type { MarketplaceProduct } from '@/lib/types'

export default function PublicMarketplacePage(): React.JSX.Element {
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const [category, setCategory] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<MarketplaceProduct | null>(null)
  const { categories, products, stores, loading, error } = useMarketplaceCatalog(deferredSearch, category)

  return (
    <div className="min-h-screen bg-water-surface text-navy-950">
      <header className="sticky top-0 z-40 border-b border-white/80 bg-white/78 px-4 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-4">
          <BrandLogo size="sm" hideTaglineOnMobile />
          <div className="hidden items-center gap-5 text-sm font-bold text-gray-600 md:flex">
            <a href="#categories" className="hover:text-water-700">Categories</a>
            <a href="#stores" className="hover:text-water-700">Stores</a>
            <a href="#products" className="hover:text-water-700">Products</a>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="whitespace-nowrap rounded-lg px-2 py-2 text-sm font-bold text-water-800 hover:bg-water-50 sm:px-3">Sign in</Link>
            <Link href="/register" className="whitespace-nowrap rounded-lg bg-navy-950 px-3 py-2 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5"><span className="sm:hidden">Join</span><span className="hidden sm:inline">Join KasiVibes</span></Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1480px] space-y-9 px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
        <section className="vibe-rise relative min-h-[390px] overflow-hidden rounded-lg bg-white shadow-card sm:min-h-[470px]">
          <Image src="/images/kasivibes-marketplace-hero.png" alt="A KasiVibes local marketplace order being collected for delivery" fill priority loading="eager" sizes="100vw" className="object-cover object-[66%_center] sm:object-center" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.99)_0%,rgba(255,255,255,0.93)_36%,rgba(255,255,255,0.08)_72%)]" />
          <div className="relative flex min-h-[390px] max-w-2xl flex-col justify-center px-5 py-10 sm:min-h-[470px] sm:px-10 lg:px-14">
            <div className="mb-4 flex items-center gap-2 text-xs font-black uppercase text-primary-700"><Sparkles className="h-4 w-4" /> Local choice. Real convenience.</div>
            <h1 className="max-w-xl text-4xl font-black leading-[1.05] sm:text-6xl">KasiVibes marketplace</h1>
            <p className="mt-4 max-w-lg text-sm font-medium leading-6 text-gray-600 sm:text-base">Shop nearby food, groceries, gas, medicine, building supplies, water and parcel services, then track every delivery.</p>
            <div className="mt-7 flex max-w-xl items-center gap-2 rounded-lg border border-white/90 bg-white/84 p-2 shadow-card backdrop-blur-xl">
              <Search className="ml-2 h-5 w-5 text-water-700" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search the local marketplace" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm font-semibold outline-none placeholder:text-gray-400" aria-label="Search the marketplace" />
              {search && <button type="button" onClick={() => setSearch('')} className="grid h-9 w-9 place-items-center rounded-lg text-gray-500 hover:bg-gray-100" aria-label="Clear search"><X className="h-4 w-4" /></button>}
            </div>
            <div className="mt-5 flex flex-wrap gap-4 text-xs font-bold text-navy-800">
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-primary-600" /> Stores near your area</span>
              <span className="flex items-center gap-1.5"><Truck className="h-4 w-4 text-water-600" /> Live delivery tracking</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-sun-700" /> Trusted suppliers</span>
            </div>
          </div>
        </section>

        <section id="categories" className="scroll-mt-24">
          <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-black uppercase text-primary-700">Start here</p><h2 className="mt-1 text-2xl font-black">Popular categories</h2></div><p className="hidden text-sm text-gray-500 sm:block">Built for everyday local needs</p></div>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
            <button type="button" onClick={() => setCategory('')} className={['flex min-w-[108px] flex-col items-start gap-3 rounded-lg border p-3 text-left transition-all', category === '' ? 'border-primary-500 bg-primary-50 shadow-card' : 'border-white/80 bg-white/70 backdrop-blur-xl hover:-translate-y-1 hover:border-water-200'].join(' ')}>
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-navy-950 text-white"><LayoutGrid className="h-5 w-5" /></span><span><span className="block text-sm font-bold">Everything</span><span className="mt-0.5 block text-xs text-gray-500">All products</span></span>
            </button>
            {categories.map((item) => <CategoryButton key={item.id} category={item} active={category === item.slug} onClick={() => setCategory(category === item.slug ? '' : item.slug)} />)}
          </div>
        </section>

        {stores.length > 0 && !deferredSearch && !category && (
          <section id="stores" className="scroll-mt-24">
            <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-black uppercase text-water-700">Shop close to home</p><h2 className="mt-1 text-2xl font-black">Featured stores</h2></div><Link href="/register" className="flex items-center gap-1 text-sm font-bold text-water-700">Sell on KasiVibes <ArrowRight className="h-4 w-4" /></Link></div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{stores.slice(0, 3).map((store) => <StoreCard key={store.id} store={store} />)}</div>
          </section>
        )}

        <section id="products" className="scroll-mt-24">
          <div className="mb-4 flex items-end justify-between gap-4"><div><p className="text-xs font-black uppercase text-sun-700">Browse and discover</p><h2 className="mt-1 text-2xl font-black">{deferredSearch ? `Results for “${deferredSearch}”` : category ? categories.find((item) => item.slug === category)?.name : 'Featured products'}</h2></div><span className="text-sm text-gray-500">{products.length} available</span></div>
          {loading ? <PageLoader /> : error ? <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">{error}</div> : products.length === 0 ? <div className="rounded-lg border border-white/80 bg-white/70 p-10 text-center text-sm text-gray-500">No products match that search yet.</div> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-5">
              {products.map((product) => <ProductCard key={product.id} product={product} onAdd={() => setSelectedProduct(product)} onDecrease={() => undefined} onSelect={() => setSelectedProduct(product)} />)}
            </div>
          )}
        </section>
      </main>

      <ProductDetailModal product={selectedProduct} onClose={() => setSelectedProduct(null)} onAdd={() => { window.location.href = '/login' }} />
    </div>
  )
}
