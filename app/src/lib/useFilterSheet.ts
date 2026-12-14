import { useEffect, useRef, useState } from 'react';

// Older Safari (iOS 12 to 15.3) has no dialog methods. Fall back to the open attribute.
function isOpen(dialog: HTMLDialogElement) { return dialog.hasAttribute('open'); }
function isModal(dialog: HTMLDialogElement) { try { return dialog.matches(':modal'); } catch { return false; } }
function showDialog(dialog: HTMLDialogElement) { if (typeof dialog.show === 'function') dialog.show(); else dialog.setAttribute('open', ''); }
function showModalDialog(dialog: HTMLDialogElement) { if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', ''); }
function closeDialog(dialog: HTMLDialogElement) { if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); }

export function useFilterSheet() {
  const [compactViewport, setCompactViewport] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersDialog = useRef<HTMLDialogElement>(null);
  const lastFocus = useRef<Element|null>(null);
  useEffect(() => {
    if (filtersOpen || !lastFocus.current) return;
    if (lastFocus.current instanceof HTMLElement) lastFocus.current.focus();
    lastFocus.current = null;
  }, [filtersOpen]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 700px)');
    const update = () => { setCompactViewport(media.matches); const open = filtersDialog.current; if (!media.matches && open && isOpen(open)) { closeDialog(open); setFiltersOpen(false); } };
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    media.addListener(update); // Safari 13 and older
    return () => media.removeListener(update);
  }, []);
  useEffect(() => {
    const dialog = filtersDialog.current;
    if (!dialog) return;
    if (!compactViewport) {
      if (isOpen(dialog) && isModal(dialog)) closeDialog(dialog);
      if (!isOpen(dialog)) showDialog(dialog);
      return;
    }
    if (!filtersOpen && isOpen(dialog)) closeDialog(dialog);
  }, [compactViewport, filtersOpen]);
  useEffect(() => {
    const dialog = filtersDialog.current;
    if (!dialog || !compactViewport || !filtersOpen || isModal(dialog)) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeFilters(); return; }
      if (event.key !== 'Tab') return;
      const fields = Array.from(dialog.querySelectorAll<HTMLElement>('button,a,input,select,textarea,[tabindex]:not([tabindex="-1"])')).filter(node => !node.hasAttribute('disabled') && node.offsetParent !== null);
      if (!fields.length) return;
      const first = fields[0], last = fields[fields.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [compactViewport, filtersOpen]);
  function closeFilters() { if (filtersDialog.current) closeDialog(filtersDialog.current); setFiltersOpen(false); }
  function openFilters() {
    const dialog = filtersDialog.current;
    if (!compactViewport || !dialog) return;
    lastFocus.current = document.activeElement;
    setFiltersOpen(true);
    if (!isOpen(dialog)) showModalDialog(dialog);
    dialog.querySelector<HTMLElement>('[data-filter-close]')?.focus();
  }
  return { compactViewport, filtersOpen, setFiltersOpen, filtersDialog, openFilters, closeFilters };
}
