'use client';

import React, { useState } from 'react';
import { Mail, MapPin, Phone, X } from 'lucide-react';

export function Footer({
  demoHref = '/demo',
}: {
  demoHref?: string;
}) {
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  return (
    <footer
      id="contact"
      className="scroll-mt-20 border-t border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
    >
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
              <div className="text-sm font-extrabold tracking-wider text-[var(--text-primary)]">
                MASTEC
              </div>
              <div className="text-[11px] font-medium text-[#635BFF] dark:text-[#8B7CFF]">
                One SaaS Platform. Multiple Independent ERPs.
              </div>
            </div>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
            MasTec builds dedicated, industry-specific ERP applications under one unified cloud
            SaaS ecosystem so every business vertical runs with clarity and financial control.
          </p>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Navigation
          </div>
          <ul className="space-y-1.5 text-[var(--text-muted)]">
            <li><a href="#why-mastec" className="hover:text-[var(--text-primary)]">About Us</a></li>
            <li><a href="#products" className="hover:text-[var(--text-primary)]">Products</a></li>
            <li><a href="#industries" className="hover:text-[var(--text-primary)]">Industries</a></li>
            <li><a href="#ecosystem" className="hover:text-[var(--text-primary)]">Ecosystem</a></li>
            <li>
              <a href={demoHref} className="hover:text-[var(--text-primary)]">
                Explore BuildTrack ERP
              </a>
            </li>
          </ul>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Contact &amp; Legal
          </div>
          <div className="space-y-1.5 text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#635BFF] dark:text-[#8B7CFF]" />
              <a href="mailto:mastec.bkl@gmail.com" className="hover:text-[var(--text-primary)]">
                mastec.bkl@gmail.com
              </a>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#635BFF] dark:text-[#8B7CFF]" />
              <a href="tel:+919311004411" className="hover:text-[var(--text-primary)]">
                +91 93110 04411
              </a>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#635BFF] dark:text-[#8B7CFF]" />
              <span>Bhatkal, Karnataka • India</span>
            </div>
          </div>
          <div className="flex gap-4 pt-2 text-[var(--text-muted)]">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-[var(--text-primary)]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-[var(--text-primary)]"
            >
              Terms &amp; Conditions
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--border-default)] py-4 text-center text-xs text-[var(--text-muted)]">
        © 2026 MasTec Business Management Ecosystem. All rights reserved.
      </div>

      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-6 text-[var(--text-primary)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h3 className="text-base font-bold">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close modal"
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {legalModal === 'privacy' ? (
                <>
                  <p>
                    Mas-Tec Construction &amp; Developers (&ldquo;MasTec&rdquo;) collects inquiry and
                    onboarding details solely to schedule ERP walkthroughs and provision
                    authorized tenant workspaces.
                  </p>
                  <p>
                    All tenant operational, financial, and inventory data across the MasTec
                    Business Management Ecosystem is strictly isolated per company ID and never
                    shared across tenants.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Access to any MasTec ERP product requires an authorized subscription workspace
                    and adherence to multi-tenant role-based security policies.
                  </p>
                  <p>
                    Upcoming ERP applications listed in the MasTec Ecosystem are in phased
                    development and carry no service-level availability until officially released.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
