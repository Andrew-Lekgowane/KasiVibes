'use client'

import React, { useCallback, useEffect, useMemo, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { useAuth } from '@/context/AuthContext'
import { notificationApi } from '@/lib/api'
import { currentNotificationPermission, ensurePushSubscription } from '@/lib/pushNotifications'
import type { AppNotificationData, User } from '@/lib/types'

const MESSAGE_TYPE = 'KASIVIBES_PUSH_NOTIFICATION'
const DIAGNOSTIC_MESSAGE_TYPE = 'KASIVIBES_PUSH_DIAGNOSTIC'
const LOG_PREFIX = '[KasiVibes Notifications]'
const FOREGROUND_POLL_INTERVAL_MS = 15000
type KasiVibesNotificationOptions = NotificationOptions & {
  renotify?: boolean
  timestamp?: number
  vibrate?: number[]
}

function logStage(stage: string, detail?: unknown): void {
  if (process.env.NEXT_PUBLIC_NOTIFICATION_DEBUG === 'false') return
  console.info(`${LOG_PREFIX} ${stage}`, detail ?? '')
}

function configuredAdminTypes(): string[] {
  return (process.env.NEXT_PUBLIC_PUSH_ADMIN_TYPES ?? 'Super Admin,Operations Admin')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}

function canUsePushNotifications(user: User | null): boolean {
  if (!user || user.role !== 'admin') return false

  const adminTypes = configuredAdminTypes()
  if (adminTypes.length === 0) return true

  return Boolean(user.admin_type && adminTypes.includes(user.admin_type))
}

function isPushMessage(data: unknown): data is { type: string; payload: AppNotificationData } {
  return Boolean(
    data
      && typeof data === 'object'
      && 'type' in data
      && (data as { type?: string }).type === MESSAGE_TYPE
      && 'payload' in data
      && typeof (data as { payload?: unknown }).payload === 'object'
  )
}

function isDiagnosticMessage(data: unknown): data is {
  type: string
  payload: { level?: string; stage?: string; detail?: unknown; timestamp?: string }
} {
  return Boolean(
    data
      && typeof data === 'object'
      && 'type' in data
      && (data as { type?: string }).type === DIAGNOSTIC_MESSAGE_TYPE
      && 'payload' in data
      && typeof (data as { payload?: unknown }).payload === 'object'
  )
}

function notificationDedupeKey(payload: AppNotificationData): string {
  return [
    payload.type,
    payload.order_id ?? '',
    payload.url ?? '',
    payload.created_at ?? '',
  ].join(':')
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value : fallback
}

function vibrationValue(value: unknown): number[] {
  if (!Array.isArray(value)) return [120, 60, 120]

  const pattern = value
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry) && entry >= 0)

  return pattern.length > 0 ? pattern : [120, 60, 120]
}

async function showNativeForegroundNotification(payload: AppNotificationData, source: string): Promise<void> {
  if (source === 'service_worker') return
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return
  if (!('serviceWorker' in navigator)) return

  try {
    const registration = await navigator.serviceWorker.ready
    const url = stringValue(payload.url, '/')
    const options: KasiVibesNotificationOptions = {
      body: stringValue(payload.body, 'You have a new notification.'),
      icon: stringValue(payload.icon, '/icon.svg'),
      badge: stringValue(payload.badge, '/icon.svg'),
      tag: stringValue(payload.tag, notificationDedupeKey(payload)),
      renotify: false,
      timestamp: Date.now(),
      vibrate: vibrationValue(payload.vibrate),
      data: {
        ...payload,
        url,
      },
    }

    await registration.showNotification(stringValue(payload.title, 'KasiVibes'), options)
    logStage('foreground.native_notification.shown', {
      source,
      url,
      tag: options.tag,
      vibrate: options.vibrate,
    })
  } catch (error) {
    console.error('Failed to show KasiVibes foreground browser notification.', error)
  }
}

export function NotificationManager(): null {
  const { user } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const setupKeyRef = useRef<string | null>(null)
  const promptToastIdRef = useRef<string | null>(null)
  const seenDatabaseNotificationIdsRef = useRef<Set<string>>(new Set())
  const shownNotificationKeysRef = useRef<Set<string>>(new Set())
  const pollInitializedRef = useRef(false)
  const onAuthPage = pathname === '/login'
    || pathname === '/register'
    || pathname === '/forgot-password'
    || pathname === '/reset-password'
  const eligible = !onAuthPage && canUsePushNotifications(user)

  const setupKey = useMemo(() => {
    if (!user || !eligible) return null
    return `${user.id}:${user.admin_type ?? user.role}`
  }, [eligible, user])

  const showForegroundNotification = useCallback(
    (payload: AppNotificationData, source: string): void => {
      const dedupeKey = notificationDedupeKey(payload)
      if (shownNotificationKeysRef.current.has(dedupeKey)) {
        logStage('foreground.toast.skipped_duplicate', { source, dedupeKey })
        return
      }

      shownNotificationKeysRef.current.add(dedupeKey)
      logStage('foreground.toast.shown', { source, dedupeKey, payload })
      void showNativeForegroundNotification(payload, source)

      toast.custom((toastInstance) => (
        <button
          type="button"
          onClick={() => {
            toast.dismiss(toastInstance.id)
            if (payload.url) router.push(payload.url)
          }}
          className={[
            'block w-full max-w-sm rounded-lg border border-water-100 bg-white px-4 py-3 text-left shadow-water',
            'transition hover:border-water-300 focus:outline-none focus:ring-2 focus:ring-water-300',
          ].join(' ')}
        >
          <span className="block text-sm font-bold text-navy-950">
            {payload.title ?? 'KasiVibes'}
          </span>
          <span className="mt-1 block text-sm text-gray-600">
            {payload.body ?? 'You have a new notification.'}
          </span>
        </button>
      ))
    },
    [router]
  )

  const enableNotifications = useCallback(
    async (requestPermission: boolean): Promise<void> => {
      logStage('manager.setup.started', {
        userId: user?.id,
        role: user?.role,
        adminType: user?.admin_type,
        requestPermission,
        permission: currentNotificationPermission(),
      })

      let result
      try {
        result = await ensurePushSubscription({ requestPermission })
      } catch (error) {
        console.error('Failed to register KasiVibes push notifications.', error)
        if (requestPermission) {
          toast.error('Notifications could not be enabled right now.')
        }
        return
      }

      logStage('manager.setup.completed', result)

      if (result.status === 'subscribed') {
        if (requestPermission) {
          toast.success('Browser notifications are enabled.')
        }
        return
      }

      if (result.status === 'default') {
        if (promptToastIdRef.current) return

        promptToastIdRef.current = toast.custom((toastInstance) => (
          <div className="w-full max-w-sm rounded-lg border border-water-100 bg-white p-4 shadow-water">
            <p className="text-sm font-bold text-navy-950">Enable KasiVibes notifications</p>
            <p className="mt-1 text-sm text-gray-600">
              Get notified when customers place new orders.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="rounded-lg bg-water-600 px-3 py-2 text-sm font-semibold text-white hover:bg-water-700"
                onClick={() => {
                  toast.dismiss(toastInstance.id)
                  promptToastIdRef.current = null
                  void enableNotifications(true)
                }}
              >
                Enable
              </button>
              <button
                type="button"
                className="rounded-lg border border-water-100 px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-water-50"
                onClick={() => {
                  toast.dismiss(toastInstance.id)
                  promptToastIdRef.current = null
                }}
              >
                Later
              </button>
            </div>
          </div>
        ), { duration: Infinity })
        return
      }

      if (result.status === 'not_configured') {
        if (requestPermission) {
          toast.error('Notifications are not configured on the backend.')
        }
        return
      }

      if (result.status === 'denied') {
        if (requestPermission) {
          toast.error('Browser notification permission is blocked for this site.')
        }
        return
      }

      if (result.status === 'failed' && requestPermission) {
        toast.error(result.detail ?? 'Notifications could not be enabled right now.')
      }
    },
    [user]
  )

  useEffect(() => {
    logStage('manager.eligibility', {
      userId: user?.id,
      role: user?.role,
      adminType: user?.admin_type,
      eligible,
      configuredAdminTypes: configuredAdminTypes(),
    })

    if (!setupKey) {
      if (promptToastIdRef.current) {
        toast.dismiss(promptToastIdRef.current)
        promptToastIdRef.current = null
      }
      setupKeyRef.current = null
      seenDatabaseNotificationIdsRef.current.clear()
      shownNotificationKeysRef.current.clear()
      pollInitializedRef.current = false
      return
    }

    if (setupKeyRef.current === setupKey) return

    setupKeyRef.current = setupKey

    void enableNotifications(false).catch((error) => {
      console.error('Failed to register KasiVibes push notifications.', error)
    })
  }, [eligible, enableNotifications, setupKey, user])

  useEffect(() => {
    if (!setupKey) return

    let cancelled = false
    let pollTimeout: number | undefined

    async function pollDatabaseNotifications(): Promise<void> {
      try {
        logStage('foreground.poll.started', {
          initialized: pollInitializedRef.current,
        })

        const response = await notificationApi.list(1)
        const notifications = response.data ?? []
        const newNotifications = notifications.filter((notification) => {
          if (seenDatabaseNotificationIdsRef.current.has(notification.id)) return false

          seenDatabaseNotificationIdsRef.current.add(notification.id)
          return true
        })

        if (!pollInitializedRef.current) {
          pollInitializedRef.current = true
          logStage('foreground.poll.initialized', {
            fetched: notifications.length,
          })
          return
        }

        for (const notification of [...newNotifications].reverse()) {
          if (notification.read_at) continue

          logStage('foreground.poll.notification_detected', {
            notificationId: notification.id,
            type: notification.data?.type,
            orderId: notification.data?.order_id,
          })

          showForegroundNotification(notification.data, 'database_poll')
        }

        logStage('foreground.poll.completed', {
          fetched: notifications.length,
          newCount: newNotifications.length,
        })
      } catch (error) {
        console.error('Failed to poll KasiVibes notifications.', error)
      } finally {
        if (!cancelled) {
          pollTimeout = window.setTimeout(pollDatabaseNotifications, FOREGROUND_POLL_INTERVAL_MS)
        }
      }
    }

    void pollDatabaseNotifications()

    return () => {
      cancelled = true
      if (pollTimeout) window.clearTimeout(pollTimeout)
    }
  }, [setupKey, showForegroundNotification])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return

    function handleMessage(event: MessageEvent): void {
      if (isDiagnosticMessage(event.data)) {
        logStage('service_worker.diagnostic', event.data.payload)
        return
      }

      if (!isPushMessage(event.data)) return

      const payload = event.data.payload
      logStage('foreground.message.received', payload)
      showForegroundNotification(payload, 'service_worker')
    }

    navigator.serviceWorker.addEventListener('message', handleMessage)

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage)
    }
  }, [showForegroundNotification])

  return null
}
