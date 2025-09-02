import clsx, { type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  } else if (ms < 60000) {
    return `${(ms / 1000).toFixed(1)}s`;
  } else if (ms < 3600000) {
    return `${(ms / 60000).toFixed(1)}m`;
  } else {
    return `${(ms / 3600000).toFixed(1)}h`;
  }
}

export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  } else if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  return num.toString();
}

export function formatPercentage(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatRelativeTime(timestamp: string): string {
  const now = new Date();
  const time = new Date(timestamp);
  const diff = now.getTime() - time.getTime();

  if (diff < 60000) {
    return 'just now';
  } else if (diff < 3600000) {
    return `${Math.floor(diff / 60000)}m ago`;
  } else if (diff < 86400000) {
    return `${Math.floor(diff / 3600000)}h ago`;
  } else {
    return `${Math.floor(diff / 86400000)}d ago`;
  }
}

export function getStatusColor(healthy: boolean, degraded = false) {
  if (!healthy) return 'error';
  if (degraded) return 'warning';
  return 'success';
}

export function getStatusText(healthy: boolean, degraded = false) {
  if (!healthy) return 'Unhealthy';
  if (degraded) return 'Degraded';
  return 'Healthy';
}

export function generateId(): string {
  return Math.random().toString(36).substr(2, 9);
}

export function debounce<T extends (...args: unknown[]) => void>(
  func: T,
  wait: number
): T {
  let timeout: ReturnType<typeof setTimeout>;
  return ((...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(null, args), wait);
  }) as T;
}

export function throttle<T extends (...args: any[]) => void>(
  func: T,
  limit: number
): T {
  let inThrottle: boolean;
  return ((...args: Parameters<T>) => {
    if (!inThrottle) {
      func.apply(null, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  }) as T;
}

export function calculateUptime(startTime: string): number {
  const now = new Date();
  const start = new Date(startTime);
  return now.getTime() - start.getTime();
}

export function isServiceDegraded(responseTime: number, errorRate: number): boolean {
  return responseTime > 5000 || errorRate > 0.1; // 5s or 10% error rate
}

export function getCircuitBreakerColor(state: 'CLOSED' | 'OPEN' | 'HALF_OPEN') {
  switch (state) {
    case 'CLOSED':
      return 'success';
    case 'OPEN':
      return 'error';
    case 'HALF_OPEN':
      return 'warning';
    default:
      return 'success';
  }
}

export function sanitizeServiceName(name: string): string {
  return name.replace(/-api$/, '').replace(/_/g, ' ');
}

export function generateRandomOrder() {
  const products = [
    { productId: 'laptop-1', quantity: 1, price: 1299.99 },
    { productId: 'mouse-1', quantity: 2, price: 79.99 },
    { productId: 'keyboard-1', quantity: 1, price: 149.99 },
    { productId: 'monitor-1', quantity: 1, price: 499.99 },
    { productId: 'headset-1', quantity: 1, price: 199.99 },
  ];

  const numItems = Math.floor(Math.random() * 3) + 1;
  const selectedProducts = [];
  
  for (let i = 0; i < numItems; i++) {
    const product = products[Math.floor(Math.random() * products.length)];
    selectedProducts.push({
      ...product,
      quantity: Math.floor(Math.random() * 3) + 1
    });
  }

  return {
    customerId: `customer_${generateId()}`,
    items: selectedProducts,
    paymentMethod: ['credit_card', 'debit_card', 'pix'][Math.floor(Math.random() * 3)]
  };
}
