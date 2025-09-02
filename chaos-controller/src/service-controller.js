const axios = require('axios');
const metrics = require('./metrics');

class ServiceController {
  constructor() {
    this.services = {
      'orders-api': {
        name: 'orders-api',
        url: process.env.ORDERS_API_URL || 'http://orders-api:3000',
        chaosEndpoint: '/chaos/config'
      },
      'payments-api': {
        name: 'payments-api',
        url: process.env.PAYMENTS_API_URL || 'http://payments-api:3000',
        chaosEndpoint: '/chaos/config'
      },
      'inventory-api': {
        name: 'inventory-api',
        url: process.env.INVENTORY_API_URL || 'http://inventory-api:3000',
        chaosEndpoint: '/chaos/config'
      }
    };

    this.httpClient = axios.create({
      timeout: 5000
    });

    this.activeExperiments = new Map();
  }

  // Check service health
  async checkServiceHealth(serviceName) {
    try {
      const service = this.services[serviceName];
      if (!service) {
        throw new Error(`Service ${serviceName} not found`);
      }
      const start = Date.now();
      const response = await this.httpClient.get(`${service.url}/health`);
      const responseTime = Date.now() - start;
      return {
        service: serviceName,
        healthy: true,
        status: response.data,
        responseTime: responseTime
      };
    } catch (error) {
      return {
        service: serviceName,
        healthy: false,
        error: error.message,
        responseTime: null
      };
    }
  }

  // Check all services health
  async checkAllServicesHealth() {
    const healthChecks = Object.keys(this.services).map(service => 
      this.checkServiceHealth(service)
    );

    const results = await Promise.allSettled(healthChecks);
    
    return results.map((result, index) => {
      const serviceName = Object.keys(this.services)[index];
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        return {
          service: serviceName,
          healthy: false,
          error: result.reason.message,
          responseTime: null
        };
      }
    });
  }

  // Get current chaos configuration from a service
  async getChaosConfig(serviceName) {
    try {
      const service = this.services[serviceName];
      if (!service) {
        throw new Error(`Service ${serviceName} not found`);
      }

      const response = await this.httpClient.get(`${service.url}${service.chaosEndpoint}`);
      return {
        service: serviceName,
        config: response.data
      };
    } catch (error) {
      console.error(`Error getting chaos config from ${serviceName}:`, error.message);
      throw error;
    }
  }

  // Update chaos configuration for a service
  async updateChaosConfig(serviceName, config) {
    try {
      const service = this.services[serviceName];
      if (!service) {
        throw new Error(`Service ${serviceName} not found`);
      }

      const response = await this.httpClient.post(`${service.url}${service.chaosEndpoint}`, config);
      
      // Track experiment
      const experimentId = `${serviceName}_${Date.now()}`;
      this.activeExperiments.set(experimentId, {
        id: experimentId,
        service: serviceName,
        config: config,
        startedAt: new Date().toISOString()
      });

      metrics.chaosExperimentsTotal.inc({ 
        service: serviceName, 
        type: 'service_chaos', 
        status: 'started' 
      });
      
      metrics.activeChaosExperiments.inc({ 
        service: serviceName, 
        type: 'service_chaos' 
      });

      console.log(`🌪️  Applied chaos config to ${serviceName}:`, config);
      
      return {
        experimentId,
        service: serviceName,
        config: response.data.config,
        message: response.data.message
      };
    } catch (error) {
      metrics.chaosExperimentsTotal.inc({ 
        service: serviceName, 
        type: 'service_chaos', 
        status: 'failed' 
      });
      
      console.error(`Error updating chaos config for ${serviceName}:`, error.message);
      throw error;
    }
  }

  // Reset chaos configuration for a service
  async resetChaosConfig(serviceName) {
    try {
      const service = this.services[serviceName];
      if (!service) {
        throw new Error(`Service ${serviceName} not found`);
      }

      const response = await this.httpClient.post(`${service.url}/chaos/reset`, {});
      
      // Remove experiments for this service
      const experimentsToRemove = [];
      this.activeExperiments.forEach((experiment, id) => {
        if (experiment.service === serviceName) {
          experimentsToRemove.push(id);
        }
      });
      
      experimentsToRemove.forEach(id => {
        this.activeExperiments.delete(id);
        metrics.activeChaosExperiments.dec({ 
          service: serviceName, 
          type: 'service_chaos' 
        });
      });

      metrics.chaosExperimentsTotal.inc({ 
        service: serviceName, 
        type: 'service_chaos', 
        status: 'stopped' 
      });

      console.log(`🔄 Reset chaos config for ${serviceName}`);
      
      return {
        service: serviceName,
        message: response.data.message,
        config: response.data.config
      };
    } catch (error) {
      console.error(`Error resetting chaos config for ${serviceName}:`, error.message);
      throw error;
    }
  }

  // Get service status (includes chaos config)
  async getServiceStatus(serviceName) {
    try {
      const service = this.services[serviceName];
      if (!service) {
        throw new Error(`Service ${serviceName} not found`);
      }

      const response = await this.httpClient.get(`${service.url}/status`);
      return {
        service: serviceName,
        status: response.data
      };
    } catch (error) {
      console.error(`Error getting status from ${serviceName}:`, error.message);
      throw error;
    }
  }

  // Get all services status
  async getAllServicesStatus() {
    const statusChecks = Object.keys(this.services).map(service => 
      this.getServiceStatus(service).catch(error => ({
        service,
        error: error.message
      }))
    );

    return await Promise.all(statusChecks);
  }

  // Apply latency chaos to a service
  async applyLatencyChaos(serviceName, latencyMs, jitterMs = 0, duration = null) {
    const config = {
      enabled: true,
      latencyMs: latencyMs,
      jitterMs: jitterMs
    };

    const result = await this.updateChaosConfig(serviceName, config);

    if (duration) {
      // Auto-reset after duration
      setTimeout(async () => {
        try {
          await this.resetChaosConfig(serviceName);
          console.log(`⏰ Auto-reset latency chaos for ${serviceName} after ${duration}ms`);
        } catch (error) {
          console.error(`Error auto-resetting ${serviceName}:`, error.message);
        }
      }, duration);
    }

    return result;
  }

  // Apply error rate chaos to a service
  async applyErrorChaos(serviceName, errorRate, specificErrors = {}, duration = null) {
    const config = {
      enabled: true,
      errorRate: errorRate,
      specificErrors: specificErrors
    };

    const result = await this.updateChaosConfig(serviceName, config);

    if (duration) {
      // Auto-reset after duration
      setTimeout(async () => {
        try {
          await this.resetChaosConfig(serviceName);
          console.log(`⏰ Auto-reset error chaos for ${serviceName} after ${duration}ms`);
        } catch (error) {
          console.error(`Error auto-resetting ${serviceName}:`, error.message);
        }
      }, duration);
    }

    return result;
  }

  // Get active experiments
  getActiveExperiments() {
    return Array.from(this.activeExperiments.values());
  }

  // Stop experiment
  async stopExperiment(experimentId) {
    const experiment = this.activeExperiments.get(experimentId);
    if (!experiment) {
      throw new Error('Experiment not found');
    }

    await this.resetChaosConfig(experiment.service);
    return {
      success: true,
      message: `Experiment ${experimentId} stopped`,
      experiment
    };
  }

  // Predefined chaos scenarios
  async applyScenario(scenarioName, services = []) {
    const targetServices = services.length > 0 ? services : Object.keys(this.services);
    
    switch (scenarioName) {
      case 'high-latency':
        return await this.applyHighLatencyScenario(targetServices);
      
      case 'partial-outage':
        return await this.applyPartialOutageScenario(targetServices);
      
      case 'intermittent-errors':
        return await this.applyIntermittentErrorsScenario(targetServices);
      
      case 'cascade-failure':
        return await this.applyCascadeFailureScenario(targetServices);
      
      default:
        throw new Error(`Unknown scenario: ${scenarioName}`);
    }
  }

  // High latency scenario
  async applyHighLatencyScenario(services) {
    const results = [];
    
    for (const service of services) {
      try {
        const latency = 1000 + Math.random() * 2000; // 1-3 seconds
        const jitter = Math.random() * 500; // 0-500ms jitter
        
        const result = await this.applyLatencyChaos(service, latency, jitter, 60000); // 1 minute
        results.push(result);
      } catch (error) {
        results.push({
          service,
          error: error.message,
          status: 'failed'
        });
      }
    }
    
    return {
      scenario: 'high-latency',
      results
    };
  }

  // Partial outage scenario
  async applyPartialOutageScenario(services) {
    const results = [];
    
    for (const service of services) {
      try {
        const errorRate = 0.3 + Math.random() * 0.4; // 30-70% error rate
        
        const result = await this.applyErrorChaos(service, errorRate, {}, 90000); // 1.5 minutes
        results.push(result);
      } catch (error) {
        results.push({
          service,
          error: error.message,
          status: 'failed'
        });
      }
    }
    
    return {
      scenario: 'partial-outage',
      results
    };
  }

  // Intermittent errors scenario
  async applyIntermittentErrorsScenario(services) {
    const results = [];
    
    for (const service of services) {
      try {
        const errorRate = 0.1 + Math.random() * 0.2; // 10-30% error rate
        const latency = 200 + Math.random() * 800; // 200-1000ms latency
        
        const config = {
          enabled: true,
          errorRate,
          latencyMs: latency,
          jitterMs: latency * 0.3
        };
        
        const result = await this.updateChaosConfig(service, config);
        results.push(result);
        
        // Auto-reset after 2 minutes
        setTimeout(async () => {
          try {
            await this.resetChaosConfig(service);
          } catch (error) {
            console.error(`Error auto-resetting ${service}:`, error.message);
          }
        }, 120000);
        
      } catch (error) {
        results.push({
          service,
          error: error.message,
          status: 'failed'
        });
      }
    }
    
    return {
      scenario: 'intermittent-errors',
      results
    };
  }

  // Cascade failure scenario (start with one service, then spread)
  async applyCascadeFailureScenario(services) {
    const results = [];
    
    // Start with payments service failure
    try {
      const primaryService = services.includes('payments-api') ? 'payments-api' : services[0];
      
      // Heavy failure on primary service
      let result = await this.applyErrorChaos(primaryService, 0.8, {
        card_declined: 0.3,
        network_error: 0.2,
        timeout: 0.3
      });
      results.push({ ...result, phase: 1, description: 'Primary service failure' });
      
      // Wait 30 seconds, then add latency to orders (cascading effect)
      setTimeout(async () => {
        if (services.includes('orders-api')) {
          try {
            const result = await this.applyLatencyChaos('orders-api', 3000, 1000);
            results.push({ ...result, phase: 2, description: 'Cascade to orders service' });
          } catch (error) {
            console.error('Cascade phase 2 failed:', error.message);
          }
        }
      }, 30000);
      
      // Wait 60 seconds, then add errors to inventory (full cascade)
      setTimeout(async () => {
        if (services.includes('inventory-api')) {
          try {
            const result = await this.applyErrorChaos('inventory-api', 0.4, {
              out_of_stock: 0.2,
              database_error: 0.15
            });
            results.push({ ...result, phase: 3, description: 'Full cascade failure' });
          } catch (error) {
            console.error('Cascade phase 3 failed:', error.message);
          }
        }
      }, 60000);
      
      // Auto-reset all after 3 minutes
      setTimeout(async () => {
        for (const service of services) {
          try {
            await this.resetChaosConfig(service);
          } catch (error) {
            console.error(`Error resetting ${service}:`, error.message);
          }
        }
        console.log('🔄 Cascade failure scenario completed and reset');
      }, 180000);
      
    } catch (error) {
      results.push({
        error: error.message,
        status: 'failed',
        phase: 1
      });
    }
    
    return {
      scenario: 'cascade-failure',
      results,
      message: 'Cascade failure initiated. Check results over the next 3 minutes.'
    };
  }
}

module.exports = ServiceController;
