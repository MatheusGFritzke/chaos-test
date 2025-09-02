import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Counter, Gauge } from 'k6/metrics';

// Custom metrics for chaos testing
const errorRate = new Rate('errors');
const chaosErrorRate = new Rate('chaos_errors');
const resilientRequests = new Rate('resilient_requests');
const degradedRequests = new Rate('degraded_requests');
const failedRequests = new Rate('failed_requests');

// Circuit breaker states
const circuitBreakerOpen = new Gauge('circuit_breaker_open_count');
const fallbackUsage = new Counter('fallback_usage');

// Chaos test configuration
export const options = {
  stages: [
    { duration: '2m', target: 15 },   // Warm up
    { duration: '3m', target: 25 },   // Baseline load
    { duration: '5m', target: 25 },   // Chaos injection period
    { duration: '3m', target: 25 },   // Recovery period
    { duration: '2m', target: 0 },    // Cool down
  ],
  thresholds: {
    http_req_duration: ['p(95)<20000'], // More lenient during chaos
    resilient_requests: ['rate>0.3'],   // At least 30% should be resilient
    degraded_requests: ['rate<0.5'],    // Max 50% should be degraded
    failed_requests: ['rate<0.3'],      // Max 30% should fail completely
    chaos_errors: ['rate<0.8'],         // Max 80% chaos error rate expected
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://orders-api:3000';
const CHAOS_CONTROLLER_URL = __ENV.CHAOS_CONTROLLER_URL || 'http://chaos-controller:8080';

const CHAOS_SCENARIOS = [
  'high-latency',
  'partial-outage',
  'intermittent-errors',
  // 'cascade-failure' // Too disruptive for continuous testing
];

const PRODUCTS = [
  { productId: 'laptop-1', quantity: 1, price: 1299.99 },
  { productId: 'mouse-1', quantity: 2, price: 79.99 },
  { productId: 'keyboard-1', quantity: 1, price: 149.99 },
  { productId: 'monitor-1', quantity: 1, price: 499.99 },
  { productId: 'headset-1', quantity: 1, price: 199.99 },
];

function randomCustomerId() {
  return `chaos_customer_${Math.random().toString(36).substr(2, 9)}`;
}

function generateTestOrder() {
  const numItems = Math.floor(Math.random() * 3) + 1;
  const selectedProducts = [];
  
  for (let i = 0; i < numItems; i++) {
    const product = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
    selectedProducts.push({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: Math.floor(Math.random() * 2) + 1
    });
  }
  
  return {
    customerId: randomCustomerId(),
    items: selectedProducts,
    paymentMethod: ['credit_card', 'debit_card', 'pix'][Math.floor(Math.random() * 3)]
  };
}

function applyChaosScenario() {
  const scenario = CHAOS_SCENARIOS[Math.floor(Math.random() * CHAOS_SCENARIOS.length)];
  
  try {
    const response = http.post(
      `${CHAOS_CONTROLLER_URL}/scenarios/${scenario}`,
      JSON.stringify({}),
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
      }
    );
    
    if (response.status === 200) {
      console.log(`🌪️  Applied chaos scenario: ${scenario}`);
      return true;
    } else {
      console.log(`❌ Failed to apply chaos scenario: ${scenario} (${response.status})`);
      return false;
    }
  } catch (error) {
    console.log(`❌ Error applying chaos: ${error.message}`);
    return false;
  }
}

function resetChaos() {
  try {
    const response = http.post(
      `${CHAOS_CONTROLLER_URL}/emergency-stop`,
      JSON.stringify({}),
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: '10s'
      }
    );
    
    if (response.status === 200) {
      console.log('🔄 Chaos reset successfully');
      return true;
    }
  } catch (error) {
    console.log(`❌ Error resetting chaos: ${error.message}`);
  }
  return false;
}

export default function () {
  const testStart = Date.now();
  
  group('Chaos Resilience Test', function () {
    
    // Create order under chaos conditions
    const order = generateTestOrder();
    
    const response = http.post(
      `${BASE_URL}/orders`,
      JSON.stringify(order),
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: '30s' // Extended timeout for chaos conditions
      }
    );
    
    const duration = Date.now() - testStart;
    
    // Analyze response for chaos patterns
    const responseBody = response.body || '';
    const containsFallback = responseBody.includes('fallback');
    const containsChaosIndicator = responseBody.includes('chaosInjected') || 
                                   responseBody.includes('unavailable') ||
                                   responseBody.includes('timeout');
    const isCircuitBreakerOpen = responseBody.includes('Circuit breaker') ||
                                 responseBody.includes('OPEN');
    
    // Classify request outcome
    if (response.status === 201) {
      // Complete success
      resilientRequests.add(1);
      console.log(`✅ Resilient success: ${order.customerId} (${duration}ms)`);
      
    } else if (response.status === 422 || response.status === 409) {
      // Business logic failure (still handled gracefully)
      if (containsFallback || containsChaosIndicator) {
        degradedRequests.add(1);
        chaosErrorRate.add(1);
        console.log(`🟡 Degraded response: ${order.customerId} - business failure with chaos (${response.status})`);
      } else {
        resilientRequests.add(1);
        console.log(`✅ Resilient business failure: ${order.customerId} (${response.status})`);
      }
      
    } else if (response.status >= 500 && response.status < 600) {
      // System error
      if (containsFallback) {
        degradedRequests.add(1);
        console.log(`🟡 Degraded response: ${order.customerId} - fallback used (${response.status})`);
      } else {
        failedRequests.add(1);
        errorRate.add(1);
        console.log(`❌ Failed request: ${order.customerId} (${response.status})`);
      }
      
      if (containsChaosIndicator) {
        chaosErrorRate.add(1);
      }
      
    } else if (response.status === 0) {
      // Connection/timeout error
      failedRequests.add(1);
      errorRate.add(1);
      console.log(`❌ Connection failure: ${order.customerId} (timeout/connection error)`);
    }
    
    // Track circuit breaker state
    if (isCircuitBreakerOpen) {
      circuitBreakerOpen.add(1);
    }
    
    if (containsFallback) {
      fallbackUsage.add(1);
    }
    
    // Basic response validation
    check(response, {
      'response received': (r) => r.status > 0,
      'response time acceptable for chaos': (r) => r.timings.duration < 30000,
      'graceful degradation': (r) => {
        // Even errors should be graceful (proper JSON, error messages)
        if (r.status >= 400) {
          try {
            const body = JSON.parse(r.body);
            return body.error && typeof body.error === 'string';
          } catch (e) {
            return false;
          }
        }
        return true;
      }
    });
  });
  
  // Shorter sleep for chaos testing to increase pressure
  sleep(Math.random() * 2 + 0.5); // 0.5-2.5 seconds
}

let chaosApplied = false;

export function setup() {
  console.log('🌪️  Starting Chaos Engineering Test');
  console.log('This test validates system resilience under failure conditions');
  
  // Check if chaos controller is available
  const chaosHealthCheck = http.get(`${CHAOS_CONTROLLER_URL}/health`, { timeout: '5s' });
  if (chaosHealthCheck.status !== 200) {
    console.log('❌ Chaos Controller not available - aborting test');
    throw new Error('Chaos Controller required for chaos test');
  }
  
  console.log('✅ Chaos Controller available');
  
  // Reset any existing chaos
  resetChaos();
  sleep(2);
  
  // Apply initial chaos immediately
  applyChaosScenario();
  chaosApplied = true;
  
  console.log('🌪️  Chaos scenario applied - system under stress');
  
  return { chaosControllerAvailable: true };
}

export function teardown(data) {
  console.log('🔄 Cleaning up chaos experiments...');
  
  // Reset all chaos
  resetChaos();
  
  console.log('✅ Chaos Engineering Test completed');
  console.log('📊 Check these key metrics:');
  console.log('- resilient_requests: Requests that succeeded despite chaos');
  console.log('- degraded_requests: Requests that used fallbacks/degraded gracefully');
  console.log('- failed_requests: Requests that failed completely');
  console.log('- chaos_errors: Errors directly caused by chaos injection');
  console.log('- fallback_usage: How often circuit breakers/fallbacks were used');
  console.log('');
  console.log('🎯 Success criteria:');
  console.log('- >30% resilient requests (system stays functional)');
  console.log('- <50% degraded requests (graceful degradation)');
  console.log('- <30% failed requests (availability maintained)');
}
