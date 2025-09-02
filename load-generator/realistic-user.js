import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Counter } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const userJourneySuccess = new Rate('user_journey_success');
const inventoryChecks = new Counter('inventory_checks');
const orderAttempts = new Counter('order_attempts');
const orderCompletions = new Counter('order_completions');

// Realistic user behavior test
export const options = {
  stages: [
    { duration: '5m', target: 20 },   // Gradual ramp up
    { duration: '15m', target: 30 },  // Peak hour simulation
    { duration: '10m', target: 50 },  // Black Friday simulation
    { duration: '15m', target: 30 },  // Back to normal
    { duration: '5m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<8000'],     // 95% under 8s
    http_req_failed: ['rate<0.15'],        // 15% error tolerance
    user_journey_success: ['rate>0.7'],    // 70% of user journeys should complete
    errors: ['rate<0.15'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://orders-api:3000';
const INVENTORY_URL = __ENV.INVENTORY_URL || 'http://inventory-api:3000';
const PAYMENTS_URL = __ENV.PAYMENTS_URL || 'http://payments-api:3000';

const USER_TYPES = ['browser', 'mobile', 'power_user', 'price_checker'];
const PRODUCTS = [
  { productId: 'laptop-1', quantity: 1, price: 1299.99, category: 'electronics' },
  { productId: 'mouse-1', quantity: 1, price: 79.99, category: 'accessories' },
  { productId: 'keyboard-1', quantity: 1, price: 149.99, category: 'accessories' },
  { productId: 'monitor-1', quantity: 1, price: 499.99, category: 'electronics' },
  { productId: 'headset-1', quantity: 1, price: 199.99, category: 'accessories' },
  { productId: 'chair-1', quantity: 1, price: 299.99, category: 'furniture' },
  { productId: 'desk-1', quantity: 1, price: 599.99, category: 'furniture' },
  { productId: 'webcam-1', quantity: 1, price: 99.99, category: 'accessories' },
];

function getRandomUserType() {
  return USER_TYPES[Math.floor(Math.random() * USER_TYPES.length)];
}

function getRandomProducts(count = null) {
  const numProducts = count || (Math.floor(Math.random() * 3) + 1);
  const selected = [];
  const shuffled = PRODUCTS.slice().sort(() => 0.5 - Math.random());
  
  for (let i = 0; i < Math.min(numProducts, shuffled.length); i++) {
    selected.push({
      id: shuffled[i].id,
      name: shuffled[i].name,
      price: shuffled[i].price,
      quantity: Math.floor(Math.random() * 3) + 1
    });
  }
  
  return selected;
}

function simulateBrowsingBehavior(userType) {
  switch (userType) {
    case 'browser':
      return { thinkTime: [2, 8], errorTolerance: 0.1, abandonmentRate: 0.3 };
    case 'mobile':
      return { thinkTime: [1, 4], errorTolerance: 0.2, abandonmentRate: 0.4 };
    case 'power_user':
      return { thinkTime: [0.5, 2], errorTolerance: 0.05, abandonmentRate: 0.1 };
    case 'price_checker':
      return { thinkTime: [1, 3], errorTolerance: 0.15, abandonmentRate: 0.8 };
    default:
      return { thinkTime: [2, 6], errorTolerance: 0.1, abandonmentRate: 0.25 };
  }
}

export default function () {
  const userType = getRandomUserType();
  const behavior = simulateBrowsingBehavior(userType);
  const customerId = `${userType}_${Math.random().toString(36).substr(2, 9)}`;
  
  let journeySuccess = false;
  
  group('User Journey', function () {
    
    // Step 1: Health check / Landing page
    group('Landing Page', function () {
      let response = http.get(`${BASE_URL}/health`);
      check(response, {
        'landing page loads': (r) => r.status === 200,
        'landing page fast': (r) => r.timings.duration < 2000,
      });
      
      if (response.status !== 200) {
        errorRate.add(1);
        return; // Abandon journey
      }
    });
    
    // Think time after landing
    sleep(Math.random() * (behavior.thinkTime[1] - behavior.thinkTime[0]) + behavior.thinkTime[0]);
    
    // Step 2: Browse products (check inventory)
    group('Product Browsing', function () {
      // Check multiple products (realistic browsing)
      const productsToCheck = Math.floor(Math.random() * 5) + 3; // 3-7 products
      
      for (let i = 0; i < productsToCheck; i++) {
        const product = PRODUCTS[Math.floor(Math.random() * PRODUCTS.length)];
        
        let response = http.get(`${INVENTORY_URL}/inventory/products/${product.productId}`);
        inventoryChecks.add(1);
        
        check(response, {
          'product info loads': (r) => r.status === 200 || r.status === 404,
          'product info fast': (r) => r.timings.duration < 3000,
        });
        
        // Short pause between product views
        sleep(Math.random() * 2 + 0.5);
      }
    });
    
    // Decision point: abandon or continue?
    if (Math.random() < behavior.abandonmentRate) {
      console.log(`${customerId}: Abandoned after browsing (${userType})`);
      return;
    }
    
    // Step 3: Check inventory for potential order
    group('Inventory Check', function () {
      const intendedProducts = getRandomProducts();
      
      const inventoryCheckPayload = {
        items: intendedProducts.map(p => ({
          productId: p.productId,
          quantity: p.quantity
        }))
      };
      
      let response = http.post(
        `${INVENTORY_URL}/inventory/check`,
        JSON.stringify(inventoryCheckPayload),
        { headers: { 'Content-Type': 'application/json' } }
      );
      
      const inventoryAvailable = check(response, {
        'inventory check successful': (r) => r.status === 200 || r.status === 409,
        'inventory check fast': (r) => r.timings.duration < 5000,
      });
      
      if (!inventoryAvailable || response.status === 409) {
        // Out of stock - some users abandon, others try different products
        if (Math.random() < 0.7) {
          console.log(`${customerId}: Abandoned due to stock issues (${userType})`);
          return;
        }
      }
    });
    
    // Think time before ordering
    sleep(Math.random() * (behavior.thinkTime[1] - behavior.thinkTime[0]) + behavior.thinkTime[0]);
    
    // Step 4: Create order
    group('Order Creation', function () {
      const orderProducts = getRandomProducts();
      const paymentMethods = ['credit_card', 'debit_card', 'pix'];
      
      const order = {
        customerId: customerId,
        items: orderProducts,
        paymentMethod: paymentMethods[Math.floor(Math.random() * paymentMethods.length)]
      };
      
      orderAttempts.add(1);
      
      let response = http.post(
        `${BASE_URL}/orders`,
        JSON.stringify(order),
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: '30s'
        }
      );
      
      const orderSuccess = check(response, {
        'order creation attempted': (r) => r.status >= 200,
        'order response time acceptable': (r) => r.timings.duration < 15000,
        'order completed or business failure': (r) => r.status === 201 || r.status === 422 || r.status === 409,
      });
      
      if (response.status === 201) {
        orderCompletions.add(1);
        journeySuccess = true;
        console.log(`${customerId}: Order completed successfully (${userType})`);
      } else if (response.status === 422 || response.status === 409) {
        // Business failure (payment failed, out of stock, etc.)
        console.log(`${customerId}: Order failed due to business rules (${userType}): ${response.status}`);
      } else if (response.status >= 500) {
        errorRate.add(1);
        console.log(`${customerId}: Order failed due to system error (${userType}): ${response.status}`);
        
        // Power users might retry, others abandon
        if (userType === 'power_user' && Math.random() < 0.5) {
          console.log(`${customerId}: Retrying order (power user)`);
          sleep(2);
          // Retry logic could go here
        }
      }
      
      if (!orderSuccess) {
        errorRate.add(1);
      }
    });
    
    // Final think time (user reviews confirmation, etc.)
    if (journeySuccess) {
      sleep(Math.random() * 3 + 1); // 1-4 seconds reviewing confirmation
    }
  });
  
  // Record overall journey success
  userJourneySuccess.add(journeySuccess ? 1 : 0);
}

export function setup() {
  console.log('Starting realistic user simulation...');
  console.log('This test simulates various user types and behaviors');
  console.log('User types: browser, mobile, power_user, price_checker');
  
  // Warm up services
  const services = [
    { name: 'Orders API', url: `${BASE_URL}/health` },
    { name: 'Inventory API', url: `${INVENTORY_URL}/health` },
    { name: 'Payments API', url: `${PAYMENTS_URL}/health` },
  ];
  
  console.log('Warming up services...');
  services.forEach(service => {
    const response = http.get(service.url, { timeout: '5s' });
    if (response.status === 200) {
      console.log(`✅ ${service.name} is ready`);
    } else {
      console.log(`❌ ${service.name} is not responding properly`);
    }
  });
  
  return {};
}

export function teardown(data) {
  console.log('Realistic user simulation completed');
  console.log('Check the following metrics:');
  console.log('- user_journey_success: Overall completion rate');
  console.log('- inventory_checks: Product browsing activity');
  console.log('- order_attempts vs order_completions: Conversion rate');
  console.log('- errors: System reliability under realistic load');
}
