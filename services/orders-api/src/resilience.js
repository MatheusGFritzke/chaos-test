const CircuitBreaker = require('opossum');
const axios = require('axios');
const { trace } = require('@opentelemetry/api');
const metrics = require('./metrics');

const tracer = trace.getTracer('orders-api');

// Circuit breaker options (more tolerant for Docker networking)
const circuitBreakerOptions = {
  timeout: 8000, // If our function takes longer than 8 seconds, trigger a failure
  errorThresholdPercentage: 60, // When 60% of requests fail, trip the circuit
  resetTimeout: 30000, // After 30 seconds, try again
  rollingCountTimeout: 10000, // Rolling window of 10 seconds
  rollingCountBuckets: 10, // Divide rolling window into 10 buckets
  volumeThreshold: 3, // Minimum number of requests before circuit can trip
};

// Create HTTP client with timeout (more tolerant for Docker)
const httpClient = axios.create({
  timeout: 10000, // 10 seconds for Docker networking
});

// Circuit breakers for each service
const paymentsCircuitBreaker = new CircuitBreaker(callPaymentsService, circuitBreakerOptions);
const inventoryCircuitBreaker = new CircuitBreaker(callInventoryService, circuitBreakerOptions);

// Circuit breaker event handlers
function setupCircuitBreakerEvents(breaker, serviceName) {
  breaker.on('open', () => {
    console.log(`🔴 Circuit breaker OPEN for ${serviceName}`);
    metrics.circuitBreakerStatus.set({ service: serviceName }, 1);
  });

  breaker.on('halfOpen', () => {
    console.log(`🟡 Circuit breaker HALF-OPEN for ${serviceName}`);
    metrics.circuitBreakerStatus.set({ service: serviceName }, 2);
  });

  breaker.on('close', () => {
    console.log(`🟢 Circuit breaker CLOSED for ${serviceName}`);
    metrics.circuitBreakerStatus.set({ service: serviceName }, 0);
  });

  breaker.on('fallback', (result) => {
    console.log(`🔄 Fallback triggered for ${serviceName}:`, result);
  });
}

setupCircuitBreakerEvents(paymentsCircuitBreaker, 'payments');
setupCircuitBreakerEvents(inventoryCircuitBreaker, 'inventory');

// Fallbacks
paymentsCircuitBreaker.fallback(() => ({ 
  success: false, 
  error: 'Payment service unavailable',
  fallback: true 
}));

inventoryCircuitBreaker.fallback(() => ({ 
  success: false, 
  error: 'Inventory service unavailable',
  fallback: true 
}));

// Service call functions with tracing and metrics
async function callPaymentsService(paymentData) {
  const startTime = Date.now();
  return tracer.startActiveSpan('payment-service-call', async (span) => {
    try {
      const response = await httpClient.post(
        `${process.env.PAYMENTS_API_URL}/payments`,
        paymentData
      );
      
      const duration = (Date.now() - startTime) / 1000;
      metrics.externalCallsTotal.inc({ service: 'payments', status: 'success' });
      metrics.externalCallDuration.observe({ service: 'payments', status: 'success' }, duration);
      
      span.setStatus({ code: 1 }); // SUCCESS
      span.setAttribute('http.status_code', response.status);
      
      return response.data;
    } catch (error) {
      const duration = (Date.now() - startTime) / 1000;
      metrics.externalCallsTotal.inc({ service: 'payments', status: 'error' });
      metrics.externalCallDuration.observe({ service: 'payments', status: 'error' }, duration);
      
      span.setStatus({ 
        code: 2, // ERROR
        message: error.message 
      });
      
      throw error;
    } finally {
      span.end();
    }
  });
}

async function callInventoryService(inventoryData) {
  const startTime = Date.now();
  return tracer.startActiveSpan('inventory-service-call', async (span) => {
    try {
      console.log(`🔍 Attempting to call inventory service at: ${process.env.INVENTORY_API_URL}/inventory/reserve`);
      console.log(`📦 Inventory data:`, JSON.stringify(inventoryData, null, 2));
      
      // Prepare inventory data (remove price field as Inventory API doesn't accept it)
      const inventoryRequest = {
        orderId: inventoryData.orderId,
        items: inventoryData.items.map(item => ({
          productId: item.productId,
          quantity: item.quantity
          // Remove price field
        }))
      };
      
      console.log(`📦 Cleaned inventory data:`, JSON.stringify(inventoryRequest, null, 2));
      
      const response = await httpClient.post(
        `${process.env.INVENTORY_API_URL}/inventory/reserve`,
        inventoryRequest
      );
      
      const duration = (Date.now() - startTime) / 1000;
      metrics.externalCallsTotal.inc({ service: 'inventory', status: 'success' });
      metrics.externalCallDuration.observe({ service: 'inventory', status: 'success' }, duration);
      
      span.setStatus({ code: 1 }); // SUCCESS
      span.setAttribute('http.status_code', response.status);
      
      console.log(`✅ Inventory service call successful:`, response.data);
      return response.data;
    } catch (error) {
      const duration = (Date.now() - startTime) / 1000;
      metrics.externalCallsTotal.inc({ service: 'inventory', status: 'error' });
      metrics.externalCallDuration.observe({ service: 'inventory', status: 'error' }, duration);
      
      span.setStatus({ 
        code: 2, // ERROR
        message: error.message 
      });
      
      console.log(`❌ Inventory service call failed:`, error.message);
      console.log(`🔍 Error details:`, error.response?.data || error.code || 'No additional details');
      
      throw error;
    } finally {
      span.end();
    }
  });
}

// Simple retry implementation with exponential backoff
async function withRetry(fn, options = {}) {
  const { retries = 3, factor = 2, minTimeout = 1000, maxTimeout = 5000 } = options;
  
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt === retries) {
        throw error;
      }
      
      // Calculate delay with exponential backoff
      const delay = Math.min(minTimeout * Math.pow(factor, attempt), maxTimeout);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

// Simple timeout wrapper
async function withTimeout(fn, timeoutMs = 10000) {
  return new Promise(async (resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error(`Operation timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    
    try {
      const result = await fn();
      clearTimeout(timeoutId);
      resolve(result);
    } catch (error) {
      clearTimeout(timeoutId);
      reject(error);
    }
  });
}

// Main resilient service calls
async function resilientPaymentCall(paymentData) {
  return withTimeout(
    () => withRetry(() => paymentsCircuitBreaker.fire(paymentData)),
    8000
  );
}

async function resilientInventoryCall(inventoryData) {
  return withTimeout(
    () => withRetry(() => inventoryCircuitBreaker.fire(inventoryData)),
    8000
  );
}

module.exports = {
  resilientPaymentCall,
  resilientInventoryCall,
  paymentsCircuitBreaker,
  inventoryCircuitBreaker,
};
