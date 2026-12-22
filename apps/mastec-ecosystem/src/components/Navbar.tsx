'use client';

import React, { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { ThemeSelector } from './ThemeContext';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Products', href: '#products' },
  { label: 'Industries', href: '#industries' },
  { label: 'Ecosystem', href: '#ecosystem' },
  { label: 'About Us', href: '#why-mastec' },
  { label: 'Contact', href: '#contact' },
];

export function Navbar({
  loginHref = 'https://mastec.store/login',
}: {
  loginHref?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-white/80 backdrop-blur-xl transition-colors dark:bg-[#090D1B]/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <a href="#home" className="flex shrink-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mastec-logo.png"
            alt="MasTec Logo"
            className="h-8 w-auto object-contain sm:h-9"
          />
          <div>
            <div className="text-sm font-extrabold tracking-wider text-[var(--text-primary)]">
              MASTEC
            </div>
            <div className="hidden text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)] sm:block">
              SaaS Ecosystem
            </div>
          </div>
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-6 text-[13px] font-medium text-[var(--text-secondary)] lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-[var(--text-primary)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <ThemeSelector />
          <a
            href={loginHref}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
          >
            Login
          </a>
          <a
            href="#products"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5249F5] dark:bg-[#8B7CFF] dark:text-[#090D1B] dark:hover:bg-[#9F92FF]"
          >
            Get Started
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeSelector />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={open}
            className="inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-card)] p-2 text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated)]"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[var(--border-default)] bg-[var(--bg-card)] px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-1 text-sm font-medium text-[var(--text-secondary)]">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                {link.label}
              </a>
            ))}
            <div className="grid grid-cols-2 gap-2.5 pt-3">
              <a
                href={loginHref}
                onClick={() => setOpen(false)}
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2.5 text-center text-xs font-semibold text-[var(--text-primary)]"
              >
                Login
              </a>
              <a
                href="#products"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-[#635BFF] px-4 py-2.5 text-center text-xs font-semibold text-white dark:bg-[#8B7CFF] dark:text-[#090D1B]"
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
