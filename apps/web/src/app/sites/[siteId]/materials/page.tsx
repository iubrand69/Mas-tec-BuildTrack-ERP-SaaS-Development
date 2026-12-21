'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { SiteMaterialsWorkspace } from '@/components/SiteMaterialsWorkspace';

export default function SiteDedicatedMaterialsPage() {
  const params = useParams<{ siteId: string }>();
  return <SiteMaterialsWorkspace initialSiteId={params.siteId} />;
}
