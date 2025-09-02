'use client';

import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { 
  ShoppingCartIcon, 
  PlayIcon, 
  ChartBarIcon,
  CpuChipIcon 
} from '@heroicons/react/24/outline';
import { createOrder } from '@/lib/api';
import { generateRandomOrder } from '@/lib/utils';

export function QuickActions() {
  const [loading, setLoading] = useState(false);

  const handleCreateTestOrder = async () => {
    setLoading(true);
    try {
      const order = generateRandomOrder();
      const result = await createOrder(order);
      
      if (result.order) {
        toast.success(`Test order created: ${result.order.id}`);
      } else {
        toast.error('Order creation failed');
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to create order: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const openGrafana = () => {
    window.open('http://localhost:3000', '_blank');
  };

  const openJaeger = () => {
    window.open('http://localhost:16686', '_blank');
  };

  const openPrometheus = () => {
    window.open('http://localhost:9090', '_blank');
  };

  const actions = [
    {
      title: 'Create Test Order',
      description: 'Generate a test order to validate system behavior',
      icon: ShoppingCartIcon,
      action: handleCreateTestOrder,
      color: 'primary',
    },
    {
      title: 'Open Grafana',
      description: 'View detailed metrics and dashboards',
      icon: ChartBarIcon,
      action: openGrafana,
      color: 'success',
    },
    {
      title: 'Open Jaeger',
      description: 'View distributed traces',
      icon: CpuChipIcon,
      action: openJaeger,
      color: 'warning',
    },
    {
      title: 'Open Prometheus',
      description: 'View raw metrics and queries',
      icon: PlayIcon,
      action: openPrometheus,
      color: 'secondary',
    },
  ];

  return (
    <div className="card">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">
        Quick Actions
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.title}
              onClick={action.action}
              disabled={loading}
              className={`p-4 text-left border border-gray-200 rounded-lg hover:shadow-sm transition-all duration-200 ${
                loading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <Icon className="h-5 w-5 text-gray-600" />
                <h4 className="font-medium text-gray-900">{action.title}</h4>
              </div>
              <p className="text-sm text-gray-600">{action.description}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
