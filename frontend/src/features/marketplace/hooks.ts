'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { adminMarketplaceApi, getErrorMessage, marketplaceApi, supplierMarketplaceApi } from '@/lib/api'
import type {
  CreateMarketplaceOrderPayload,
  MarketplaceCategory,
  MarketplaceCheckoutResult,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceStore,
  MarketplaceSupplier,
  ResourceCollection,
} from '@/lib/types'

interface MarketplaceCatalogState {
  categories: MarketplaceCategory[]
  products: MarketplaceProduct[]
  stores: MarketplaceStore[]
  suppliers: MarketplaceSupplier[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

export function useMarketplaceCatalog(search = '', category = '', supplierId?: number): MarketplaceCatalogState {
  const [categories, setCategories] = useState<MarketplaceCategory[]>([])
  const [products, setProducts] = useState<MarketplaceProduct[]>([])
  const [stores, setStores] = useState<MarketplaceStore[]>([])
  const [suppliers, setSuppliers] = useState<MarketplaceSupplier[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCatalog = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError(null)

    try {
      const [categoryData, productData, storeData, supplierData] = await Promise.all([
        marketplaceApi.categories(),
        marketplaceApi.products({
          search: search || undefined,
          category: category || undefined,
          supplier_id: supplierId,
          per_page: 30,
        }),
        marketplaceApi.stores({ search: search || undefined, per_page: 12 }),
        marketplaceApi.suppliers({
          search: search || undefined,
          category: category || undefined,
          per_page: 50,
        }),
      ])

      setCategories(categoryData)
      setProducts(productData.data)
      setStores(storeData.data)
      setSuppliers(supplierData.data)
    } catch (err) {
      const message = getErrorMessage(err)
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [category, search, supplierId])

  useEffect(() => {
    void fetchCatalog()
  }, [fetchCatalog])

  return { categories, products, stores, suppliers, loading, error, refresh: fetchCatalog }
}

interface MarketplaceOrdersState {
  data: ResourceCollection<MarketplaceOrder> | null
  loading: boolean
  page: number
  setPage: (page: number) => void
  refresh: () => Promise<void>
}

export function useMarketplaceOrders(): MarketplaceOrdersState {
  const [data, setData] = useState<ResourceCollection<MarketplaceOrder> | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)

  const fetchOrders = useCallback(async (showLoader = false): Promise<void> => {
    if (showLoader) setLoading(true)
    try {
      setData(await marketplaceApi.myOrders(page))
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    void fetchOrders(true)

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void fetchOrders()
    }, 15000)

    return () => window.clearInterval(timer)
  }, [fetchOrders])

  return { data, loading, page, setPage, refresh: () => fetchOrders() }
}

export function useCreateMarketplaceOrder(): {
  createOrder: (payload: CreateMarketplaceOrderPayload) => Promise<MarketplaceCheckoutResult>
  loading: boolean
} {
  const [loading, setLoading] = useState(false)

  const createOrder = useCallback(async (payload: CreateMarketplaceOrderPayload): Promise<MarketplaceCheckoutResult> => {
    setLoading(true)
    try {
      return await marketplaceApi.createOrder(payload)
    } finally {
      setLoading(false)
    }
  }, [])

  return { createOrder, loading }
}

interface SupplierWorkspaceState {
  supplier: MarketplaceSupplier | null
  categories: MarketplaceCategory[]
  products: MarketplaceProduct[]
  orders: MarketplaceOrder[]
  loading: boolean
  refresh: () => Promise<void>
}

export function useSupplierWorkspace(): SupplierWorkspaceState {
  const [supplier, setSupplier] = useState<MarketplaceSupplier | null>(null)
  const [categories, setCategories] = useState<MarketplaceCategory[]>([])
  const [products, setProducts] = useState<MarketplaceProduct[]>([])
  const [orders, setOrders] = useState<MarketplaceOrder[]>([])
  const [loading, setLoading] = useState(true)

  const fetchWorkspace = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const [profile, categoryData, productData, orderData] = await Promise.all([
        supplierMarketplaceApi.profile(),
        marketplaceApi.categories(),
        supplierMarketplaceApi.products(),
        supplierMarketplaceApi.orders(),
      ])
      setSupplier(profile)
      setCategories(categoryData)
      setProducts(productData.data)
      setOrders(orderData.data)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchWorkspace()
  }, [fetchWorkspace])

  return { supplier, categories, products, orders, loading, refresh: fetchWorkspace }
}

interface AdminMarketplaceState {
  categories: MarketplaceCategory[]
  suppliers: MarketplaceSupplier[]
  products: MarketplaceProduct[]
  loading: boolean
  refresh: () => Promise<void>
  createCategory: (payload: { name: string; description?: string }) => Promise<void>
  setCategoryActive: (category: MarketplaceCategory, isActive: boolean) => Promise<void>
  setSupplierStatus: (supplier: MarketplaceSupplier, status: MarketplaceSupplier['status']) => Promise<void>
  updateProduct: (product: MarketplaceProduct, payload: { status?: MarketplaceProduct['status']; is_featured?: boolean }) => Promise<void>
}

export function useAdminMarketplace(): AdminMarketplaceState {
  const [categories, setCategories] = useState<MarketplaceCategory[]>([])
  const [suppliers, setSuppliers] = useState<MarketplaceSupplier[]>([])
  const [products, setProducts] = useState<MarketplaceProduct[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const [categoryData, supplierData, productData] = await Promise.all([
        adminMarketplaceApi.categories(),
        adminMarketplaceApi.suppliers(),
        adminMarketplaceApi.products(),
      ])
      setCategories(categoryData)
      setSuppliers(supplierData.data)
      setProducts(productData.data)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const createCategory = useCallback(async (payload: { name: string; description?: string }): Promise<void> => {
    await adminMarketplaceApi.createCategory(payload)
    toast.success(`${payload.name} category created.`)
    await refresh()
  }, [refresh])

  const setCategoryActive = useCallback(async (category: MarketplaceCategory, isActive: boolean): Promise<void> => {
    await adminMarketplaceApi.updateCategory(category.id, { is_active: isActive })
    toast.success(`${category.name} ${isActive ? 'activated' : 'paused'}.`)
    await refresh()
  }, [refresh])

  const setSupplierStatus = useCallback(async (supplier: MarketplaceSupplier, status: MarketplaceSupplier['status']): Promise<void> => {
    await adminMarketplaceApi.updateSupplier(supplier.id, { status })
    toast.success(`${supplier.business_name} is now ${status}.`)
    await refresh()
  }, [refresh])

  const updateProduct = useCallback(async (product: MarketplaceProduct, payload: { status?: MarketplaceProduct['status']; is_featured?: boolean }): Promise<void> => {
    await adminMarketplaceApi.updateProduct(product.id, payload)
    toast.success(`${product.name} updated.`)
    await refresh()
  }, [refresh])

  return { categories, suppliers, products, loading, refresh, createCategory, setCategoryActive, setSupplierStatus, updateProduct }
}
