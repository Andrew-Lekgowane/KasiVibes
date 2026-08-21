'use client'

import React from 'react'
import Link from 'next/link'
import { format } from 'date-fns'
import { ArrowLeft, MapPin, PackageCheck, ShoppingBag, Store, Truck } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { useMarketplaceOrders } from '@/features/marketplace/hooks'

const statusStyles: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800',
  accepted: 'bg-cyan-50 text-cyan-800',
  preparing: 'bg-violet-50 text-violet-800',
  ready: 'bg-emerald-50 text-emerald-800',
  in_progress: 'bg-violet-50 text-violet-800',
  delivered: 'bg-emerald-50 text-emerald-800',
  cancelled: 'bg-red-50 text-red-700',
}

export default function CustomerOrdersPage(): React.JSX.Element {
  const { data, loading } = useMarketplaceOrders()
  const orders = data?.data ?? []

  return (
    <DashboardLayout title="My marketplace orders">
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link href="/customer/dashboard" className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-water-700 hover:text-water-800">
              <ArrowLeft className="h-4 w-4" /> Back to marketplace
            </Link>
            <p className="text-xs font-black uppercase text-primary-700">From local store to your door</p>
            <h2 className="mt-1 text-3xl font-black text-navy-950">Your orders</h2>
            <p className="mt-2 text-sm text-gray-500">Track products, payments and fulfilment in one place.</p>
          </div>
          <Link href="/customer/dashboard" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white shadow-[0_10px_24px_rgba(249,115,22,0.22)] transition hover:-translate-y-0.5 hover:bg-primary-700">
            <ShoppingBag className="h-4 w-4" /> Continue shopping
          </Link>
        </div>

        {loading ? (
          <PageLoader />
        ) : orders.length === 0 ? (
          <div className="rounded-lg border border-white/80 bg-white/72 px-6 py-14 text-center shadow-card backdrop-blur-xl">
            <ShoppingBag className="mx-auto h-10 w-10 text-water-600" />
            <h3 className="mt-4 text-xl font-black text-navy-950">Your basket is waiting</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">Browse local stores and your first marketplace order will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <article key={order.id} className="overflow-hidden rounded-lg border border-white/80 bg-white/76 shadow-[0_12px_34px_rgba(11,16,32,0.08)] backdrop-blur-xl">
                <div className="flex flex-col gap-4 border-b border-gray-100 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-water-50 text-water-700"><Store className="h-5 w-5" /></span>
                    <div>
                      <p className="text-xs font-black uppercase text-primary-700">Order #{order.id}</p>
                      <h3 className="mt-1 text-lg font-black text-navy-950">{order.store?.name ?? 'Local marketplace store'}</h3>
                      <p className="mt-1 text-xs text-gray-500">Placed {format(new Date(order.created_at), 'dd MMM yyyy, HH:mm')}</p>
                    </div>
                  </div>
                  <span className={['w-fit rounded-md px-2.5 py-1.5 text-[10px] font-black uppercase', statusStyles[order.status] ?? 'bg-gray-100 text-gray-700'].join(' ')}>
                    {order.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="grid gap-5 px-4 py-4 sm:px-5 lg:grid-cols-[1fr_240px]">
                  <div className="space-y-3">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <PackageCheck className="h-4 w-4 shrink-0 text-water-600" />
                          <span className="truncate font-semibold text-navy-900">{item.quantity} × {item.product_name}</span>
                        </div>
                        <span className="shrink-0 font-bold text-navy-950">R{item.subtotal.toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="flex items-start gap-2 border-t border-gray-100 pt-3 text-xs leading-5 text-gray-500">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" /> {order.delivery_address}
                    </div>
                  </div>

                  <div className="rounded-lg bg-gray-50 p-4">
                    <div className="flex items-center justify-between text-xs text-gray-500"><span>Products</span><span>R{order.subtotal.toFixed(2)}</span></div>
                    <div className="mt-2 flex items-center justify-between text-xs text-gray-500"><span>Delivery</span><span>R{order.delivery_fee.toFixed(2)}</span></div>
                    <div className="mt-3 flex items-center justify-between border-t border-gray-200 pt-3"><span className="text-sm font-bold text-navy-950">Total</span><span className="text-lg font-black text-navy-950">R{order.total.toFixed(2)}</span></div>
                    {order.driver_id && order.status === 'in_progress' && (
                      <Link href={`/customer/orders/${order.id}/tracking`} className="mt-4 flex h-9 items-center justify-center gap-2 rounded-lg bg-navy-950 text-xs font-bold text-white">
                        <Truck className="h-4 w-4" /> Track delivery
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
