'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { QuotationEditor } from '@/components/QuotationEditor';

export default function QuotationDetailPage() {
  const params = useParams<{ id: string }>();
  return <QuotationEditor quotationId={params.id} />;
}
