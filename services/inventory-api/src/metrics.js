const promClient = require('prom-client');

// Create a Registry
const register = new promClient.Registry();

// Add default metrics
promClient.collectDefaultMetrics({ register });

// Custom metrics
const httpRequestsTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
  registers: [register],
});

const inventoryReservationsTotal = new promClient.Counter({
  name: 'inventory_reservations_total',
  help: 'Total number of inventory reservations',
  labelNames: ['status'],
  registers: [register],
});

const inventoryLevels = new promClient.Gauge({
  name: 'inventory_levels',
  help: 'Current inventory levels by product',
  labelNames: ['product_id'],
  registers: [register],
});

const inventoryReservations = new promClient.Gauge({
  name: 'inventory_reservations',
  help: 'Current inventory reservations by product',
  labelNames: ['product_id'],
  registers: [register],
});

const chaosLatency = new promClient.Gauge({
  name: 'chaos_latency_seconds',
  help: 'Artificial latency added by chaos controller',
  registers: [register],
});

const chaosErrorRate = new promClient.Gauge({
  name: 'chaos_error_rate',
  help: 'Error rate injected by chaos controller (0-1)',
  registers: [register],
});

module.exports = {
  register,
  httpRequestsTotal,
  httpRequestDuration,
  inventoryReservationsTotal,
  inventoryLevels,
  inventoryReservations,
  chaosLatency,
  chaosErrorRate,
};
