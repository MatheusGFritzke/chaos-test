import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/Providers'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Chaos Engineering Dashboard',
  description: 'Monitor and control chaos experiments in your microservices',
  keywords: ['chaos engineering', 'microservices', 'resilience', 'monitoring'],
}

export default function RootLayout({
  children,
}: {
  children: any
}) {
  return (
    <html lang="en" className="h-full">
      <body className={`${inter.className} h-full`}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
