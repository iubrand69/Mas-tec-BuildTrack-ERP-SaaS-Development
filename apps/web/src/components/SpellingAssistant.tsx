'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, SpellCheck2, Undo2, X } from 'lucide-react';
import {
  applyAllSpellingFixes,
  applyConfidentTypoFixes,
  applySpellingFix,
  findSpellingIssues,
  SpellingIssue,
} from '@/lib/spellcheck';

const STORAGE_KEY = 'mastec_spellcheck_enabled';
const AUTOFIX_STORAGE_KEY = 'mastec_spellcheck_autofix';

function isEligibleTextControl(el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) {
    return !el.readOnly && !el.disabled;
  }
  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase();
    if (!['text', 'search', ''].includes(type)) return false;
    if (el.readOnly || el.disabled) return false;
    const hint = `${el.placeholder || ''} ${el.name || ''} ${el.id || ''} ${el.className || ''}`.toLowerCase();
    // Skip short code/SKU/tax/ID inputs where uppercase codes/abbreviations are expected
    if (
      hint.includes('sku') ||
      hint.includes('gstin') ||
      hint.includes('ifsc') ||
      hint.includes('pan ') ||
      hint.includes('upi') ||
      hint.includes('password') ||
      el.classList.contains('uppercase')
    ) {
      return false;
    }
    return true;
  }
  return false;
}

function shouldAutoFixField(el: HTMLInputElement | HTMLTextAreaElement): boolean {
  if (el instanceof HTMLInputElement && (el.type || '').toLowerCase() === 'search') {
    return false;
  }
  const hint = `${el.placeholder || ''} ${el.name || ''} ${el.id || ''}`.toLowerCase();
  // Avoid auto-changing proper person/city/company names without user click
  if (
    hint.includes('customer / society') ||
    hint.includes('client name') ||
    hint.includes('contact person') ||
    hint.includes('supplier name') ||
    hint.includes('city') ||
    hint.includes('brand name') ||
    hint.includes('manufacturer') ||
    hint.includes('filter') ||
    hint.includes('search')
  ) {
    return false;
  }
  return true;
}

function setReactInputValue(el: HTMLInputElement | HTMLTextAreaElement, nextValue: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor && typeof descriptor.set === 'function') {
    descriptor.set.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function SpellingAssistantButton() {
  const [enabled, setEnabled] = useState(true);
  const [autoFix, setAutoFix] = useState(true);
  const [padOpen, setPadOpen] = useState(false);
  const [padText, setPadText] = useState('');
  const [padNotice, setPadNotice] = useState<string | null>(null);

  const activeElRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressAutoFixRef = useRef(false);
  const [issues, setIssues] = useState<SpellingIssue[]>([]);
  const [dismissedVal, setDismissedVal] = useState<string>('');
  const [autoFixedToast, setAutoFixedToast] = useState<{
    el: HTMLInputElement | HTMLTextAreaElement;
    before: string;
    after: string;
    summary: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'false') setEnabled(false);
      const savedAuto = localStorage.getItem(AUTOFIX_STORAGE_KEY);
      if (savedAuto === 'false') setAutoFix(false);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleEnabled = () => {
    const next = !enabled;
    setEnabled(next);
    if (!next) {
      setIssues([]);
      setAutoFixedToast(null);
    }
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  };

  const toggleAutoFix = () => {
    const next = !autoFix;
    setAutoFix(next);
    try {
      localStorage.setItem(AUTOFIX_STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
  };

  const showAutoToast = useCallback(
    (el: HTMLInputElement | HTMLTextAreaElement, before: string, after: string, fixes: SpellingIssue[]) => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      const summary = fixes.map((f) => `${f.word} → ${f.suggestion}`).join(', ');
      setAutoFixedToast({ el, before, after, summary });
      undoTimerRef.current = setTimeout(() => {
        setAutoFixedToast(null);
      }, 4500);
    },
    [],
  );

  const evaluateTarget = useCallback(
    (target: HTMLInputElement | HTMLTextAreaElement | null) => {
      if (!enabled || !target || !document.body.contains(target)) {
        setIssues([]);
        return;
      }
      if (!target.spellcheck) {
        target.spellcheck = true;
        target.lang = 'en';
      }
      const val = target.value || '';
      if (val === dismissedVal) {
        setIssues([]);
        return;
      }
      const found = findSpellingIssues(val);
      setIssues(found.slice(0, 4));
    },
    [enabled, dismissedVal],
  );

  useEffect(() => {
    if (!enabled) {
      setIssues([]);
      return;
    }

    const onFocusOrInput = (e: Event) => {
      const target = e.target;
      if (!isEligibleTextControl(target)) {
        if (e.type === 'focusin') {
          activeElRef.current = null;
          setIssues([]);
        }
        return;
      }
      activeElRef.current = target;
      if (e.type === 'input' && suppressAutoFixRef.current) {
        return;
      }
      if (e.type === 'input') setDismissedVal('');

      // Auto-correct completed word when space/punctuation is typed at caret end
      if (e.type === 'input' && autoFix && shouldAutoFixField(target)) {
        const val = target.value || '';
        const caret = target.selectionStart ?? val.length;
        if (caret > 0 && /[\s.,;:!?)]/.test(val[caret - 1])) {
          const { fixedText, fixes } = applyConfidentTypoFixes(val, caret);
          if (fixes.length > 0 && fixedText !== val) {
            const delta = fixedText.length - val.length;
            setReactInputValue(target, fixedText);
            try {
              target.setSelectionRange(caret + delta, caret + delta);
            } catch {
              // ignore selection errors
            }
            showAutoToast(target, val, fixedText, fixes);
            evaluateTarget(target);
            return;
          }
        }
      }

      evaluateTarget(target);
    };

    const onFocusOut = (e: Event) => {
      if (!autoFix) return;
      const target = e.target;
      if (!isEligibleTextControl(target) || !shouldAutoFixField(target)) return;
      const val = target.value || '';
      if (!val.trim()) return;
      const { fixedText, fixes } = applyConfidentTypoFixes(val);
      if (fixes.length > 0 && fixedText !== val) {
        setReactInputValue(target, fixedText);
        showAutoToast(target, val, fixedText, fixes);
        if (activeElRef.current === target) {
          evaluateTarget(target);
        }
      }
    };

    document.addEventListener('focusin', onFocusOrInput, true);
    document.addEventListener('input', onFocusOrInput, true);
    document.addEventListener('focusout', onFocusOut, true);
    return () => {
      document.removeEventListener('focusin', onFocusOrInput, true);
      document.removeEventListener('input', onFocusOrInput, true);
      document.removeEventListener('focusout', onFocusOut, true);
    };
  }, [enabled, autoFix, evaluateTarget, showAutoToast]);

  const handleFixSingle = (issue: SpellingIssue) => {
    const el = activeElRef.current;
    if (!el) return;
    const next = applySpellingFix(el.value, issue);
    setReactInputValue(el, next);
    evaluateTarget(el);
    el.focus();
  };

  const handleFixAllActive = () => {
    const el = activeElRef.current;
    if (!el) return;
    const { fixedText } = applyAllSpellingFixes(el.value);
    setReactInputValue(el, fixedText);
    evaluateTarget(el);
    el.focus();
  };

  const handleUndoAutoFix = () => {
    if (!autoFixedToast) return;
    const { el, before } = autoFixedToast;
    if (document.body.contains(el)) {
      suppressAutoFixRef.current = true;
      setDismissedVal(before);
      setReactInputValue(el, before);
      el.focus();
      setTimeout(() => {
        suppressAutoFixRef.current = false;
      }, 0);
    }
    setAutoFixedToast(null);
  };

  const padIssues = findSpellingIssues(padText);

  return (
    <>
      <button
        type="button"
        onClick={() => setPadOpen((v) => !v)}
        title="Construction & English Spelling Checker"
        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 print:hidden ${
          enabled
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
        }`}
      >
        <SpellCheck2
          className={`h-3.5 w-3.5 ${
            enabled ? 'text-emerald-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        />
        <span className="hidden sm:inline">{enabled && autoFix ? 'Auto Spell' : 'Spell Check'}</span>
        {issues.length > 0 && (
          <span className="ml-0.5 rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
            {issues.length}
          </span>
        )}
      </button>

      {/* Quick Spell Checker Pad Modal/Popover */}
      {padOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <SpellCheck2 className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Construction &amp; English Spelling Checker
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPadOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/70">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    Spelling Checker
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Checks construction &amp; English words in text inputs across the ERP.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={toggleEnabled}
                  className={`rounded-lg px-3 py-1 font-bold ${
                    enabled
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {enabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/70">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    Auto-Correct While Typing (Space / Leave Field)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Automatically fixes clear spelling mistakes as soon as you finish a word.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!enabled}
                  onClick={toggleAutoFix}
                  className={`rounded-lg px-3 py-1 font-bold disabled:opacity-50 ${
                    enabled && autoFix
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {autoFix ? 'AUTO ON' : 'OFF'}
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-200">
                Check or Correct Paragraph / Description / Material Name:
              </label>
              <textarea
                rows={4}
                spellCheck
                value={padText}
                onChange={(e) => {
                  const val = e.target.value;
                  if (enabled && autoFix && val.length > 0 && /[\s.,;:!?)]/.test(val[val.length - 1])) {
                    const { fixedText, fixes } = applyConfidentTypoFixes(val, val.length);
                    if (fixes.length > 0 && fixedText !== val) {
                      setPadText(fixedText);
                      setPadNotice(`Auto-fixed: ${fixes.map((f) => `${f.word} → ${f.suggestion}`).join(', ')}`);
                      return;
                    }
                  }
                  setPadText(val);
                  setPadNotice(null);
                }}
                placeholder="Type or paste text to auto-check spelling (e.g. 'Plasterng & watrproofing matarial ')..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {padText.trim()
                    ? padIssues.length === 0
                      ? '✓ No construction or English spelling issues detected.'
                      : `${padIssues.length} spelling issue(s) found.`
                    : 'Built-in English + Construction dictionary active.'}
                </span>
                <div className="flex gap-2">
                  {padIssues.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const { fixedText, count } = applyAllSpellingFixes(padText);
                        setPadText(fixedText);
                        setPadNotice(`Fixed ${count} spelling issue(s).`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" /> Fix All ({padIssues.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      if (!padText) return;
                      try {
                        await navigator.clipboard.writeText(padText);
                        setPadNotice('Copied corrected text.');
                      } catch {
                        setPadNotice('Ready to copy from box above.');
                      }
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Copy Text
                  </button>
                </div>
              </div>

              {padIssues.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {padIssues.map((iss, idx) => (
                    <button
                      key={`${iss.index}-${idx}`}
                      type="button"
                      onClick={() => setPadText((prev) => applySpellingFix(prev, iss))}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100"
                    >
                      <span className="line-through opacity-70">{iss.word}</span>
                      <span>→</span>
                      <span className="font-bold text-emerald-800">{iss.suggestion}</span>
                    </button>
                  ))}
                </div>
              )}

              {padNotice && (
                <div className="text-[11px] font-semibold text-emerald-700">{padNotice}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Brief Auto-Fixed Confirmation Toast with Undo */}
      {enabled && autoFixedToast && !padOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 right-4 z-40 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950 shadow-lg dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100 print:hidden"
        >
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          <span>
            Auto-corrected: <strong>{autoFixedToast.summary}</strong>
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleUndoAutoFix}
            className="inline-flex items-center gap-1 rounded border border-emerald-400 bg-white px-2 py-0.5 font-bold text-emerald-900 hover:bg-emerald-100 dark:bg-slate-900 dark:text-emerald-200"
          >
            <Undo2 className="h-3 w-3" /> Undo
          </button>
        </div>
      )}

      {/* Floating Non-Intrusive Typo Suggestion Bar for Active Input */}
      {enabled && issues.length > 0 && !padOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-40 flex max-w-md flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-white px-3.5 py-2.5 text-xs shadow-xl dark:border-amber-600/60 dark:bg-slate-900 print:hidden"
        >
          <span className="inline-flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300">
            <SpellCheck2 className="h-3.5 w-3.5" /> Spelling:
          </span>
          {issues.map((iss, idx) => (
            <button
              key={`${iss.index}-${idx}`}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleFixSingle(iss)}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200"
            >
              <span className="line-through text-red-600 dark:text-red-400">{iss.word}</span>
              <span>→</span>
              <span className="font-bold">{iss.suggestion}</span>
            </button>
          ))}
          {issues.length > 1 && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleFixAllActive}
              className="rounded-lg bg-slate-950 px-2 py-0.5 font-bold text-white hover:bg-slate-800 dark:bg-amber-500 dark:text-slate-950"
            >
              Fix All
            </button>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (activeElRef.current) setDismissedVal(activeElRef.current.value || '');
              setIssues([]);
            }}
            aria-label="Dismiss spelling suggestions"
            className="ml-1 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
