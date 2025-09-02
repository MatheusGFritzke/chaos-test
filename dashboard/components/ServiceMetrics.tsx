'use client';

import { ChartBarIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { ServiceHealth } from '@/types';
import { StatusIndicator } from './StatusIndicator';
import { sanitizeServiceName } from '@/lib/utils';

interface ServiceMetricsProps {
  serviceHealth?: ServiceHealth[];
}

export function ServiceMetrics({ serviceHealth }: ServiceMetricsProps) {

  if (!serviceHealth) {
    return (
      <div className="card">
        <p className="text-gray-500 text-center py-8">Loading service metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card">
        <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center gap-2">
          <ChartBarIcon className="h-6 w-6" />
          Service Metrics
        </h2>

        <div className="space-y-6">
          {serviceHealth.map((service) => (
            <div
              key={service.service}
              className="p-4 border border-gray-200 rounded-lg"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900 capitalize">
                  {sanitizeServiceName(service.service)} API
                </h3>
                <StatusIndicator
                  status={service.healthy ? 'healthy' : 'unhealthy'}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-3 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900">
                    {service.healthy ? '✓' : '✗'}
                  </div>
                  <div className="text-sm text-gray-600">Health Status</div>
                </div>

                <div className="text-center p-3 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900">
                    {service.responseTime ? `${service.responseTime}ms` : 'N/A'}
                  </div>
                  <div className="text-sm text-gray-600">Response Time</div>
                </div>

                <div className="text-center p-3 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-900">
                    {service.error ? '⚠' : '✓'}
                  </div>
                  <div className="text-sm text-gray-600">Error Status</div>
                </div>
              </div>

              {service.error && (
                <div className="mt-4 p-3 bg-error-50 border border-error-200 rounded-lg">
                  <div className="flex items-center gap-2 text-error-700">
                    <ExclamationTriangleIcon className="h-4 w-4" />
                    <span className="text-sm font-medium">Error Details:</span>
                  </div>
                  <p className="text-sm text-error-600 mt-1">{service.error}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Integration with Grafana
        </h3>
        <p className="text-gray-600 mb-4">
          For detailed metrics visualization, visit the Grafana dashboard:
        </p>
        <a
          href="http://localhost:3000/d/chaos-engineering-main"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary inline-flex items-center gap-2"
        >
          <ChartBarIcon className="h-4 w-4" />
          Open Grafana Dashboard
        </a>
      </div>
    </div>
  );
}
