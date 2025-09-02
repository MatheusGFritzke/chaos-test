'use client';

import { SWRConfig } from 'swr';
import { Toaster } from 'react-hot-toast';
import { fetcher } from '@/lib/api';

export function Providers(props: { children: any }) {
  const { children } = props;
  return (
    <SWRConfig
      fetcher={fetcher}
      refreshInterval={5000}
      revalidateOnFocus={false}
      dedupingInterval={2000}
      errorRetryCount={3}
      errorRetryInterval={5000}
      onError={(error: unknown, key: string) => {
        console.error('SWR Error:', error, 'Key:', key);
      }}
    >
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#10b981',
              secondary: '#fff',
            },
          },
          error: {
            duration: 5000,
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
    </SWRConfig>
  );
}
