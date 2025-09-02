const metrics = require('./metrics');

// In-memory inventory storage
const inventory = new Map();
const reservations = new Map();

// Initialize with sample products
function initializeInventory() {
  const products = [
    { id: 'laptop-1', name: 'Gaming Laptop', stock: 50, price: 1299.99 },
    { id: 'mouse-1', name: 'Gaming Mouse', stock: 100, price: 79.99 },
    { id: 'keyboard-1', name: 'Mechanical Keyboard', stock: 75, price: 149.99 },
    { id: 'monitor-1', name: '4K Monitor', stock: 30, price: 499.99 },
    { id: 'headset-1', name: 'Gaming Headset', stock: 60, price: 199.99 },
    { id: 'chair-1', name: 'Gaming Chair', stock: 25, price: 299.99 },
    { id: 'desk-1', name: 'Standing Desk', stock: 15, price: 599.99 },
    { id: 'webcam-1', name: 'HD Webcam', stock: 80, price: 99.99 }
  ];

  products.forEach(product => {
    inventory.set(product.id, {
      ...product,
      reserved: 0,
      available: product.stock
    });
    
    // Set initial metrics
    metrics.inventoryLevels.set({ product_id: product.id }, product.stock);
    metrics.inventoryReservations.set({ product_id: product.id }, 0);
  });

  console.log(`📦 Initialized inventory with ${products.length} products`);
}

// Get product info
function getProduct(productId) {
  return inventory.get(productId);
}

// Get all products
function getAllProducts() {
  return Array.from(inventory.values());
}

// Check if items are available
function checkAvailability(items) {
  const unavailable = [];
  
  for (const item of items) {
    const product = inventory.get(item.productId);
    if (!product) {
      unavailable.push({
        productId: item.productId,
        reason: 'Product not found',
        requested: item.quantity,
        available: 0
      });
      continue;
    }
    
    if (product.available < item.quantity) {
      unavailable.push({
        productId: item.productId,
        reason: 'Insufficient stock',
        requested: item.quantity,
        available: product.available
      });
    }
  }
  
  return {
    available: unavailable.length === 0,
    unavailable
  };
}

// Reserve items for an order
function reserveItems(orderId, items) {
  const availability = checkAvailability(items);
  if (!availability.available) {
    metrics.inventoryReservationsTotal.inc({ status: 'failed' });
    return {
      success: false,
      error: 'Items not available',
      unavailable: availability.unavailable
    };
  }
  
  // Create reservation
  const reservationId = `res_${orderId}`;
  const reservation = {
    id: reservationId,
    orderId,
    items: [],
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString() // 15 minutes
  };
  
  // Reserve each item
  for (const item of items) {
    const product = inventory.get(item.productId);
    product.reserved += item.quantity;
    product.available -= item.quantity;
    
    reservation.items.push({
      productId: item.productId,
      quantity: item.quantity,
      price: product.price
    });
    
    // Update metrics
    metrics.inventoryLevels.set({ product_id: item.productId }, product.available);
    metrics.inventoryReservations.set({ product_id: item.productId }, product.reserved);
  }
  
  reservations.set(reservationId, reservation);
  metrics.inventoryReservationsTotal.inc({ status: 'success' });
  
  console.log(`📝 Reserved items for order ${orderId}:`, reservation.items);
  
  return {
    success: true,
    reservation
  };
}

// Confirm reservation (convert to sale)
function confirmReservation(orderId) {
  const reservationId = `res_${orderId}`;
  const reservation = reservations.get(reservationId);
  
  if (!reservation) {
    return {
      success: false,
      error: 'Reservation not found'
    };
  }
  
  // Convert reservation to sale (reduce stock)
  for (const item of reservation.items) {
    const product = inventory.get(item.productId);
    product.stock -= item.quantity;
    product.reserved -= item.quantity;
    
    // Update metrics
    metrics.inventoryLevels.set({ product_id: item.productId }, product.available);
    metrics.inventoryReservations.set({ product_id: item.productId }, product.reserved);
  }
  
  // Remove reservation
  reservations.delete(reservationId);
  
  console.log(`✅ Confirmed reservation for order ${orderId}`);
  
  return {
    success: true,
    message: 'Reservation confirmed'
  };
}

// Rollback reservation
function rollbackReservation(orderId) {
  const reservationId = `res_${orderId}`;
  const reservation = reservations.get(reservationId);
  
  if (!reservation) {
    return {
      success: false,
      error: 'Reservation not found'
    };
  }
  
  // Rollback reserved items
  for (const item of reservation.items) {
    const product = inventory.get(item.productId);
    product.reserved -= item.quantity;
    product.available += item.quantity;
    
    // Update metrics
    metrics.inventoryLevels.set({ product_id: item.productId }, product.available);
    metrics.inventoryReservations.set({ product_id: item.productId }, product.reserved);
  }
  
  // Remove reservation
  reservations.delete(reservationId);
  
  console.log(`🔄 Rolled back reservation for order ${orderId}`);
  
  return {
    success: true,
    message: 'Reservation rolled back'
  };
}

// Clean up expired reservations
function cleanupExpiredReservations() {
  const now = new Date();
  const expired = [];
  
  reservations.forEach((reservation, id) => {
    if (new Date(reservation.expiresAt) < now) {
      expired.push(reservation.orderId);
    }
  });
  
  expired.forEach(orderId => {
    rollbackReservation(orderId);
  });
  
  if (expired.length > 0) {
    console.log(`🧹 Cleaned up ${expired.length} expired reservations`);
  }
}

// Start cleanup interval
function startCleanupInterval() {
  setInterval(cleanupExpiredReservations, 60000); // Every minute
}

module.exports = {
  initializeInventory,
  getProduct,
  getAllProducts,
  checkAvailability,
  reserveItems,
  confirmReservation,
  rollbackReservation,
  cleanupExpiredReservations,
  startCleanupInterval
};
