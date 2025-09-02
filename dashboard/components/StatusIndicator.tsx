import { cn } from '@/lib/utils';
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  XCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/solid';

export interface StatusIndicatorProps {
  status: 'healthy' | 'degraded' | 'unhealthy' | 'chaos' | 'unknown';
  text?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const statusConfig = {
  healthy: {
    icon: CheckCircleIcon,
    className: 'text-success-600 bg-success-100',
    text: 'Healthy',
  },
  degraded: {
    icon: ExclamationTriangleIcon,
    className: 'text-warning-600 bg-warning-100',
    text: 'Degraded',
  },
  unhealthy: {
    icon: XCircleIcon,
    className: 'text-error-600 bg-error-100',
    text: 'Unhealthy',
  },
  chaos: {
    icon: ExclamationTriangleIcon,
    className: 'text-chaos-600 bg-chaos-100 animate-pulse-glow',
    text: 'Chaos Active',
  },
  unknown: {
    icon: ClockIcon,
    className: 'text-gray-600 bg-gray-100',
    text: 'Unknown',
  },
};

const sizeConfig = {
  sm: {
    container: 'px-2 py-1 text-xs',
    icon: 'h-3 w-3',
  },
  md: {
    container: 'px-2.5 py-1.5 text-sm',
    icon: 'h-4 w-4',
  },
  lg: {
    container: 'px-3 py-2 text-base',
    icon: 'h-5 w-5',
  },
};

export function StatusIndicator({
  status,
  text,
  size = 'md',
  className,
}: StatusIndicatorProps) {
  const config = statusConfig[status] || statusConfig.unknown;
  const sizeStyles = sizeConfig[size] || sizeConfig.md;
  const Icon = config?.icon || ClockIcon;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium',
        config?.className || 'text-gray-600 bg-gray-100',
        sizeStyles?.container || 'px-2.5 py-1.5 text-sm',
        className
      )}
    >
      <Icon className={sizeStyles?.icon || 'h-4 w-4'} />
      <span>{text || config?.text || 'Unknown'}</span>
    </div>
  );
}
