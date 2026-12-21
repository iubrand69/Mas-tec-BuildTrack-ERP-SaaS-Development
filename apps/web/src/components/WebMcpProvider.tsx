'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool?: (tool: ModelContextTool) => void;
    unregisterTool?: (name: string) => void;
  };
}

const ALLOWED_MODULES: Record<string, string> = {
  dashboard: '/',
  customers: '/customers',
  projects: '/projects',
  renovation: '/renovation',
  'site-financials': '/site-financials',
  'site-materials': '/site-materials',
  calculator: '/calculator',
  'material-specs': '/material-specs',
  'interior-specs': '/interior-specs',
  quotations: '/quotations',
  labour: '/labour',
  procurement: '/procurement',
  inventory: '/inventory',
  services: '/services',
  accounting: '/accounting',
};

export function WebMcpProvider() {
  const router = useRouter();

  useEffect(() => {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithModelContext) : null;
    const mc = nav?.modelContext;
    if (!mc || typeof mc.registerTool !== 'function') {
      return;
    }

    const registeredNames: string[] = [];

    try {
      mc.registerTool({
        name: 'get_erp_overview',
        description:
          'Returns MasTec BuildTrack ERP capabilities, available modules, and current page route.',
        inputSchema: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
        execute: async () => ({
          application: 'MasTec BuildTrack ERP',
          currentPath: typeof window !== 'undefined' ? window.location.pathname : '/',
          modules: Object.keys(ALLOWED_MODULES),
        }),
      });
      registeredNames.push('get_erp_overview');

      mc.registerTool({
        name: 'navigate_erp_module',
        description: 'Navigates the browser to one of the MasTec BuildTrack ERP modules.',
        inputSchema: {
          type: 'object',
          properties: {
            module: {
              type: 'string',
              enum: Object.keys(ALLOWED_MODULES),
              description: 'The ERP module key to open.',
            },
          },
          required: ['module'],
          additionalProperties: false,
        },
        execute: async (args) => {
          const key = String(args?.module || '').toLowerCase();
          const target = ALLOWED_MODULES[key];
          if (!target) {
            return { ok: false, error: `Unknown module: ${key}` };
          }
          router.push(target);
          return { ok: true, navigatedTo: target };
        },
      });
      registeredNames.push('navigate_erp_module');
    } catch {
      // Ignore if browser modelContext rejects duplicate registrations during HMR
    }

    return () => {
      if (typeof mc.unregisterTool === 'function') {
        for (const name of registeredNames) {
          try {
            mc.unregisterTool(name);
          } catch {
            // Ignore cleanup errors
          }
        }
      }
    };
  }, [router]);

  return null;
}
