// Initialize telemetry before importing anything else
require('./telemetry');

const fastify = require('fastify')({ logger: true });
const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { trace } = require('@opentelemetry/api');
const metrics = require('./metrics');
const chaos = require('./chaos');

require('dotenv').config();

const tracer = trace.getTracer('payments-api');

// Register plugins
fastify.register(require('@fastify/cors'), {
  origin: true
});

fastify.register(require('@fastify/helmet'));

// Chaos middleware
fastify.addHook('preHandler', chaos.chaosMiddleware());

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
    service: 'payments-api',
    timestamp: new Date().toISOString()
  };
});



// Metrics endpoint
fastify.get('/metrics', async (request, reply) => {
  reply.type('text/plain');
  return await metrics.register.metrics();
});

// Payment schema validation
const paymentSchema = Joi.object({
  orderId: Joi.string().required(),
  amount: Joi.number().positive().required(),
  paymentMethod: Joi.string().valid('credit_card', 'debit_card', 'pix').required(),
  customerId: Joi.string().required(),
  cardDetails: Joi.object({
    number: Joi.string().optional(),
    holder: Joi.string().optional(),
    cvv: Joi.string().optional(),
    expiry: Joi.string().optional()
  }).optional()
});

// Simulate payment processing
async function processPayment(paymentData, span) {
  // Simulate processing time
  const processingTime = Math.random() * 1000 + 500; // 500ms to 1.5s
  await new Promise(resolve => setTimeout(resolve, processingTime));
  
  span.setAttributes({
    'payment.processing_time_ms': processingTime,
    'payment.method': paymentData.paymentMethod
  });
  
  // Simulate different payment outcomes based on amount (for testing)
  const { amount, paymentMethod } = paymentData;
  
  // Simulate business logic failures (not chaos)
  if (amount > 10000) {
    return {
      success: false,
      error: 'Amount exceeds maximum limit',
      errorCode: 'AMOUNT_LIMIT_EXCEEDED'
    };
  }
  
  if (paymentMethod === 'credit_card' && amount < 5) {
    return {
      success: false,
      error: 'Minimum amount for credit card is $5',
      errorCode: 'MINIMUM_AMOUNT_NOT_MET'
    };
  }
  
  // Success case
  return {
    success: true,
    paymentId: uuidv4(),
    status: 'approved',
    amount: amount,
    fee: amount * 0.029, // 2.9% fee
    netAmount: amount * 0.971,
    processedAt: new Date().toISOString()
  };
}

// Process payment endpoint
fastify.post('/payments', async (request, reply) => {
  return tracer.startActiveSpan('process-payment', async (span) => {
    try {
      // Validate input
      const { error, value } = paymentSchema.validate(request.body);
      if (error) {
        span.setStatus({ code: 2, message: 'Validation error' });
        return reply.status(400).send({ 
          error: 'Invalid payment data', 
          details: error.details 
        });
      }

      const paymentData = value;
      
      span.setAttributes({
        'payment.order_id': paymentData.orderId,
        'payment.amount': paymentData.amount,
        'payment.method': paymentData.paymentMethod,
        'payment.customer_id': paymentData.customerId
      });

      console.log(`💳 Processing payment for order ${paymentData.orderId}: $${paymentData.amount}`);
      
      // Process the payment
      const result = await processPayment(paymentData, span);
      
      if (result.success) {
        metrics.paymentsTotal.inc({ 
          method: paymentData.paymentMethod, 
          status: 'success' 
        });
        metrics.paymentsAmount.observe({ 
          method: paymentData.paymentMethod, 
          status: 'success' 
        }, paymentData.amount);
        
        span.setStatus({ code: 1 });
        span.setAttributes({
          'payment.id': result.paymentId,
          'payment.fee': result.fee
        });
        
        console.log(`✅ Payment approved: ${result.paymentId}`);
        
        return reply.status(200).send(result);
      } else {
        metrics.paymentsTotal.inc({ 
          method: paymentData.paymentMethod, 
          status: 'failed' 
        });
        metrics.paymentsAmount.observe({ 
          method: paymentData.paymentMethod, 
          status: 'failed' 
        }, paymentData.amount);
        
        span.setStatus({ 
          code: 2, 
          message: result.error 
        });
        
        console.log(`❌ Payment failed: ${result.errorCode}`);
        
        return reply.status(422).send(result);
      }
      
    } catch (error) {
      console.error('Payment processing error:', error);
      metrics.paymentsTotal.inc({ 
        method: 'unknown', 
        status: 'error' 
      });
      
      span.setStatus({ 
        code: 2, 
        message: error.message 
      });
      
      return reply.status(500).send({
        success: false,
        error: 'Internal server error',
        message: error.message
      });
    } finally {
      span.end();
    }
  });
});

// Refund endpoint (simplified)
fastify.post('/payments/:paymentId/refund', async (request, reply) => {
  return tracer.startActiveSpan('refund-payment', async (span) => {
    const { paymentId } = request.params;
    
    span.setAttributes({
      'refund.payment_id': paymentId
    });
    
    // Simulate refund processing
    await new Promise(resolve => setTimeout(resolve, Math.random() * 800 + 200));
    
    console.log(`🔄 Processing refund for payment ${paymentId}`);
    
    return reply.status(200).send({
      success: true,
      refundId: uuidv4(),
      paymentId: paymentId,
      status: 'refunded',
      processedAt: new Date().toISOString()
    });
  });
});

// === CHAOS ENGINEERING ENDPOINTS ===

// Get current chaos configuration
fastify.get('/chaos/config', async (request, reply) => {
  return chaos.getChaosConfig();
});

// Update chaos configuration
fastify.post('/chaos/config', async (request, reply) => {
  try {
    chaos.updateChaosConfig(request.body);
    return { 
      success: true, 
      message: 'Chaos configuration updated',
      config: chaos.getChaosConfig()
    };
  } catch (error) {
    return reply.status(400).send({
      success: false,
      error: error.message
    });
  }
});

// Reset chaos to default
fastify.post('/chaos/reset', async (request, reply) => {
  chaos.resetChaos();
  return { 
    success: true, 
    message: 'Chaos configuration reset',
    config: chaos.getChaosConfig()
  };
});

// Service status with chaos info
fastify.get('/status', async (request, reply) => {
  return {
    service: 'payments-api',
    status: 'running',
    timestamp: new Date().toISOString(),
    chaos: chaos.getChaosConfig()
  };
});

// Start server
const start = async () => {
  try {
    const port = process.env.PORT || 3000;
    const host = process.env.HOST || '0.0.0.0';
    
    await fastify.listen({ port, host });
    console.log(`💳 Payments API running on http://${host}:${port}`);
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
