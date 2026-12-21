import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeContext';
import { AuthProvider } from '@/components/AuthContext';
import { AppShell } from '@/components/AppShell';
import { WebMcpProvider } from '@/components/WebMcpProvider';

export const metadata: Metadata = {
  title: 'MasTec — Construction Management ERP',
  description:
    'Multi-tenant Construction Management ERP for Projects, Sites, Labour & Wages, Procurement, Inventory, and Double-Entry GST Accounting',
};

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('mastec_theme');if(p!=='light'&&p!=='dark'&&p!=='system'){p='system';}var sys=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var r=p==='system'?sys:p;var d=document.documentElement;d.classList.toggle('dark',r==='dark');d.dataset.themeMode=p;d.dataset.resolvedTheme=r;d.style.colorScheme=r;}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="darkreader-lock" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body spellCheck={true} className="min-h-screen antialiased">
        <ThemeProvider>
          <AuthProvider>
            <WebMcpProvider />
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
