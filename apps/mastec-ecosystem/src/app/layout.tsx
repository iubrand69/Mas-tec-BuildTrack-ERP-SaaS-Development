import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '../components/ThemeContext';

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

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('mastec_theme');if(p!=='light'&&p!=='dark'&&p!=='system'){p='system';}var sys=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var r=p==='system'?sys:p;var d=document.documentElement;d.classList.toggle('dark',r==='dark');d.dataset.themeMode=p;d.dataset.resolvedTheme=r;d.style.colorScheme=r;}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="darkreader-lock" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
