/** @type {import('next').NextConfig} */
const allowsLocalApiImages = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?:\/|$)/.test(
  process.env.NEXT_PUBLIC_API_URL ?? ''
)

const nextConfig = {
  agentRules: false,
  images: {
    dangerouslyAllowLocalIP: allowsLocalApiImages,
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '8000', pathname: '/storage/**' },
      { protocol: 'http', hostname: '127.0.0.1', port: '8000', pathname: '/storage/**' },
      { protocol: 'http', hostname: 'localhost', port: '8000', pathname: '/images/**' },
      { protocol: 'http', hostname: '127.0.0.1', port: '8000', pathname: '/images/**' },
    ],
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_GOOGLE_MAPS_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY,
  },
}

export default nextConfig
