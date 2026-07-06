const MESSAGE_TYPE = 'WATERDROPS_PUSH_NOTIFICATION'
const DIAGNOSTIC_MESSAGE_TYPE = 'WATERDROPS_PUSH_DIAGNOSTIC'
const LOG_PREFIX = '[WaterDrops Service Worker]'

const DEFAULT_NOTIFICATION = {
  title: 'WaterDrops',
  body: 'You have a new notification.',
  url: '/',
  icon: '/icon.svg',
  badge: '/icon.svg',
  vibrate: [120, 60, 120],
}

self.addEventListener('install', (event) => {
  logStage('install')
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  logStage('activate')
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  const payload = readPushPayload(event)
  logStage('push.received', payload)

  event.waitUntil(
    handlePush(payload).catch((error) => {
      logError('push.failed', error)
      throw error
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  logStage('notification.click', {
    action: event.action,
    data: event.notification?.data,
  })
  event.notification.close()

  const url = event.notification?.data?.url || DEFAULT_NOTIFICATION.url
  event.waitUntil(focusOrOpenClient(url))
})

self.addEventListener('notificationclose', (event) => {
  logStage('notification.close', {
    data: event.notification?.data,
  })
})

function readPushPayload(event) {
  if (!event.data) return { ...DEFAULT_NOTIFICATION }

  try {
    return {
      ...DEFAULT_NOTIFICATION,
      ...event.data.json(),
    }
  } catch (error) {
    return {
      ...DEFAULT_NOTIFICATION,
      body: event.data.text() || DEFAULT_NOTIFICATION.body,
    }
  }
}

async function handlePush(payload) {
  await notifyOpenClients(payload)

  const title = payload.title || DEFAULT_NOTIFICATION.title
  const options = {
    body: payload.body || DEFAULT_NOTIFICATION.body,
    icon: payload.icon || DEFAULT_NOTIFICATION.icon,
    badge: payload.badge || DEFAULT_NOTIFICATION.badge,
    tag: payload.tag || undefined,
    renotify: Boolean(payload.tag),
    vibrate: Array.isArray(payload.vibrate) ? payload.vibrate : DEFAULT_NOTIFICATION.vibrate,
    timestamp: typeof payload.timestamp === 'number' ? payload.timestamp : Date.now(),
    data: {
      ...payload,
      url: payload.url || DEFAULT_NOTIFICATION.url,
    },
    actions: [
      {
        action: 'view',
        title: 'View',
      },
    ],
  }

  await self.registration.showNotification(title, options)
  logStage('notification.shown', {
    title,
    url: options.data.url,
    tag: options.tag,
    vibrate: options.vibrate,
  })
}

async function notifyOpenClients(payload) {
  const windowClients = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  })

  for (const client of windowClients) {
    client.postMessage({
      type: MESSAGE_TYPE,
      payload,
    })
  }

  logStage('clients.notified', {
    clientCount: windowClients.length,
  })
}

async function focusOrOpenClient(url) {
  const targetUrl = new URL(url, self.location.origin).href
  const windowClients = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  })

  for (const client of windowClients) {
    const clientUrl = new URL(client.url)
    if (clientUrl.origin !== self.location.origin) continue

    if ('navigate' in client) {
      const navigatedClient = await client.navigate(targetUrl)
      if (navigatedClient) {
        logStage('client.navigated_and_focused', { targetUrl })
        return navigatedClient.focus()
      }
    }

    logStage('client.focused', { targetUrl })
    return client.focus()
  }

  logStage('client.opened', { targetUrl })
  return self.clients.openWindow(targetUrl)
}

function logStage(stage, detail) {
  console.info(`${LOG_PREFIX} ${stage}`, detail || '')
  void notifyDiagnosticClients('info', stage, detail)
}

function logError(stage, detail) {
  console.error(`${LOG_PREFIX} ${stage}`, detail || '')
  void notifyDiagnosticClients('error', stage, serializeError(detail))
}

async function notifyDiagnosticClients(level, stage, detail) {
  try {
    const windowClients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    })

    for (const client of windowClients) {
      client.postMessage({
        type: DIAGNOSTIC_MESSAGE_TYPE,
        payload: {
          level,
          stage,
          detail,
          timestamp: new Date().toISOString(),
        },
      })
    }
  } catch (error) {
    console.error(`${LOG_PREFIX} diagnostic_relay.failed`, error)
  }
}

function serializeError(error) {
  if (!error || typeof error !== 'object') return error

  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
  }
}
