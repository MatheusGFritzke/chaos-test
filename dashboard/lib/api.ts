import axios from 'axios';

// API configuration - Use external ports for browser access
const ORDERS_API_URL = process.env.NEXT_PUBLIC_ORDERS_API_URL || 'http://localhost:3001';
const CHAOS_CONTROLLER_URL = process.env.NEXT_PUBLIC_CHAOS_CONTROLLER_URL || 'http://localhost:8080';
const INVENTORY_API_URL = process.env.NEXT_PUBLIC_INVENTORY_API_URL || 'http://localhost:3003';
const PAYMENTS_API_URL = process.env.NEXT_PUBLIC_PAYMENTS_API_URL || 'http://localhost:3002';

// Create axios instances for each service
const ordersApi = axios.create({
  baseURL: ORDERS_API_URL,
  timeout: 10000,
});

const chaosApi = axios.create({
  baseURL: CHAOS_CONTROLLER_URL,
  timeout: 10000,
});

const inventoryApi = axios.create({
  baseURL: INVENTORY_API_URL,
  timeout: 10000,
});

const paymentsApi = axios.create({
  baseURL: PAYMENTS_API_URL,
  timeout: 10000,
});

// Generic fetcher for SWR
export const fetcher = async (url: string) => {
  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error('Fetcher error:', error);
    throw error;
  }
};

// System Status
export const getSystemStatus = async () => {
  const response = await chaosApi.get('/chaos/status');
  return response.data;
};

// Service Health
export const getServiceHealth = async (service: 'orders' | 'payments' | 'inventory') => {
  const apis = {
    orders: ordersApi,
    payments: paymentsApi,
    inventory: inventoryApi,
  };

  try {
    const start = Date.now();
    const response = await apis[service].get('/health');
    const responseTime = Date.now() - start;
    console.log(`🔞 ~ getServiceHealth ~ ${service} responseTime:`, response);
    return {
      service,
      healthy: true,
      status: response.data,
      responseTime: responseTime,
    };
  } catch (error: any) {
    return {
      service,
      healthy: false,
      error: error.message,
      responseTime: null,
    };
  }
};

export const getAllServiceHealth = async () => {

  const services = ['orders', 'payments', 'inventory'] as const;
  const results = await Promise.all(
    services.map(async (service) => {
      try {
        const result = await getServiceHealth(service);
        return result;
      } catch (error: any) {
        return {
          service,
          healthy: false,
          error: error.message || 'Unknown error',
          responseTime: null,
        };
      }
    })
  );

  return results;
};

// Chaos Engineering
export const getChaosScenarios = async () => {
  const response = await chaosApi.get('/scenarios');
  return response.data.scenarios;
};

export const applyChaosScenario = async (scenarioName: string, services: string[] = []) => {
  const response = await chaosApi.post(`/scenarios/${scenarioName}`, { services });
  return response.data;
};

export const getActiveExperiments = async () => {
  const response = await chaosApi.get('/experiments');
  return response.data.experiments;
};

export const stopExperiment = async (experimentId: string) => {
  const response = await chaosApi.delete(`/experiments/${experimentId}`);
  return response.data;
};

export const emergencyStop = async () => {
  const response = await chaosApi.post('/emergency-stop');
  return response.data;
};

// Service-specific chaos
export const updateServiceChaos = async (serviceName: string, config: any) => {
  const response = await chaosApi.post(`/services/${serviceName}/chaos`, config);
  return response.data;
};

export const resetServiceChaos = async (serviceName: string) => {
  const response = await chaosApi.post(`/services/${serviceName}/chaos/reset`);
  return response.data;
};

export const applyLatencyChaos = async (serviceName: string, latencyMs: number, jitterMs = 0, duration?: number) => {
  const response = await chaosApi.post(`/services/${serviceName}/chaos/latency`, {
    latencyMs,
    jitterMs,
    duration,
  });
  return response.data;
};

export const applyErrorChaos = async (serviceName: string, errorRate: number, specificErrors = {}, duration?: number) => {
  const response = await chaosApi.post(`/services/${serviceName}/chaos/errors`, {
    errorRate,
    specificErrors,
    duration,
  });
  return response.data;
};

// Container Management
export const getContainers = async () => {
  const response = await chaosApi.get('/containers');
  return response.data.containers;
};

export const containerAction = async (
  containerName: string,
  action: 'kill' | 'stop' | 'start' | 'restart',
  options: any = {}
) => {
  const response = await chaosApi.post(`/containers/${containerName}/${action}`, options);
  return response.data;
};

export const getContainerOperations = async () => {
  const response = await chaosApi.get('/containers/operations');
  return response.data.operations;
};

export const cancelContainerOperation = async (operationId: string) => {
  const response = await chaosApi.delete(`/containers/operations/${operationId}`);
  return response.data;
};

// Network Chaos
export const getNetworkStatus = async () => {
  const response = await chaosApi.get('/network/status');
  return response.data;
};

export const initializeNetworkProxies = async () => {
  const response = await chaosApi.post('/network/initialize');
  return response.data;
};

export const addNetworkLatency = async (proxyName: string, latency: number, jitter = 0) => {
  const response = await chaosApi.post(`/network/${proxyName}/latency`, {
    latency,
    jitter,
  });
  return response.data;
};

export const addBandwidthLimit = async (proxyName: string, rate: number) => {
  const response = await chaosApi.post(`/network/${proxyName}/bandwidth`, {
    rate,
  });
  return response.data;
};

export const clearNetworkToxics = async (proxyName: string) => {
  const response = await chaosApi.delete(`/network/${proxyName}/toxics`);
  return response.data;
};

// Orders
export const createOrder = async (order: any) => {
  const response = await ordersApi.post('/orders', order);
  return response.data;
};

export const getOrderStatus = async () => {
  const response = await ordersApi.get('/status');
  return response.data;
};

// Inventory
export const getProducts = async () => {
  const response = await inventoryApi.get('/inventory/products');
  return response.data.products;
};

export const getProduct = async (productId: string) => {
  const response = await inventoryApi.get(`/inventory/products/${productId}`);
  return response.data.product;
};

export const getInventoryStatus = async () => {
  const response = await inventoryApi.get('/status');
  return response.data;
};

// Payments
export const getPaymentStatus = async () => {
  const response = await paymentsApi.get('/status');
  return response.data;
};

// Error handling wrapper
export const withErrorHandling = <T extends (...args: any[]) => Promise<any>>(fn: T): T => {
  return (async (...args: Parameters<T>) => {
    try {
      return await fn(...args);
    } catch (error: any) {
      console.error('API Error:', error);
      if (error.response) {
        // Server responded with error status
        throw new Error(error.response.data?.message || error.response.data?.error || 'Server error');
      } else if (error.request) {
        // Network error
        throw new Error('Network error - service unavailable');
      } else {
        // Other error
        throw new Error(error.message || 'Unknown error');
      }
    }
  }) as T;
};
