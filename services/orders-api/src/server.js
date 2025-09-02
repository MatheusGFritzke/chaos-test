// Initialize telemetry before importing anything else
require('./telemetry');

const fastify = require('fastify')({ logger: true });
const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { trace } = require('@opentelemetry/api');
const metrics = require('./metrics');
const { resilientPaymentCall, resilientInventoryCall } = require('./resilience');

require('dotenv').config();

const tracer = trace.getTracer('orders-api');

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
    service: 'orders-api',
    timestamp: new Date().toISOString()
  };
});

// Metrics endpoint
fastify.get('/metrics', async (request, reply) => {
  reply.type('text/plain');
  return await metrics.register.metrics();
});

// Order schema validation
const orderSchema = Joi.object({
  customerId: Joi.string().required(),
  items: Joi.array().items(
    Joi.object({
      productId: Joi.string().required(),
      quantity: Joi.number().integer().positive().required(),
      price: Joi.number().positive().required()
    })
  ).min(1).required(),
  paymentMethod: Joi.string().valid('credit_card', 'debit_card', 'pix').required()
});

// Create order endpoint
fastify.post('/orders', async (request, reply) => {
  return tracer.startActiveSpan('create-order', async (span) => {
    try {
      // Validate input
      const { error, value } = orderSchema.validate(request.body);
      if (error) {
        span.setStatus({ code: 2, message: 'Validation error' });
        return reply.status(400).send({ 
          error: 'Invalid order data', 
          details: error.details 
        });
      }

      const order = {
        id: uuidv4(),
        ...value,
        status: 'processing',
        createdAt: new Date().toISOString(),
        total: value.items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
      };

      span.setAttributes({
        'order.id': order.id,
        'order.customer_id': order.customerId,
        'order.total': order.total,
        'order.items_count': order.items.length
      });

      // Step 1: Check inventory
      console.log(`🔍 Checking inventory for order ${order.id}`);
      const inventoryResult = await resilientInventoryCall({
        orderId: order.id,
        items: order.items
      });

      if (!inventoryResult.success) {
        metrics.ordersTotal.inc({ status: 'failed_inventory' });
        span.setStatus({ code: 2, message: 'Inventory check failed' });
        
        return reply.status(422).send({
          error: 'Insufficient inventory',
          orderId: order.id,
          details: inventoryResult.error,
          fallback: inventoryResult.fallback || false
        });
      }

      // Step 2: Process payment
      console.log(`💳 Processing payment for order ${order.id}`);
      const paymentResult = await resilientPaymentCall({
        orderId: order.id,
        amount: order.total,
        paymentMethod: order.paymentMethod,
        customerId: order.customerId
      });

      if (!paymentResult.success) {
        // Rollback inventory reservation
        console.log(`🔄 Rolling back inventory for order ${order.id}`);
        try {
          await resilientInventoryCall({
            orderId: order.id,
            action: 'rollback'
          });
        } catch (rollbackError) {
          console.error('Failed to rollback inventory:', rollbackError.message);
        }

        metrics.ordersTotal.inc({ status: 'failed_payment' });
        span.setStatus({ code: 2, message: 'Payment failed' });
        
        return reply.status(422).send({
          error: 'Payment failed',
          orderId: order.id,
          details: paymentResult.error,
          fallback: paymentResult.fallback || false
        });
      }

      // Success!
      order.status = 'confirmed';
      order.paymentId = paymentResult.paymentId;
      order.confirmedAt = new Date().toISOString();

      metrics.ordersTotal.inc({ status: 'success' });
      span.setStatus({ code: 1 });
      
      console.log(`✅ Order ${order.id} completed successfully`);
      
      return reply.status(201).send({
        message: 'Order created successfully',
        order
      });

    } catch (error) {
      console.error('Order creation error:', error);
      metrics.ordersTotal.inc({ status: 'error' });
      span.setStatus({ 
        code: 2, 
        message: error.message 
      });
      
      return reply.status(500).send({
        error: 'Internal server error',
        message: error.message
      });
    } finally {
      span.end();
    }
  });
});

// Get order endpoint
fastify.get('/orders/:orderId', async (request, reply) => {
  return tracer.startActiveSpan('get-order', async (span) => {
    span.setAttributes({
      'order.id': request.params.orderId
    });

    // Simulated order retrieval (in a real app, this would be from a database)
    return reply.status(501).send({
      error: 'Not implemented',
      message: 'Order retrieval not implemented in this demo'
    });
  });
});

// List orders endpoint
fastify.get('/orders', async (request, reply) => {
  return tracer.startActiveSpan('list-orders', async (span) => {
    // Simulated order list (in a real app, this would be from a database)
    return reply.status(501).send({
      error: 'Not implemented',
      message: 'Order listing not implemented in this demo'
    });
  });
});

// Status endpoint with circuit breaker info
fastify.get('/status', async (request, reply) => {
  const { resilientPaymentCall, resilientInventoryCall, paymentsCircuitBreaker, inventoryCircuitBreaker } = require('./resilience');
  
  return {
    service: 'orders-api',
    status: 'running',
    timestamp: new Date().toISOString(),
    circuitBreakers: {
      payments: {
        state: paymentsCircuitBreaker.opened ? 'OPEN' : paymentsCircuitBreaker.halfOpen ? 'HALF_OPEN' : 'CLOSED',
        failures: paymentsCircuitBreaker.stats.failures,
        successes: paymentsCircuitBreaker.stats.successes,
        requests: paymentsCircuitBreaker.stats.requests
      },
      inventory: {
        state: inventoryCircuitBreaker.opened ? 'OPEN' : inventoryCircuitBreaker.halfOpen ? 'HALF_OPEN' : 'CLOSED',
        failures: inventoryCircuitBreaker.stats.failures,
        successes: inventoryCircuitBreaker.stats.successes,
        requests: inventoryCircuitBreaker.stats.requests
      }
    }
  };
});

// Chaos configuration endpoint
fastify.get('/chaos/config', async (request, reply) => {
  return {
    service: 'orders-api',
    chaos: {
      latency: global.chaosLatency || 0,
      errorRate: global.chaosErrorRate || 0,
      active: !!(global.chaosLatency || global.chaosErrorRate)
    },
    timestamp: new Date().toISOString()
  };
});

// Update chaos configuration
fastify.post('/chaos/config', async (request, reply) => {
  const { latency = 0, errorRate = 0, latencyMs = 0, enabled = false } = request.body;
  
  // Support both direct values and object format from chaos controller
  global.chaosLatency = latency || latencyMs || 0;
  global.chaosErrorRate = errorRate || 0;
  
  console.log(`🌪️ Chaos config updated: latency=${global.chaosLatency}ms, errorRate=${global.chaosErrorRate}, enabled=${enabled}`);
  
  return {
    message: 'Chaos configuration updated',
    service: 'orders-api',
    chaos: {
      latency: global.chaosLatency,
      errorRate: global.chaosErrorRate,
      active: !!(global.chaosLatency || global.chaosErrorRate)
    },
    timestamp: new Date().toISOString()
  };
});

// Reset chaos configuration
fastify.post('/chaos/reset', async (request, reply) => {
  global.chaosLatency = 0;
  global.chaosErrorRate = 0;
  
  console.log('🌪️ Chaos configuration reset');
  
  return {
    message: 'Chaos configuration reset',
    service: 'orders-api',
    chaos: {
      latency: 0,
      errorRate: 0,
      active: false
    },
    timestamp: new Date().toISOString()
  };
});

// Alternative reset endpoint (DELETE method)
fastify.delete('/chaos/config', async (request, reply) => {
  global.chaosLatency = 0;
  global.chaosErrorRate = 0;
  
  console.log('🌪️ Chaos configuration reset (DELETE)');
  
  return {
    message: 'Chaos configuration reset',
    service: 'orders-api',
    chaos: {
      latency: 0,
      errorRate: 0,
      active: false
    },
    timestamp: new Date().toISOString()
  };
});

// Start server
const start = async () => {
  try {
    const port = process.env.PORT || 3000;
    const host = process.env.HOST || '0.0.0.0';
    
    await fastify.listen({ port, host });
    console.log(`🚀 Orders API running on http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('📡 Received SIGINT, shutting down gracefully...');
  await fastify.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('📡 Received SIGTERM, shutting down gracefully...');
  await fastify.close();
  process.exit(0);
});

start();
