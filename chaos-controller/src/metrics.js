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

const chaosExperimentsTotal = new promClient.Counter({
  name: 'chaos_experiments_total',
  help: 'Total number of chaos experiments executed',
  labelNames: ['service', 'type', 'status'],
  registers: [register],
});

const activeChaosExperiments = new promClient.Gauge({
  name: 'active_chaos_experiments',
  help: 'Number of currently active chaos experiments',
  labelNames: ['service', 'type'],
  registers: [register],
});

const containerActions = new promClient.Counter({
  name: 'container_actions_total',
  help: 'Total number of container actions (kill/restart)',
  labelNames: ['action', 'container', 'status'],
  registers: [register],
});

const networkProxiesActive = new promClient.Gauge({
  name: 'network_proxies_active',
  help: 'Number of active network proxies',
  registers: [register],
});

module.exports = {
  register,
  httpRequestsTotal,
  httpRequestDuration,
  chaosExperimentsTotal,
  activeChaosExperiments,
  containerActions,
  networkProxiesActive,
};
