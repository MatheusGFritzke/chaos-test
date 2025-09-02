'use client';

import { 
  ServerIcon, 
  CpuChipIcon, 
  ClockIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import { StatusIndicator } from './StatusIndicator';
import { LoadingCard } from './LoadingSpinner';
import { SystemStatus, ServiceHealth } from '@/types';
import { formatRelativeTime, sanitizeServiceName } from '@/lib/utils';

interface SystemOverviewProps {
  systemStatus?: SystemStatus;
  serviceHealth?: ServiceHealth[];
}

export function SystemOverview({ systemStatus, serviceHealth }: SystemOverviewProps) {
  if (!systemStatus || !serviceHealth) {
    return <LoadingCard />;
  }

  return (
    <div className="space-y-6">
      {/* Service Health Grid */}
      <div className="card">
        <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <ServerIcon className="h-6 w-6" />
          Service Health
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {serviceHealth.map((service) => (
            <div
              key={service.service}
              className="p-4 border border-gray-200 rounded-lg hover:shadow-sm transition-shadow"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-gray-900 capitalize">
                  {sanitizeServiceName(service.service)}
                </h3>
                <StatusIndicator
                  status={service.healthy ? 'healthy' : 'unhealthy'}
                  size="sm"
                />
              </div>
              
              <div className="space-y-1 text-sm text-gray-600">
                {service.responseTime && (
                  <div className="flex items-center gap-1">
                    <ClockIcon className="h-3 w-3" />
                    <span>Response: {service.responseTime}</span>
                  </div>
                )}
                
                {service.error && (
                  <div className="flex items-center gap-1 text-error-600">
                    <ExclamationTriangleIcon className="h-3 w-3" />
                    <span className="text-xs">{service.error}</span>
                  </div>
                )}
                
                {service.healthy && !service.error && (
                  <div className="flex items-center gap-1 text-success-600">
                    <span className="text-xs">✓ All systems operational</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Container Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <CpuChipIcon className="h-6 w-6" />
            Container Status
          </h2>
          <div className="space-y-3">
            {systemStatus.containers.map((container) => (
              <div
                key={container.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <div>
                  <div className="font-medium text-gray-900">
                    {container.name.replace(/^\//, '')}
                  </div>
                  <div className="text-sm text-gray-500">
                    {container.image}
                  </div>
                </div>
                <div className="text-right">
                  <StatusIndicator
                    status={container.state === 'running' ? 'healthy' : 'unhealthy'}
                    text={container.state}
                    size="sm"
                  />
                  <div className="text-xs text-gray-500 mt-1">
                    {container.status}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* System Info */}
        <div className="card">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            System Information
          </h2>
          <div className="space-y-4">
            <div className="flex justify-between">
              <span className="text-gray-600">Total Services</span>
              <span className="font-medium">{serviceHealth.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Healthy Services</span>
              <span className="font-medium text-success-600">
                {serviceHealth.filter(s => s.healthy).length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Active Containers</span>
              <span className="font-medium">
                {systemStatus.containers.filter(c => c.state === 'running').length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Toxiproxy</span>
              <StatusIndicator
                status={systemStatus.toxiproxy.available ? 'healthy' : 'unhealthy'}
                text={systemStatus.toxiproxy.available ? 'Available' : 'Unavailable'}
                size="sm"
              />
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Active Experiments</span>
              <span className={`font-medium ${systemStatus?.experiments?.active > 0 ? 'text-warning-600' : 'text-gray-900'}`}>
                {systemStatus?.experiments?.active}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Last Updated</span>
              <span className="text-sm text-gray-500">
                {formatRelativeTime(systemStatus?.timestamp)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
