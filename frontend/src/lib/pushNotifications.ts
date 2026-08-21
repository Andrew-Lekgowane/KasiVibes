import { notificationApi } from './api'
import type { PushSubscriptionPayload } from './types'

export type PushSetupStatus =
  | 'subscribed'
  | 'default'
  | 'denied'
  | 'unsupported'
  | 'not_configured'
  | 'failed'

export interface PushSetupResult {
  status: PushSetupStatus
  detail?: string
}

interface EnsurePushSubscriptionOptions {
  requestPermission?: boolean
}

const LOG_PREFIX = '[KasiVibes Notifications]'
const debugEnabled = process.env.NEXT_PUBLIC_NOTIFICATION_DEBUG !== 'false'

function logStage(stage: string, detail?: unknown): void {
  if (!debugEnabled) return
  console.info(`${LOG_PREFIX} ${stage}`, detail ?? '')
}

function logWarning(stage: string, detail?: unknown): void {
  console.warn(`${LOG_PREFIX} ${stage}`, detail ?? '')
}

function logError(stage: string, detail?: unknown): void {
  console.error(`${LOG_PREFIX} ${stage}`, detail ?? '')
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'Unknown error'
}

function isLocalhost(): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
}

function isPushSupported(): boolean {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window
    && (window.isSecureContext || isLocalhost())
}

export function currentNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }

  return Notification.permission
}

function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length))

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }

  return outputArray.buffer
}

function arrayBufferToUrlBase64(buffer: BufferSource | null | undefined): string | null {
  if (!buffer) return null

  const bytes = buffer instanceof ArrayBuffer
    ? new Uint8Array(buffer)
    : new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)

  let binary = ''
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }

  return window.btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function normalizeUrlBase64(value: string): string {
  return value.trim().replace(/=+$/, '')
}

function subscriptionUsesPublicKey(subscription: PushSubscription, publicKey: string): boolean {
  const existingKey = arrayBufferToUrlBase64(subscription.options.applicationServerKey)

  if (!existingKey) {
    logWarning('subscription.application_server_key.unavailable')
    return true
  }

  return existingKey === normalizeUrlBase64(publicKey)
}

function subscriptionToPayload(subscription: PushSubscription): PushSubscriptionPayload {
  const subscriptionJson = subscription.toJSON()
  const endpoint = subscriptionJson.endpoint
  const p256dh = subscriptionJson.keys?.p256dh
  const auth = subscriptionJson.keys?.auth

  if (!endpoint || !p256dh || !auth) {
    throw new Error('Push subscription is missing required browser keys.')
  }

  return {
    endpoint,
    expirationTime: subscriptionJson.expirationTime ?? null,
    keys: {
      p256dh,
      auth,
    },
    contentEncoding: 'aes128gcm',
  }
}

async function setupPushSubscription(options: EnsurePushSubscriptionOptions = {}): Promise<PushSetupResult> {
  const requestPermission = options.requestPermission ?? true
  logStage('support.check', {
    hasWindow: typeof window !== 'undefined',
    hasServiceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    hasPushManager: typeof window !== 'undefined' && 'PushManager' in window,
    hasNotification: typeof window !== 'undefined' && 'Notification' in window,
    secureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
    hostname: typeof window !== 'undefined' ? window.location.hostname : null,
    requestPermission,
  })

  if (!isPushSupported()) {
    logWarning('support.unsupported')
    return { status: 'unsupported', detail: 'This browser/context does not support Service Worker Push notifications.' }
  }

  if (Notification.permission === 'denied') {
    logWarning('permission.denied')
    return { status: 'denied', detail: 'Browser notification permission is blocked.' }
  }

  if (Notification.permission !== 'granted' && !requestPermission) {
    logStage('permission.default_waiting_for_user_gesture')
    return { status: Notification.permission, detail: 'Waiting for an explicit user action to request permission.' }
  }

  const permission = Notification.permission === 'granted'
    ? Notification.permission
    : await Notification.requestPermission()
  logStage('permission.result', { permission })

  if (permission !== 'granted') {
    return { status: permission, detail: 'Notification permission was not granted.' }
  }

  logStage('service_worker.register.started', { script: '/sw.js' })
  const registration = await navigator.serviceWorker.register('/sw.js')
  logStage('service_worker.register.completed', {
    scope: registration.scope,
    active: Boolean(registration.active),
    installing: Boolean(registration.installing),
    waiting: Boolean(registration.waiting),
  })

  await navigator.serviceWorker.ready
  logStage('service_worker.ready', { scope: registration.scope })

  logStage('backend.public_key.request.started')
  let keyResponse
  try {
    keyResponse = await notificationApi.vapidPublicKey()
  } catch (error) {
    logError('backend.public_key.request.failed', error)
    return {
      status: 'failed',
      detail: `Could not reach the backend notification API: ${errorMessage(error)}`,
    }
  }
  logStage('backend.public_key.request.completed', {
    configured: keyResponse.configured,
    hasPublicKey: Boolean(keyResponse.public_key),
  })

  if (!keyResponse.configured || !keyResponse.public_key) {
    logWarning('backend.vapid.not_configured')
    return { status: 'not_configured', detail: 'Backend VAPID keys are not configured.' }
  }

  let subscription = await registration.pushManager.getSubscription()
  logStage('subscription.lookup.completed', {
    exists: Boolean(subscription),
    endpoint: subscription?.endpoint,
  })

  if (subscription && !subscriptionUsesPublicKey(subscription, keyResponse.public_key)) {
    const staleEndpoint = subscription.endpoint
    logWarning('subscription.vapid_key_mismatch', {
      endpoint: staleEndpoint,
    })

    try {
      await notificationApi.deletePushSubscription(staleEndpoint)
      logStage('backend.subscription.delete_stale.completed', { endpoint: staleEndpoint })
    } catch (error) {
      logWarning('backend.subscription.delete_stale.failed', error)
    }

    await subscription.unsubscribe()
    logStage('browser.subscription.unsubscribe_stale.completed', { endpoint: staleEndpoint })
    subscription = null
  }

  if (!subscription) {
    logStage('subscription.create.started')
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToArrayBuffer(keyResponse.public_key),
    })
    logStage('subscription.create.completed', {
      endpoint: subscription.endpoint,
    })
  }

  logStage('backend.subscription.save.started', {
    endpoint: subscription.endpoint,
  })
  let response
  try {
    response = await notificationApi.savePushSubscription(subscriptionToPayload(subscription))
  } catch (error) {
    logError('backend.subscription.save.failed', error)
    return {
      status: 'failed',
      detail: `Could not save this browser's push subscription: ${errorMessage(error)}`,
    }
  }

  logStage('backend.subscription.save.completed', response)

  return { status: 'subscribed' }
}

export async function ensurePushSubscription(options: EnsurePushSubscriptionOptions = {}): Promise<PushSetupResult> {
  try {
    return await setupPushSubscription(options)
  } catch (error) {
    logWarning('setup.unavailable', {
      name: error instanceof DOMException ? error.name : undefined,
    })

    return {
      status: 'failed',
      detail: 'Browser notifications are unavailable right now. KasiVibes will continue to work normally.',
    }
  }
}

export async function unsubscribeCurrentPushSubscription(authToken?: string | null): Promise<void> {
  if (!isPushSupported()) {
    logStage('unsubscribe.skipped_unsupported')
    return
  }

  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) {
    logStage('unsubscribe.skipped_no_registration')
    return
  }

  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    logStage('unsubscribe.skipped_no_subscription')
    return
  }

  try {
    logStage('backend.subscription.delete.started', { endpoint: subscription.endpoint })
    await notificationApi.deletePushSubscription(subscription.endpoint, authToken)
    logStage('backend.subscription.delete.completed')
  } catch (error) {
    logError('backend.subscription.delete.failed', error)
  }

  await subscription.unsubscribe()
  logStage('browser.subscription.unsubscribe.completed')
}
