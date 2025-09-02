import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  change?: {
    value: number;
    type: 'increase' | 'decrease';
    timeframe?: string;
  };
  icon?: ReactNode;
  status?: 'normal' | 'warning' | 'error' | 'success';
  className?: string;
  children?: ReactNode;
}

const statusStyles = {
  normal: 'border-gray-200 bg-white',
  warning: 'border-warning-200 bg-warning-50',
  error: 'border-error-200 bg-error-50',
  success: 'border-success-200 bg-success-50',
};

export function MetricCard({
  title,
  value,
  unit,
  change,
  icon,
  status = 'normal',
  className,
  children,
}: MetricCardProps) {
  const formatValue = (val: string | number) => {
    if (typeof val === 'number') {
      // Format large numbers
      if (val >= 1000000) {
        return `${(val / 1000000).toFixed(1)}M`;
      } else if (val >= 1000) {
        return `${(val / 1000).toFixed(1)}K`;
      }
      return val.toString();
    }
    return val;
  };

  return (
    <div
      className={cn(
        'rounded-xl border p-6 shadow-sm transition-all duration-200 hover:shadow-md',
        statusStyles[status],
        className
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
            {icon && <span className="text-gray-400">{icon}</span>}
            {title}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-gray-900">
              {formatValue(value)}
            </span>
            {unit && (
              <span className="text-sm font-medium text-gray-500">{unit}</span>
            )}
          </div>
          {change && (
            <div className="mt-2 flex items-center gap-1 text-sm">
              <span
                className={cn(
                  'font-medium',
                  change.type === 'increase'
                    ? change.value > 0
                      ? 'text-success-600'
                      : 'text-error-600'
                    : change.value > 0
                    ? 'text-error-600'
                    : 'text-success-600'
                )}
              >
                {change.type === 'increase' ? '↗' : '↘'} {Math.abs(change.value)}%
              </span>
              {change.timeframe && (
                <span className="text-gray-500">vs {change.timeframe}</span>
              )}
            </div>
          )}
        </div>
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
