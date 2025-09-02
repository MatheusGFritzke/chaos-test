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

const ordersTotal = new promClient.Counter({
  name: 'orders_total',
  help: 'Total number of orders',
  labelNames: ['status'],
  registers: [register],
});

const circuitBreakerStatus = new promClient.Gauge({
  name: 'circuit_breaker_status',
  help: 'Circuit breaker status (0=closed, 1=open, 2=half-open)',
  labelNames: ['service'],
  registers: [register],
});

const externalCallsTotal = new promClient.Counter({
  name: 'external_calls_total',
  help: 'Total number of external service calls',
  labelNames: ['service', 'status'],
  registers: [register],
});

const externalCallDuration = new promClient.Histogram({
  name: 'external_call_duration_seconds',
  help: 'Duration of external service calls in seconds',
  labelNames: ['service', 'status'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
  registers: [register],
});

module.exports = {
  register,
  httpRequestsTotal,
  httpRequestDuration,
  ordersTotal,
  circuitBreakerStatus,
  externalCallsTotal,
  externalCallDuration,
};
