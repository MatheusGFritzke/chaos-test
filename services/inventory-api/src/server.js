// Initialize telemetry before importing anything else
require('./telemetry');

const fastify = require('fastify')({ logger: true });
const Joi = require('joi');
const { trace } = require('@opentelemetry/api');
const metrics = require('./metrics');
const chaos = require('./chaos');
const inventoryManager = require('./inventory');

require('dotenv').config();

const tracer = trace.getTracer('inventory-api');

// Register plugins
fastify.register(require('@fastify/cors'), {
  origin: true
});

fastify.register(require('@fastify/helmet'));

// Initialize inventory and start cleanup
inventoryManager.initializeInventory();
inventoryManager.startCleanupInterval();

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
    service: 'inventory-api',
    timestamp: new Date().toISOString()
  };
});



// Metrics endpoint
fastify.get('/metrics', async (request, reply) => {
  reply.type('text/plain');
  return await metrics.register.metrics();
});

// Validation schemas
const reserveItemsSchema = Joi.object({
  orderId: Joi.string().required(),
  items: Joi.array().items(
    Joi.object({
      productId: Joi.string().required(),
      quantity: Joi.number().integer().positive().required()
    })
  ).min(1).required(),
  action: Joi.string().valid('reserve', 'rollback', 'confirm').optional()
});

// Get all products
fastify.get('/inventory/products', async (request, reply) => {
  return tracer.startActiveSpan('get-all-products', async (span) => {
    const products = inventoryManager.getAllProducts();
    span.setAttributes({
      'inventory.products_count': products.length
    });
    
    return {
      products,
      timestamp: new Date().toISOString()
    };
  });
});

// Get specific product
fastify.get('/inventory/products/:productId', async (request, reply) => {
  return tracer.startActiveSpan('get-product', async (span) => {
    const { productId } = request.params;
    const product = inventoryManager.getProduct(productId);
    
    span.setAttributes({
      'inventory.product_id': productId
    });
    
    if (!product) {
      span.setStatus({ code: 2, message: 'Product not found' });
      return reply.status(404).send({
        error: 'Product not found',
        productId
      });
    }
    
    span.setAttributes({
      'inventory.stock': product.stock,
      'inventory.available': product.available,
      'inventory.reserved': product.reserved
    });
    
    return {
      product,
      timestamp: new Date().toISOString()
    };
  });
});

// Check availability for multiple items
fastify.post('/inventory/check', async (request, reply) => {
  return tracer.startActiveSpan('check-availability', async (span) => {
    try {
      // Validate input
      const { error, value } = Joi.object({
        items: Joi.array().items(
          Joi.object({
            productId: Joi.string().required(),
            quantity: Joi.number().integer().positive().required()
          })
        ).min(1).required()
      }).validate(request.body);
      
      if (error) {
        span.setStatus({ code: 2, message: 'Validation error' });
        return reply.status(400).send({ 
          error: 'Invalid request data', 
          details: error.details 
        });
      }
      
      const { items } = value;
      const availability = inventoryManager.checkAvailability(items);
      
      span.setAttributes({
        'inventory.items_count': items.length,
        'inventory.all_available': availability.available,
        'inventory.unavailable_count': availability.unavailable.length
      });
      
      if (availability.available) {
        return reply.status(200).send({
          available: true,
          message: 'All items are available',
          items
        });
      } else {
        return reply.status(409).send({
          available: false,
          message: 'Some items are not available',
          unavailable: availability.unavailable
        });
      }
      
    } catch (error) {
      console.error('Availability check error:', error);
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

// Reserve items endpoint (main inventory operation)
fastify.post('/inventory/reserve', async (request, reply) => {
  return tracer.startActiveSpan('reserve-items', async (span) => {
    try {
      // Validate input
      const { error, value } = reserveItemsSchema.validate(request.body);
      if (error) {
        span.setStatus({ code: 2, message: 'Validation error' });
        return reply.status(400).send({ 
          error: 'Invalid reservation data', 
          details: error.details 
        });
      }

      const { orderId, items, action = 'reserve' } = value;
      
      span.setAttributes({
        'inventory.order_id': orderId,
        'inventory.action': action,
        'inventory.items_count': items.length
      });

      console.log(`📦 ${action} request for order ${orderId}:`, items);
      
      let result;
      
      switch (action) {
        case 'reserve':
          result = inventoryManager.reserveItems(orderId, items);
          break;
        case 'confirm':
          result = inventoryManager.confirmReservation(orderId);
          break;
        case 'rollback':
          result = inventoryManager.rollbackReservation(orderId);
          break;
        default:
          return reply.status(400).send({
            error: 'Invalid action',
            validActions: ['reserve', 'confirm', 'rollback']
          });
      }
      
      if (result.success) {
        span.setStatus({ code: 1 });
        
        if (action === 'reserve' && result.reservation) {
          span.setAttributes({
            'inventory.reservation_id': result.reservation.id,
            'inventory.expires_at': result.reservation.expiresAt
          });
        }
        
        return reply.status(200).send(result);
      } else {
        span.setStatus({ 
          code: 2, 
          message: result.error 
        });
        
        const statusCode = action === 'reserve' ? 409 : 404;
        return reply.status(statusCode).send(result);
      }
      
    } catch (error) {
      console.error('Inventory reservation error:', error);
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

// Bulk inventory update (for testing/demo purposes)
fastify.post('/inventory/bulk-update', async (request, reply) => {
  return tracer.startActiveSpan('bulk-update', async (span) => {
    try {
      const { products } = request.body;
      
      if (!Array.isArray(products)) {
        return reply.status(400).send({
          error: 'Products must be an array'
        });
      }
      
      const updated = [];
      
      for (const update of products) {
        const product = inventoryManager.getProduct(update.productId);
        if (product && typeof update.stock === 'number' && update.stock >= 0) {
          const oldStock = product.stock;
          product.stock = update.stock;
          product.available = Math.max(0, product.stock - product.reserved);
          
          // Update metrics
          metrics.inventoryLevels.set({ product_id: update.productId }, product.available);
          
          updated.push({
            productId: update.productId,
            oldStock,
            newStock: product.stock,
            available: product.available
          });
        }
      }
      
      span.setAttributes({
        'inventory.updated_count': updated.length
      });
      
      console.log(`📦 Bulk updated ${updated.length} products`);
      
      return {
        success: true,
        updated,
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      console.error('Bulk update error:', error);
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

// Service status with inventory stats
fastify.get('/status', async (request, reply) => {
  const products = inventoryManager.getAllProducts();
  const totalStock = products.reduce((sum, p) => sum + p.stock, 0);
  const totalReserved = products.reduce((sum, p) => sum + p.reserved, 0);
  const totalAvailable = products.reduce((sum, p) => sum + p.available, 0);
  
  return {
    service: 'inventory-api',
    status: 'running',
    timestamp: new Date().toISOString(),
    inventory: {
      totalProducts: products.length,
      totalStock,
      totalReserved,
      totalAvailable
    },
    chaos: chaos.getChaosConfig()
  };
});

// Start server
const start = async () => {
  try {
    const port = process.env.PORT || 3000;
    const host = process.env.HOST || '0.0.0.0';
    
    await fastify.listen({ port, host });
    console.log(`📦 Inventory API running on http://${host}:${port}`);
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
