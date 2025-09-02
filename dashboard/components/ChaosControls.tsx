'use client';

import { useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { 
  BoltIcon, 
  PlayIcon, 
  StopIcon, 
  ExclamationTriangleIcon 
} from '@heroicons/react/24/outline';
import { StatusIndicator } from './StatusIndicator';
import { SystemStatus } from '@/types';
import { 
  applyChaosScenario, 
  emergencyStop, 
  applyLatencyChaos, 
  applyErrorChaos 
} from '@/lib/api';

interface ChaosControlsProps {
  systemStatus?: SystemStatus | null;
}

const scenarios: Array<{
  name: string;
  description: string;
  color: 'degraded' | 'unhealthy';
}> = [
  { name: 'high-latency', description: 'Apply 1-3s latency to services', color: 'degraded' },
  { name: 'partial-outage', description: '30-70% error rates', color: 'unhealthy' },
  { name: 'intermittent-errors', description: 'Variable latency + low error rates', color: 'degraded' },
  { name: 'cascade-failure', description: 'Staged failure cascade', color: 'unhealthy' },
];

const services = ['orders-api', 'payments-api', 'inventory-api'];

export function ChaosControls({ systemStatus }: ChaosControlsProps) {
  const [loading, setLoading] = useState(false);
  const [customChaos, setCustomChaos] = useState({
    service: 'orders-api',
    latency: 1000,
    errorRate: 0.2,
  });

  const handleScenario = useCallback(async (scenarioName: string) => {
    setLoading(true);
    try {
      await applyChaosScenario(scenarioName);
      toast.success(`Applied chaos scenario: ${scenarioName}`);
    } catch (error: unknown) {
      console.error('Chaos scenario error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to apply scenario: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleEmergencyStop = useCallback(async () => {
    setLoading(true);
    try {
      await emergencyStop();
      toast.success('Emergency stop executed - all chaos reset');
    } catch (error: unknown) {
      console.error('Emergency stop error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Emergency stop failed: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleCustomChaos = useCallback(async (type: 'latency' | 'error') => {
    setLoading(true);
    try {
      if (type === 'latency') {
        await applyLatencyChaos(customChaos.service, customChaos.latency);
      } else {
        await applyErrorChaos(customChaos.service, customChaos.errorRate);
      }
      toast.success(`Applied ${type} chaos to ${customChaos.service}`);
    } catch (error: unknown) {
      console.error('Custom chaos error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to apply chaos: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  }, [customChaos]);

  return (
    <div className="space-y-6">
      {/* Current Chaos Status */}
      <div className="card border-primary-200 bg-primary-50">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-primary-900 flex items-center gap-2">
              <BoltIcon className="h-5 w-5" />
              Current Chaos Status
            </h3>
            <p className="text-primary-700 text-sm">
              {systemStatus?.chaos?.active 
                ? `${systemStatus.chaos.experiments} active experiment(s) running`
                : 'No chaos experiments currently active'
              }
            </p>
          </div>
          {systemStatus?.chaos?.active && (
            <StatusIndicator
              status="degraded"
              text={`${systemStatus.chaos.experiments} Active`}
              size="md"
            />
          )}
        </div>
      </div>

      {/* Emergency Stop */}
      <div className="card border-error-200 bg-error-50">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-error-900 flex items-center gap-2">
              <ExclamationTriangleIcon className="h-5 w-5" />
              Emergency Controls
            </h3>
            <p className="text-error-700 text-sm">
              Immediately stop all chaos experiments and reset system to normal state
            </p>
          </div>
          <button
            onClick={handleEmergencyStop}
            disabled={loading}
            className="btn-error flex items-center gap-2"
          >
            <StopIcon className="h-4 w-4" />
            Emergency Stop
          </button>
        </div>
      </div>

      {/* Predefined Scenarios */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <BoltIcon className="h-5 w-5" />
          Chaos Scenarios
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scenarios.map((scenario) => (
            <div
              key={scenario.name}
              className="p-4 border border-gray-200 rounded-lg hover:shadow-sm transition-shadow"
            >
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium capitalize">
                  {scenario.name.replace('-', ' ')}
                </h4>
                <StatusIndicator
                  status={scenario.color}
                  text="Ready"
                  size="sm"
                />
              </div>
              <p className="text-sm text-gray-600 mb-3">{scenario.description}</p>
              <button
                onClick={() => handleScenario(scenario.name)}
                disabled={loading}
                className="btn-chaos flex items-center gap-2 w-full"
              >
                <PlayIcon className="h-4 w-4" />
                Apply Scenario
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Chaos */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Custom Chaos Configuration
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Target Service
            </label>
            <select
              value={customChaos.service}
              onChange={(e: { target: { value: string } }) => setCustomChaos({...customChaos, service: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              {services.map((service) => (
                <option key={service} value={service}>
                  {service.replace('-api', '').replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Latency (ms)
            </label>
            <input
              type="number"
              value={customChaos.latency}
              onChange={(e: { target: { value: string } }) => setCustomChaos({...customChaos, latency: parseInt(e.target.value)})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              min="0"
              max="10000"
              step="100"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Error Rate (0-1)
            </label>
            <input
              type="number"
              value={customChaos.errorRate}
              onChange={(e: { target: { value: string } }) => setCustomChaos({...customChaos, errorRate: parseFloat(e.target.value)})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              min="0"
              max="1"
              step="0.1"
            />
          </div>
        </div>
        <div className="flex gap-3 mt-4">
          <button
            onClick={() => handleCustomChaos('latency')}
            disabled={loading}
            className="btn-warning flex items-center gap-2"
          >
            Apply Latency
          </button>
          <button
            onClick={() => handleCustomChaos('error')}
            disabled={loading}
            className="btn-error flex items-center gap-2"
          >
            Apply Errors
          </button>
        </div>
      </div>

      {/* Active Experiments */}
      {systemStatus?.experiments?.active && systemStatus.experiments.active > 0 && (
        <div className="card border-warning-200 bg-warning-50">
          <h3 className="text-lg font-semibold text-warning-900 mb-2">
            Active Chaos Experiments
          </h3>
          <p className="text-warning-700 mb-4">
            {systemStatus.experiments.active} experiments currently running
          </p>
          <StatusIndicator
            status="chaos"
            text={`${systemStatus.experiments.active} Active`}
          />
        </div>
      )}
    </div>
  );
}
