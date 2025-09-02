import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const chaosRate = new Rate('chaos_errors');

// Stress test configuration
export const options = {
  stages: [
    { duration: '2m', target: 50 },   // Ramp up to 50 VUs over 2 minutes
    { duration: '5m', target: 100 },  // Ramp up to 100 VUs over 5 minutes
    { duration: '10m', target: 100 }, // Stay at 100 VUs for 10 minutes
    { duration: '5m', target: 200 },  // Spike to 200 VUs over 5 minutes
    { duration: '10m', target: 200 }, // Stay at 200 VUs for 10 minutes
    { duration: '5m', target: 0 },    // Ramp down to 0 VUs over 5 minutes
  ],
  thresholds: {
    http_req_duration: ['p(95)<10000'], // 95% of requests should be below 10s (more lenient for stress)
    http_req_failed: ['rate<0.3'],      // Error rate should be below 30% (higher tolerance)
    errors: ['rate<0.3'],               // Custom error rate should be below 30%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://orders-api:3000';

const PRODUCTS = [
  { productId: 'laptop-1', quantity: 1, price: 1299.99 },
  { productId: 'mouse-1', quantity: 2, price: 79.99 },
  { productId: 'keyboard-1', quantity: 1, price: 149.99 },
  { productId: 'monitor-1', quantity: 1, price: 499.99 },
  { productId: 'headset-1', quantity: 1, price: 199.99 },
  { productId: 'chair-1', quantity: 1, price: 299.99 },
  { productId: 'desk-1', quantity: 1, price: 599.99 },
  { productId: 'webcam-1', quantity: 1, price: 99.99 },
];

const PAYMENT_METHODS = ['credit_card', 'debit_card', 'pix'];

function randomCustomerId() {
  return `stress_customer_${Math.random().toString(36).substr(2, 9)}`;
}

function generateLargeOrder() {
  // For stress testing, create larger orders
  const numItems = Math.floor(Math.random() * 5) + 3; // 3-7 items
  const selectedProducts = [];
  
  for (let i = 0; i < numItems; i++) {
    const product = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
    selectedProducts.push({
      id: product.id,
      name: product.name,
      price: product.price,
      quantity: Math.floor(Math.random() * 5) + 1 // 1-5 quantity
    });
  }
  
  return {
    customerId: randomCustomerId(),
    items: selectedProducts,
    paymentMethod: PAYMENT_METHODS[Math.floor(Math.random() * PAYMENT_METHODS.length)]
  };
}

export default function () {
  // Quick health check (reduced timeout for stress test)
  let response = http.get(`${BASE_URL}/health`, { timeout: '2s' });
  
  if (response.status !== 200) {
    errorRate.add(1);
    sleep(0.5); // Shorter sleep for stress test
    return;
  }

  // Generate and create order with higher concurrency
  const order = generateLargeOrder();
  
  response = http.post(`${BASE_URL}/orders`, JSON.stringify(order), {
    headers: {
      'Content-Type': 'application/json',
    },
    timeout: '30s', // Longer timeout for complex orders
  });

  const orderSuccess = check(response, {
    'order status is success or business failure': (r) => 
      r.status === 201 || r.status === 422 || r.status === 409,
    'order response time < 30s': (r) => r.timings.duration < 30000,
    'response is not 5xx': (r) => r.status < 500,
  });

  // Track chaos-related failures separately
  const chaosFailure = check(response, {
    'response contains chaos indicators': (r) => {
      const body = r.body || '';
      return body.includes('fallback') || 
             body.includes('chaosInjected') || 
             body.includes('Circuit breaker') ||
             body.includes('timeout') ||
             body.includes('unavailable');
    }
  });

  if (chaosFailure && response.status >= 400) {
    chaosRate.add(1);
  }

  if (!orderSuccess) {
    errorRate.add(1);
  }

  // Minimal sleep for stress test - higher concurrency
  sleep(Math.random() * 0.5 + 0.1); // 0.1-0.6 seconds
}

// Setup function to initialize chaos scenarios
export function setup() {
  console.log('Starting stress test...');
  console.log('This test will generate high load to reveal system bottlenecks');
  
  // Check if chaos controller is available
  const chaosResponse = http.get('http://localhost:8080/health', { timeout: '5s' });
  if (chaosResponse.status === 200) {
    console.log('Chaos Controller available - experiments may be triggered');
  } else {
    console.log('Chaos Controller not available - running without chaos');
  }
  
  return {};
}

// Teardown function
export function teardown(data) {
  console.log('Stress test completed');
  console.log('Check Grafana dashboards for performance impact analysis');
}
