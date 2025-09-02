const metrics = require('./metrics');

// Chaos configuration
let chaosConfig = {
  enabled: false,
  latencyMs: 0,
  jitterMs: 0,
  errorRate: 0, // 0 to 1
  specificErrors: {
    out_of_stock: 0,
    database_error: 0,
    network_timeout: 0,
    inventory_locked: 0
  }
};

// Get current chaos configuration
function getChaosConfig() {
  return { ...chaosConfig };
}

// Update chaos configuration
function updateChaosConfig(newConfig) {
  chaosConfig = { ...chaosConfig, ...newConfig };
  
  // Update metrics
  metrics.chaosLatency.set(chaosConfig.latencyMs / 1000);
  metrics.chaosErrorRate.set(chaosConfig.errorRate);
  
  console.log('🌪️  Chaos config updated:', chaosConfig);
}

// Reset chaos to default state
function resetChaos() {
  updateChaosConfig({
    enabled: false,
    latencyMs: 0,
    jitterMs: 0,
    errorRate: 0,
    specificErrors: {
      out_of_stock: 0,
      database_error: 0,
      network_timeout: 0,
      inventory_locked: 0
    }
  });
}

// Add artificial latency
async function addLatency() {
  if (!chaosConfig.enabled || chaosConfig.latencyMs === 0) return;
  
  const jitter = chaosConfig.jitterMs > 0 
    ? Math.random() * chaosConfig.jitterMs 
    : 0;
    
  const totalLatency = chaosConfig.latencyMs + jitter;
  
  if (totalLatency > 0) {
    console.log(`⏱️  Adding ${totalLatency.toFixed(0)}ms latency`);
    await new Promise(resolve => setTimeout(resolve, totalLatency));
  }
}

// Check if should inject error
function shouldInjectError() {
  if (!chaosConfig.enabled || chaosConfig.errorRate === 0) return false;
  
  return Math.random() < chaosConfig.errorRate;
}

// Get specific error to inject
function getSpecificError() {
  const errors = Object.entries(chaosConfig.specificErrors)
    .filter(([_, rate]) => rate > 0 && Math.random() < rate);
    
  if (errors.length === 0) return null;
  
  // Return random error from available ones
  const [errorType] = errors[Math.floor(Math.random() * errors.length)];
  return errorType;
}

// Generate chaos error
function generateChaosError() {
  const specificError = getSpecificError();
  
  if (specificError) {
    switch (specificError) {
      case 'out_of_stock':
        return {
          success: false,
          error: 'Product out of stock',
          errorCode: 'OUT_OF_STOCK',
          chaosInjected: true
        };
      case 'database_error':
        return {
          success: false,
          error: 'Database connection failed',
          errorCode: 'DATABASE_ERROR',
          chaosInjected: true
        };
      case 'network_timeout':
        return {
          success: false,
          error: 'Network timeout while checking inventory',
          errorCode: 'NETWORK_TIMEOUT',
          chaosInjected: true
        };
      case 'inventory_locked':
        return {
          success: false,
          error: 'Inventory system temporarily locked',
          errorCode: 'INVENTORY_LOCKED',
          chaosInjected: true
        };
    }
  }
  
  // Generic error
  return {
    success: false,
    error: 'Inventory service temporarily unavailable',
    errorCode: 'SERVICE_UNAVAILABLE',
    chaosInjected: true
  };
}

// Chaos middleware for Fastify
function chaosMiddleware() {
  return async (request, reply) => {
    // Skip chaos for health/metrics endpoints
    if (request.url.includes('/health') || 
        request.url.includes('/metrics') || 
        request.url.includes('/chaos')) {
      return;
    }
    
    // Add latency
    await addLatency();
    
    // Inject error
    if (shouldInjectError()) {
      const error = generateChaosError();
      console.log('💥 Chaos error injected:', error.errorCode);
      
      return reply.status(500).send(error);
    }
  };
}

module.exports = {
  chaosMiddleware,
  getChaosConfig,
  updateChaosConfig,
  resetChaos,
  shouldInjectError,
  generateChaosError
};
