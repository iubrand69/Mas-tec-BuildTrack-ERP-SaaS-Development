import type { MetadataRoute } from 'next';

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://mastec.store').replace(/\/+$/, '');

const ROUTES = [
  '/',
  '/customers',
  '/projects',
  '/renovation',
  '/site-financials',
  '/site-materials',
  '/calculator',
  '/material-specs',
  '/interior-specs',
  '/quotations',
  '/quotations/new',
  '/quotations/list',
  '/quotations/templates',
  '/quotations/terms',
  '/quotations/reports',
  '/labour',
  '/labour/weekly-report',
  '/procurement',
  '/supplier-balances',
  '/inventory',
  '/services',
  '/technicians',
  '/maintenance',
  '/service-invoices',
  '/accounting',
  '/company',
  '/settings',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return ROUTES.map((route) => ({
    url: `${BASE_URL}${route === '/' ? '' : route}`,
    lastModified,
    changeFrequency: route === '/' ? 'daily' : 'weekly',
    priority: route === '/' ? 1.0 : 0.8,
  }));
}
