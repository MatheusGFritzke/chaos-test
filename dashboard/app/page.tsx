'use client';

import { useState } from 'react';
import useSWR from 'swr';
import {
  ChartBarIcon,
  ExclamationTriangleIcon,
  BoltIcon,
  ServerIcon,
  CubeIcon,
} from '@heroicons/react/24/outline';
import {
  ChartBarIcon as ChartBarIconSolid,
  FireIcon,
} from '@heroicons/react/24/solid';

import { MetricCard } from '@/components/MetricCard';
import { StatusIndicator } from '@/components/StatusIndicator';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { SystemOverview } from '@/components/SystemOverview';
import { ChaosControls } from '@/components/ChaosControls';
import { ServiceMetrics } from '@/components/ServiceMetrics';
import { QuickActions } from '@/components/QuickActions';
import { getSystemStatus, getAllServiceHealth } from '@/lib/api';
import { cn } from '@/lib/utils';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<'overview' | 'chaos' | 'metrics'>('overview');

  const { data: systemStatus, error: systemError, isLoading: systemLoading } = useSWR(
    'system-status',
    getSystemStatus,
    { refreshInterval: 5000 }
  );

  const { data: serviceHealth, error: healthError, isLoading: healthLoading } = useSWR(
    'service-health',
    getAllServiceHealth,
    { refreshInterval: 3000 }
  );

  const totalServices = serviceHealth?.length || 0;
  const healthyServices = serviceHealth?.filter((s: { healthy: boolean }) => s.healthy).length || 0;
  const activeExperiments = systemStatus?.chaos?.active ? systemStatus.chaos.experiments : 0;

  const tabs = [
    {
      id: 'overview' as const,
      name: 'System Overview',
      icon: ChartBarIcon,
      description: 'Monitor system health and performance',
    },
    {
      id: 'chaos' as const,
      name: 'Chaos Engineering',
      icon: BoltIcon,
      description: 'Control and monitor chaos experiments',
    },
    {
      id: 'metrics' as const,
      name: 'Service Metrics',
      icon: ChartBarIconSolid,
      description: 'Detailed service performance metrics',
    },
  ];

  if (systemLoading || healthLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading Dashboard..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <FireIcon className="h-8 w-8 text-chaos-600" />
                <h1 className="text-3xl font-bold text-gradient">
                  Chaos Engineering Dashboard
                </h1>
              </div>
              {systemStatus?.chaos?.active && (
                <StatusIndicator
                  status="degraded"
                  text={`${systemStatus.chaos.experiments} Active`}
                  size="sm"
                />
              )}
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-sm font-medium text-gray-900">
                  Services: {healthyServices}/{totalServices} Healthy
                </div>
                <div className="text-xs text-gray-500">
                  Last updated: {new Date().toLocaleTimeString()}
                </div>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'group inline-flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors',
                      activeTab === tab.id
                        ? 'border-primary-500 text-primary-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    {tab.name}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {systemError && (
          <div className="mb-6 rounded-xl bg-error-50 border border-error-200 p-4">
            <div className="flex items-center gap-2">
              <ExclamationTriangleIcon className="h-5 w-5 text-error-600" />
              <p className="text-error-700 font-medium">
                Failed to load system status: {systemError instanceof Error ? systemError.message : 'Unknown error'}
              </p>
            </div>
          </div>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <MetricCard
            title="System Health"
            value={`${healthyServices}/${totalServices}`}
            icon={<ServerIcon className="h-5 w-5" />}
            status={healthyServices === totalServices ? 'success' : 'warning'}
          />
          <MetricCard
            title="Active Experiments"
            value={activeExperiments}
            icon={<BoltIcon className="h-5 w-5" />}
            status={activeExperiments > 0 ? 'warning' : 'normal'}
          />
          <MetricCard
            title="Containers"
            value={systemStatus?.containers?.length || 0}
            icon={<CubeIcon className="h-5 w-5" />}
            status="normal"
          />
          <MetricCard
            title="Network Proxies"
            value={systemStatus?.toxiproxy?.available ? 'Active' : 'Inactive'}
            icon={<ServerIcon className="h-5 w-5" />}
            status={systemStatus?.toxiproxy?.available ? 'success' : 'error'}
          />
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <SystemOverview systemStatus={systemStatus} serviceHealth={serviceHealth} />
            <QuickActions />
          </div>
        )}

        {activeTab === 'chaos' && (
          <div className="space-y-8">
            <ChaosControls systemStatus={systemStatus} />
          </div>
        )}

        {activeTab === 'metrics' && (
          <div className="space-y-8">
            <ServiceMetrics serviceHealth={serviceHealth} />
          </div>
        )}
      </main>
    </div>
  );
}
