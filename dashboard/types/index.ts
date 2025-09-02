export interface ServiceHealth {
  service: string;
  healthy: boolean;
  status?: Record<string, unknown>;
  error?: string;
  responseTime?: number | null;
}

export interface SystemStatus {
  service: string;
  timestamp: string;
  chaos: {
    active: boolean;
    experiments: number;
    containers: number;
    network: boolean;
  };
  services: ServiceHealth[];
  containers: ContainerInfo[];
  toxiproxy: {
    available: boolean;
  };
  experiments: {
    active: number;
    dockerOperations: number;
  };
}

export interface ContainerInfo {
  id: string;
  name: string;
  state: string;
  status: string;
  image: string;
}

export interface ChaosExperiment {
  id: string;
  service: string;
  config: ChaosConfig;
  startedAt: string;
}

export interface ChaosConfig {
  enabled: boolean;
  latencyMs: number;
  jitterMs: number;
  errorRate: number;
  specificErrors?: Record<string, number>;
}

export interface MetricData {
  timestamp: number;
  value: number;
  labels?: Record<string, string>;
}

export interface ServiceMetrics {
  service: string;
  requestRate: MetricData[];
  responseTime: MetricData[];
  errorRate: MetricData[];
  circuitBreakerStatus?: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
}

export interface ChaosSenario {
  name: string;
  description: string;
  duration: string;
}

export interface Order {
  id: string;
  customerId: string;
  items: OrderItem[];
  paymentMethod: string;
  status: string;
  total: number;
  createdAt: string;
  confirmedAt?: string;
}

export interface OrderItem {
  productId: string;
  quantity: number;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  stock: number;
  price: number;
  reserved: number;
  available: number;
}

export interface NetworkProxy {
  name: string;
  listen: string;
  upstream: string;
  enabled: boolean;
  toxics: NetworkToxic[];
}

export interface NetworkToxic {
  name: string;
  type: string;
  stream: string;
  toxicity: number;
  attributes: Record<string, unknown>;
}

export interface AlertLevel {
  level: 'info' | 'warning' | 'error' | 'success';
  message: string;
  timestamp: string;
}
