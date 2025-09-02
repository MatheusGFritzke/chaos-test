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

const paymentsTotal = new promClient.Counter({
  name: 'payments_total',
  help: 'Total number of payment attempts',
  labelNames: ['method', 'status'],
  registers: [register],
});

const paymentsAmount = new promClient.Histogram({
  name: 'payments_amount',
  help: 'Payment amounts processed',
  labelNames: ['method', 'status'],
  buckets: [10, 50, 100, 250, 500, 1000, 2500, 5000],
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
  paymentsTotal,
  paymentsAmount,
  chaosLatency,
  chaosErrorRate,
};
