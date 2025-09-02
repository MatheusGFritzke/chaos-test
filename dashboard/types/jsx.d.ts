/// <reference types="react" />

declare namespace JSX {
  interface IntrinsicElements {
    [elemName: string]: any;
  }
}

// Declare React module
declare module 'react' {
  export interface ChangeEvent<T = Element> {
    target: T;
  }
  
  export interface HTMLInputElement {
    value: string;
  }
  
  export interface HTMLSelectElement {
    value: string;
  }
  
  export type ComponentType<P = {}> = (props: P) => JSX.Element | null;
  export type ReactNode = JSX.Element | string | number | boolean | null | undefined;
  
  export function useState<T>(initialValue: T): [T, (value: T | ((prev: T) => T)) => void];
  export function useCallback<T extends (...args: any[]) => any>(callback: T, deps: any[]): T;
  
  // PropsWithChildren type
  export type PropsWithChildren<P = {}> = P & { children?: ReactNode };
}

declare module '*.tsx' {
  const content: any;
  export default content;
}

declare module '*.ts' {
  const content: any;
  export default content;
}

// Declare missing modules
declare module 'react-hot-toast' {
  export const toast: {
    success: (message: string) => void;
    error: (message: string) => void;
    loading: (message: string) => void;
    dismiss: () => void;
  };
  
  export const Toaster: React.ComponentType<{
    position?: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
    toastOptions?: {
      duration?: number;
      style?: Record<string, any>;
      success?: {
        duration?: number;
        iconTheme?: {
          primary: string;
          secondary: string;
        };
      };
      error?: {
        duration?: number;
        iconTheme?: {
          primary: string;
          secondary: string;
        };
      };
    };
  }>;
}

declare module 'swr' {
  function useSWR<T>(
    key: string,
    fetcher: () => Promise<T>,
    options?: { refreshInterval?: number }
  ): {
    data: T | undefined;
    error: Error | undefined;
    isLoading: boolean;
  };
  
  const SWRConfig: React.ComponentType<{
    fetcher: (url: string) => Promise<any>;
    refreshInterval?: number;
    revalidateOnFocus?: boolean;
    dedupingInterval?: number;
    errorRetryCount?: number;
    errorRetryInterval?: number;
    onError?: (error: unknown, key: string) => void;
    children?: any;
  }>;
  
  export { SWRConfig };
  export default useSWR;
}

declare module 'clsx' {
  export type ClassValue = string | number | boolean | undefined | null | Record<string, any>;
  export default function clsx(...inputs: ClassValue[]): string;
}

declare module 'axios' {
  export interface AxiosResponse<T = any> {
    data: T;
    status: number;
    statusText: string;
    headers: any;
  }
  
  export interface AxiosInstance {
    get<T = any>(url: string, config?: any): Promise<AxiosResponse<T>>;
    post<T = any>(url: string, data?: any, config?: any): Promise<AxiosResponse<T>>;
    delete<T = any>(url: string, config?: any): Promise<AxiosResponse<T>>;
  }
  
  export function create(config: any): AxiosInstance;
  export default axios;
}

declare const process: {
  env: {
    NEXT_PUBLIC_ORDERS_API_URL?: string;
    NEXT_PUBLIC_CHAOS_CONTROLLER_URL?: string;
    NEXT_PUBLIC_INVENTORY_API_URL?: string;
    NEXT_PUBLIC_PAYMENTS_API_URL?: string;
  };
};

declare module 'next' {
  export interface Metadata {
    title?: string;
    description?: string;
    keywords?: string[];
  }
}

declare module 'next/font/google' {
  export interface FontOptions {
    subsets?: string[];
  }
  
  export function Inter(options: FontOptions): {
    className: string;
    style: { fontFamily: string };
  };
}

declare module '@heroicons/react/24/outline' {
  export const BoltIcon: React.ComponentType<{ className?: string }>;
  export const PlayIcon: React.ComponentType<{ className?: string }>;
  export const StopIcon: React.ComponentType<{ className?: string }>;
  export const ExclamationTriangleIcon: React.ComponentType<{ className?: string }>;
  export const ChartBarIcon: React.ComponentType<{ className?: string }>;
  export const CpuChipIcon: React.ComponentType<{ className?: string }>;
  export const ServerIcon: React.ComponentType<{ className?: string }>;
  export const ShoppingCartIcon: React.ComponentType<{ className?: string }>;
  export const CreditCardIcon: React.ComponentType<{ className?: string }>;
  export const CubeIcon: React.ComponentType<{ className?: string }>;
  export const ClockIcon: React.ComponentType<{ className?: string }>;
}

declare module '@heroicons/react/24/solid' {
  export const CheckCircleIcon: React.ComponentType<{ className?: string }>;
  export const ExclamationTriangleIcon: React.ComponentType<{ className?: string }>;
  export const XCircleIcon: React.ComponentType<{ className?: string }>;
  export const ClockIcon: React.ComponentType<{ className?: string }>;
  export const ChartBarIcon: React.ComponentType<{ className?: string }>;
  export const FireIcon: React.ComponentType<{ className?: string }>;
}
