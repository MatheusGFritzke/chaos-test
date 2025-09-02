/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  async rewrites() {
    return [
      {
        source: '/api/orders/:path*',
        destination: (process.env.ORDERS_API_URL || 'http://orders-api:3000') + '/:path*',
      },
      {
        source: '/api/chaos/:path*',
        destination: (process.env.CHAOS_CONTROLLER_URL || 'http://chaos-controller:8080') + '/:path*',
      },
      {
        source: '/api/inventory/:path*',
        destination: (process.env.INVENTORY_API_URL || 'http://inventory-api:3000') + '/:path*',
      },
      {
        source: '/api/payments/:path*',
        destination: (process.env.PAYMENTS_API_URL || 'http://payments-api:3000') + '/:path*',
      },
    ]
  },
}

module.exports = nextConfig
