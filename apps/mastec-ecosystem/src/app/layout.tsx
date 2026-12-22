import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MasTec Business Management Ecosystem | One SaaS Platform. Multiple Independent ERPs.',
  description:
    'MasTec is a unified SaaS ecosystem offering independent, industry-specific ERP applications starting with MasTec BuildTrack ERP for construction management.',
  keywords: [
    'MasTec',
    'MasTec Ecosystem',
    'BuildTrack ERP',
    'Construction ERP',
    'Industry Specific ERP',
    'Multi-Tenant SaaS',
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
