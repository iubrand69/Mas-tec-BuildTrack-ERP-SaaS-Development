'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { QuotationEditor } from '@/components/QuotationEditor';

function NewQuotationInner() {
  const params = useSearchParams();
  const mode = params.get('mode') === 'ESTIMATE' ? 'ESTIMATE' : 'QUOTATION';
  const templateId = params.get('templateId') || undefined;
  const turnkey = params.get('turnkey') === '1';
  return <QuotationEditor initialMode={mode} initialTemplateId={templateId} initialTurnkey={turnkey} />;
}

export default function NewQuotationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading editor...</div>}>
      <NewQuotationInner />
    </Suspense>
  );
}
