'use client';

import React, { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Our Ecosystem', href: '#ecosystem' },
  { label: 'ERP Products', href: '#products' },
  { label: 'Industries', href: '#industries' },
  { label: 'About Us', href: '#why-mastec' },
  { label: 'Contact', href: '#contact' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <a href="#home" className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mastec-logo.png"
            alt="MasTec Logo"
            className="h-9 w-auto object-contain"
          />
          <div>
            <div className="text-sm font-extrabold tracking-wide text-navy">MASTEC</div>
            <div className="hidden text-[10px] font-semibold uppercase tracking-widest text-slate-500 sm:block">
              Business Management Ecosystem
            </div>
          </div>
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition hover:text-navy"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <a
            href="https://mastec.store/login"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy transition hover:bg-slate-50"
          >
            Login
          </a>
          <a
            href="#products"
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-navy-secondary"
          >
            Get Started
            <ArrowRight className="h-3.5 w-3.5 text-gold" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          aria-expanded={open}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-navy hover:bg-slate-50 lg:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-2.5 text-sm font-medium text-slate-700">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="py-1 hover:text-navy"
              >
                {link.label}
              </a>
            ))}
            <div className="flex flex-col gap-2 pt-3">
              <a
                href="https://mastec.store/login"
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-center text-xs font-semibold text-navy"
              >
                Login
              </a>
              <a
                href="#products"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-navy px-4 py-2.5 text-center text-xs font-bold text-white"
              >
                Get Started
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
