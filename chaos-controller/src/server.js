const fastify = require('fastify')({ logger: true });
const Joi = require('joi');
const cron = require('node-cron');

const metrics = require('./metrics');
const DockerController = require('./docker-controller');
const ToxiproxyController = require('./toxiproxy-controller');
const ServiceController = require('./service-controller');

require('dotenv').config();

// Initialize controllers
const dockerController = new DockerController();
const toxiproxyController = new ToxiproxyController();
const serviceController = new ServiceController();

// Register plugins
fastify.register(require('@fastify/cors'), {
  origin: true
});

fastify.register(require('@fastify/helmet'));

// Metrics middleware
fastify.addHook('onRequest', async (request, reply) => {
  request.startTime = Date.now();
});

fastify.addHook('onResponse', async (request, reply) => {
  const duration = (Date.now() - request.startTime) / 1000;
  const labels = {
    method: request.method,
    route: request.routerPath || 'unknown',
    status_code: reply.statusCode
  };
  
  metrics.httpRequestsTotal.inc(labels);
  metrics.httpRequestDuration.observe(labels, duration);
});

// Health check
fastify.get('/health', async (request, reply) => {
  return { 
    status: 'healthy',
    service: 'chaos-controller',
    timestamp: new Date().toISOString()
  };
});

// Metrics endpoint
fastify.get('/metrics', async (request, reply) => {
  reply.type('text/plain');
  return await metrics.register.metrics();
});

// === GENERAL STATUS ===

// Get chaos status (for dashboard)
fastify.get('/chaos/status', async (request, reply) => {
  try {
    const [servicesHealth, dockerContainers, toxiproxyStatus] = await Promise.allSettled([
      serviceController.checkAllServicesHealth(),
      dockerController.listChaosContainers(),
      toxiproxyController.isAvailable()
    ]);

    return {
      service: 'chaos-controller',
      timestamp: new Date().toISOString(),
      chaos: {
        active: serviceController.getActiveExperiments().length > 0 || dockerController.getActiveOperations().length > 0,
        experiments: serviceController.getActiveExperiments().length,
        containers: dockerController.getActiveOperations().length,
        network: toxiproxyStatus.status === 'fulfilled' ? toxiproxyStatus.value : false
      },
      services: servicesHealth.status === 'fulfilled' ? servicesHealth.value : [],
      containers: dockerContainers.status === 'fulfilled' ? dockerContainers.value : [],
      toxiproxy: {
        available: toxiproxyStatus.status === 'fulfilled' ? toxiproxyStatus.value : false
      }
    };
  } catch (error) {
    return reply.status(500).send({
      error: 'Failed to get chaos status',
      message: error.message
    });
  }
});

// Get overall system status
fastify.get('/status', async (request, reply) => {
  try {
    const [servicesHealth, dockerContainers, toxiproxyStatus] = await Promise.allSettled([
      serviceController.checkAllServicesHealth(),
      dockerController.listChaosContainers(),
      toxiproxyController.isAvailable()
    ]);

    return {
      service: 'chaos-controller',
      timestamp: new Date().toISOString(),
      services: servicesHealth.status === 'fulfilled' ? servicesHealth.value : [],
      containers: dockerContainers.status === 'fulfilled' ? dockerContainers.value : [],
      toxiproxy: {
        available: toxiproxyStatus.status === 'fulfilled' ? toxiproxyStatus.value : false
      },
      experiments: {
        active: serviceController.getActiveExperiments().length,
        dockerOperations: dockerController.getActiveOperations().length
      }
    };
  } catch (error) {
    return reply.status(500).send({
      error: 'Failed to get system status',
      message: error.message
    });
  }
});

// === SERVICE CHAOS ENDPOINTS ===

// Get service health
fastify.get('/services/health', async (request, reply) => {
  try {
    const health = await serviceController.checkAllServicesHealth();
    return { services: health };
  } catch (error) {
    return reply.status(500).send({
      error: 'Failed to check services health',
      message: error.message
    });
  }
});

// Get specific service status
fastify.get('/services/:serviceName/status', async (request, reply) => {
  try {
    const { serviceName } = request.params;
    const status = await serviceController.getServiceStatus(serviceName);
    return status;
  } catch (error) {
    return reply.status(404).send({
      error: 'Service not found or unavailable',
      service: request.params.serviceName,
      message: error.message
    });
  }
});

// Update service chaos configuration
fastify.post('/services/:serviceName/chaos', async (request, reply) => {
  try {
    const { serviceName } = request.params;
    const chaosConfig = request.body;
    
    const result = await serviceController.updateChaosConfig(serviceName, chaosConfig);
    return result;
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to apply chaos configuration',
      service: request.params.serviceName,
      message: error.message
    });
  }
});

// Reset service chaos
fastify.post('/services/:serviceName/chaos/reset', async (request, reply) => {
  try {
    const { serviceName } = request.params;
    const result = await serviceController.resetChaosConfig(serviceName);
    return result;
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to reset chaos configuration',
      service: request.params.serviceName,
      message: error.message
    });
  }
});

// Quick chaos actions
fastify.post('/services/:serviceName/chaos/latency', async (request, reply) => {
  try {
    const { serviceName } = request.params;
    const { latencyMs = 1000, jitterMs = 0, duration = null } = request.body;
    
    const result = await serviceController.applyLatencyChaos(serviceName, latencyMs, jitterMs, duration);
    return result;
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to apply latency chaos',
      message: error.message
    });
  }
});

fastify.post('/services/:serviceName/chaos/errors', async (request, reply) => {
  try {
    const { serviceName } = request.params;
    const { errorRate = 0.5, specificErrors = {}, duration = null } = request.body;
    
    const result = await serviceController.applyErrorChaos(serviceName, errorRate, specificErrors, duration);
    return result;
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to apply error chaos',
      message: error.message
    });
  }
});

// === CONTAINER CHAOS ENDPOINTS ===

// List containers
fastify.get('/containers', async (request, reply) => {
  try {
    const containers = await dockerController.listChaosContainers();
    return { containers };
  } catch (error) {
    return reply.status(500).send({
      error: 'Failed to list containers',
      message: error.message
    });
  }
});

// Container actions
fastify.post('/containers/:containerName/:action', async (request, reply) => {
  try {
    const { containerName, action } = request.params;
    const { signal = 'SIGKILL', timeout = 30, autoRestart = false, delay = 0 } = request.body;
    
    let result;
    
    switch (action) {
      case 'kill':
        if (delay > 0) {
          result = dockerController.scheduleContainerChaos(containerName, delay, autoRestart);
        } else {
          result = await dockerController.killContainer(containerName, signal);
        }
        break;
      case 'stop':
        result = await dockerController.stopContainer(containerName, timeout);
        break;
      case 'start':
        result = await dockerController.startContainer(containerName);
        break;
      case 'restart':
        result = await dockerController.restartContainer(containerName, timeout);
        break;
      default:
        return reply.status(400).send({
          error: 'Invalid action',
          validActions: ['kill', 'stop', 'start', 'restart']
        });
    }
    
    return result;
  } catch (error) {
    return reply.status(400).send({
      error: `Failed to ${request.params.action} container`,
      message: error.message
    });
  }
});

// Get container stats
fastify.get('/containers/:containerName/stats', async (request, reply) => {
  try {
    const { containerName } = request.params;
    const stats = await dockerController.getContainerStats(containerName);
    return stats;
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to get container stats',
      message: error.message
    });
  }
});

// List active container operations
fastify.get('/containers/operations', async (request, reply) => {
  const operations = dockerController.getActiveOperations();
  return { operations };
});

// Cancel scheduled operation
fastify.delete('/containers/operations/:operationId', async (request, reply) => {
  try {
    const { operationId } = request.params;
    const result = dockerController.cancelScheduledOperation(operationId);
    return result;
  } catch (error) {
    return reply.status(404).send({
      error: 'Failed to cancel operation',
      message: error.message
    });
  }
});

// === NETWORK CHAOS ENDPOINTS (Toxiproxy) ===

// Initialize network proxies
fastify.post('/network/initialize', async (request, reply) => {
  try {
    const available = await toxiproxyController.isAvailable();
    if (!available) {
      return reply.status(503).send({
        error: 'Toxiproxy is not available',
        message: 'Make sure Toxiproxy is running and accessible'
      });
    }
    
    const results = await toxiproxyController.initializeServiceProxies();
    return { 
      message: 'Network proxies initialized',
      results 
    };
  } catch (error) {
    return reply.status(500).send({
      error: 'Failed to initialize network proxies',
      message: error.message
    });
  }
});

// List network proxies
fastify.get('/network/proxies', async (request, reply) => {
  try {
    const proxies = await toxiproxyController.listProxies();
    return { proxies };
  } catch (error) {
    return reply.status(500).send({
      error: 'Failed to list network proxies',
      message: error.message
    });
  }
});

// Get network status
fastify.get('/network/status', async (request, reply) => {
  try {
    const status = await toxiproxyController.getStatus();
    return { 
      available: await toxiproxyController.isAvailable(),
      status 
    };
  } catch (error) {
    return reply.status(500).send({
      error: 'Failed to get network status',
      message: error.message
    });
  }
});

// Add network latency
fastify.post('/network/:proxyName/latency', async (request, reply) => {
  try {
    const { proxyName } = request.params;
    const { latency = 1000, jitter = 0, toxicName = `latency_${Date.now()}` } = request.body;
    
    const result = await toxiproxyController.addLatency(proxyName, toxicName, latency, jitter);
    return {
      message: 'Network latency added',
      toxic: result
    };
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to add network latency',
      message: error.message
    });
  }
});

// Add bandwidth limitation
fastify.post('/network/:proxyName/bandwidth', async (request, reply) => {
  try {
    const { proxyName } = request.params;
    const { rate = 100, toxicName = `bandwidth_${Date.now()}` } = request.body; // KB/s
    
    const result = await toxiproxyController.addBandwidth(proxyName, toxicName, rate);
    return {
      message: 'Bandwidth limitation added',
      toxic: result
    };
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to add bandwidth limitation',
      message: error.message
    });
  }
});

// Clear proxy toxics
fastify.delete('/network/:proxyName/toxics', async (request, reply) => {
  try {
    const { proxyName } = request.params;
    const results = await toxiproxyController.clearToxics(proxyName);
    return {
      message: 'Toxics cleared',
      results
    };
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to clear toxics',
      message: error.message
    });
  }
});

// === CHAOS SCENARIOS ===

// List available scenarios
fastify.get('/scenarios', async (request, reply) => {
  return {
    scenarios: [
      {
        name: 'high-latency',
        description: 'Apply high latency (1-3 seconds) to all services',
        duration: '1 minute'
      },
      {
        name: 'partial-outage',
        description: 'Apply 30-70% error rate to all services',
        duration: '1.5 minutes'
      },
      {
        name: 'intermittent-errors',
        description: 'Apply low error rate with variable latency',
        duration: '2 minutes'
      },
      {
        name: 'cascade-failure',
        description: 'Staged failure starting with payments, cascading to others',
        duration: '3 minutes'
      }
    ]
  };
});

// Apply chaos scenario
fastify.post('/scenarios/:scenarioName', async (request, reply) => {
  try {
    const { scenarioName } = request.params;
    const { services = [] } = request.body;
    
    const result = await serviceController.applyScenario(scenarioName, services);
    return {
      message: `Scenario ${scenarioName} applied`,
      ...result
    };
  } catch (error) {
    return reply.status(400).send({
      error: 'Failed to apply scenario',
      scenario: request.params.scenarioName,
      message: error.message
    });
  }
});

// === EXPERIMENTS MANAGEMENT ===

// List active experiments
fastify.get('/experiments', async (request, reply) => {
  const serviceExperiments = serviceController.getActiveExperiments();
  const containerOperations = dockerController.getActiveOperations();
  
  return {
    experiments: {
      services: serviceExperiments,
      containers: containerOperations,
      total: serviceExperiments.length + containerOperations.length
    }
  };
});

// Stop experiment
fastify.delete('/experiments/:experimentId', async (request, reply) => {
  try {
    const { experimentId } = request.params;
    const result = await serviceController.stopExperiment(experimentId);
    return result;
  } catch (error) {
    return reply.status(404).send({
      error: 'Failed to stop experiment',
      message: error.message
    });
  }
});

// Emergency stop - reset all chaos
fastify.post('/emergency-stop', async (request, reply) => {
  try {
    const results = {
      services: [],
      containers: [],
      network: []
    };
    
    // Reset all service chaos
    const services = ['orders-api', 'payments-api', 'inventory-api'];
    for (const service of services) {
      try {
        await serviceController.resetChaosConfig(service);
        results.services.push({ service, status: 'reset' });
      } catch (error) {
        results.services.push({ service, status: 'error', error: error.message });
      }
    }
    
    // Cancel all scheduled container operations
    const operations = dockerController.getActiveOperations();
    for (const op of operations) {
      try {
        dockerController.cancelScheduledOperation(op.id);
        results.containers.push({ operation: op.id, status: 'cancelled' });
      } catch (error) {
        results.containers.push({ operation: op.id, status: 'error', error: error.message });
      }
    }
    
    // Clear all network toxics
    try {
      const proxies = await toxiproxyController.listProxies();
      for (const proxyName of Object.keys(proxies)) {
        try {
          await toxiproxyController.clearToxics(proxyName);
          results.network.push({ proxy: proxyName, status: 'cleared' });
        } catch (error) {
          results.network.push({ proxy: proxyName, status: 'error', error: error.message });
        }
      }
    } catch (error) {
      results.network.push({ status: 'error', error: error.message });
    }
    
    console.log('🚨 EMERGENCY STOP executed - all chaos experiments reset');
    
    return {
      message: 'Emergency stop executed',
      results
    };
  } catch (error) {
    return reply.status(500).send({
      error: 'Emergency stop failed',
      message: error.message
    });
  }
});

// === AUTOMATED CHAOS (Cron Jobs) ===

// Schedule random chaos (every 5 minutes during business hours)
cron.schedule('*/5 9-17 * * 1-5', async () => {
  try {
    console.log('🎲 Executing scheduled random chaos...');
    
    const scenarios = ['high-latency', 'intermittent-errors'];
    const randomScenario = scenarios[Math.floor(Math.random() * scenarios.length)];
    const randomService = ['orders-api', 'payments-api', 'inventory-api'][Math.floor(Math.random() * 3)];
    
    await serviceController.applyScenario(randomScenario, [randomService]);
    
    console.log(`🎲 Applied random scenario: ${randomScenario} to ${randomService}`);
  } catch (error) {
    console.error('Scheduled chaos failed:', error.message);
  }
}, {
  scheduled: false // Disabled by default
});

// Start server
const start = async () => {
  try {
    const port = process.env.PORT || 8080;
    const host = process.env.HOST || '0.0.0.0';
    
    await fastify.listen({ port, host });
    console.log(`🌪️  Chaos Controller running on http://${host}:${port}`);
    
    // Initialize network proxies on startup
    setTimeout(async () => {
      try {
        const available = await toxiproxyController.isAvailable();
        if (available) {
          await toxiproxyController.initializeServiceProxies();
          console.log('🌐 Network proxies initialized');
        } else {
          console.log('⚠️  Toxiproxy not available - network chaos disabled');
        }
      } catch (error) {
        console.error('Failed to initialize network proxies:', error.message);
      }
    }, 5000);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('📡 Received SIGINT, executing emergency stop...');
  try {
    // Emergency stop before shutdown
    const services = ['orders-api', 'payments-api', 'inventory-api'];
    await Promise.all(services.map(service => 
      serviceController.resetChaosConfig(service).catch(() => {})
    ));
  } catch (error) {
    console.error('Error during emergency stop:', error.message);
  }
  
  await fastify.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('📡 Received SIGTERM, executing emergency stop...');
  try {
    // Emergency stop before shutdown
    const services = ['orders-api', 'payments-api', 'inventory-api'];
    await Promise.all(services.map(service => 
      serviceController.resetChaosConfig(service).catch(() => {})
    ));
  } catch (error) {
    console.error('Error during emergency stop:', error.message);
  }
  
  await fastify.close();
  process.exit(0);
});

start();
