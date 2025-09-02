const metrics = require('./metrics');

// Chaos configuration
let chaosConfig = {
  enabled: false,
  latencyMs: 0,
  jitterMs: 0,
  errorRate: 0, // 0 to 1
  specificErrors: {
    insufficient_funds: 0,
    card_declined: 0,
    network_error: 0,
    timeout: 0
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
      insufficient_funds: 0,
      card_declined: 0,
      network_error: 0,
      timeout: 0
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
      case 'insufficient_funds':
        return {
          success: false,
          error: 'Insufficient funds',
          errorCode: 'INSUFFICIENT_FUNDS',
          chaosInjected: true
        };
      case 'card_declined':
        return {
          success: false,
          error: 'Card declined by issuer',
          errorCode: 'CARD_DECLINED',
          chaosInjected: true
        };
      case 'network_error':
        return {
          success: false,
          error: 'Network timeout during payment processing',
          errorCode: 'NETWORK_ERROR',
          chaosInjected: true
        };
      case 'timeout':
        return {
          success: false,
          error: 'Payment processing timeout',
          errorCode: 'TIMEOUT',
          chaosInjected: true
        };
    }
  }
  
  // Generic error
  return {
    success: false,
    error: 'Payment service temporarily unavailable',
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
