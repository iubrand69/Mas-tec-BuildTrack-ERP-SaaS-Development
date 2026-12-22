'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';

export function Footer() {
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  return (
    <footer id="contact" className="border-t border-slate-800 bg-navy text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/mastec-logo.png"
              alt="MasTec Logo"
              className="h-9 w-auto object-contain"
            />
            <div>
              <div className="text-sm font-extrabold tracking-wider text-white">MASTEC</div>
              <div className="text-[11px] font-medium text-gold">
                One SaaS Platform. Multiple Independent ERPs.
              </div>
            </div>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-slate-400">
            MasTec builds dedicated, industry-specific ERP applications under one unified cloud
            SaaS ecosystem so every business vertical runs with clarity and financial control.
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="font-bold uppercase tracking-wider text-white">Navigation</div>
          <ul className="space-y-1.5 text-slate-400">
            <li><a href="#why-mastec" className="hover:text-white">About Us</a></li>
            <li><a href="#products" className="hover:text-white">ERP Products</a></li>
            <li><a href="#industries" className="hover:text-white">Industries</a></li>
            <li><a href="#how-it-works" className="hover:text-white">How It Works</a></li>
            <li>
              <a href="https://mastec.store/demo" className="hover:text-white">
                Explore BuildTrack ERP
              </a>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="font-bold uppercase tracking-wider text-white">Contact &amp; Legal</div>
          <div className="space-y-1 text-slate-400">
            <div>Email: [Placeholder — Add Verified Email]</div>
            <div>Phone: [Placeholder — Add Verified Phone]</div>
            <div>Office: [Placeholder — Add Verified Address]</div>
          </div>
          <div className="flex gap-4 pt-2 text-slate-400">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-white"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-white"
            >
              Terms &amp; Conditions
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-500">
        © 2026 MasTec Business Management Ecosystem. All rights reserved.
      </div>

      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/70 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-navy shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close modal"
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
              {legalModal === 'privacy' ? (
                <p>
                  MasTec protects tenant business data with strict workspace isolation. Full legal
                  policy text will be published here once finalized by the organization.
                </p>
              ) : (
                <p>
                  Access to each independent MasTec ERP product is governed by its applicable
                  subscription plan, administrator approval, and service terms.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
