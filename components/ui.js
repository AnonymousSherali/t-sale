import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useId, useRef } from 'react';
import Icon from '@/components/icons';

const BUTTON_STYLES = {
  primary: 'bg-cobalt-700 text-white hover:bg-cobalt-800',
  secondary: 'border border-slate-400 bg-white text-ink hover:bg-slate-50',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  quiet: 'text-cobalt-700 hover:bg-cobalt-50',
  quietDanger: 'text-red-700 hover:bg-red-50',
};

function buttonClass(variant, className) {
  return `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]} ${className}`;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({ variant = 'primary', className = '', ...props }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}

/** The page heading, its browser tab title and its actions. */
export function PageHeader({ title, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <Head>
        <title>{`${title} | T-Sale`}</title>
      </Head>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

/** A label tied to its control. `children` receives the id and aria props. */
export function Field({ label, hint, error, required, className = '', children }) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {required && <span className="text-red-700"> *</span>}
      </label>
      {children({
        id,
        required,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${error ? 'text-red-700' : 'text-slate-600'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export function ErrorMessage({ children, onRetry }) {
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
    >
      <span>{children}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-semibold underline">
          Qayta urinish
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-600">{children}</div>}
    </div>
  );
}

export function Skeleton({ rows = 5, className = 'h-14' }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Yuklanmoqda</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`animate-pulse rounded-md bg-slate-200/70 ${className}`} />
      ))}
    </div>
  );
}

/**
 * A native modal dialog: the browser keeps focus inside it, closes it on Escape
 * and returns focus to the button that opened it.
 */
export function Modal({ open, onClose, title, footer, wide = false, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Escape goes through onClose so React state stays in charge. A file
        // input's own cancel event bubbles up here and must not close us.
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={`w-[calc(100%-2rem)] rounded-lg p-0 text-ink shadow-xl backdrop:bg-cobalt-900/50 ${wide ? 'max-w-2xl' : 'max-w-md'}`}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-start justify-between gap-4 px-5 pt-5">
            <h2 id={titleId} className="text-lg font-bold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Yopish"
              className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-3">{children}</div>
          <div className="flex flex-wrap justify-end gap-2 px-5 pb-5 pt-2">{footer}</div>
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>Bekor qilish</Button>
          <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-slate-700">{message}</p>
    </Modal>
  );
}

export function Pagination({ page, limit, total, onChange }) {
  const pages = Math.ceil(total / limit);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Sahifalar" className="mt-4 flex items-center justify-between gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Oldingi
      </Button>
      <span className="text-center text-sm tabular-nums text-slate-700">
        {(page - 1) * limit + 1}–{Math.min(page * limit, total)}, jami {total}
      </span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Keyingi
      </Button>
    </nav>
  );
}

export function SearchInput({ value, onChange, label }) {
  return (
    <div className="relative">
      <Icon name="search" className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-slate-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={label}
        className="field !pl-10"
      />
    </div>
  );
}

export function StockBadge({ stock = 0, threshold }) {
  const style =
    stock <= 0
      ? 'bg-red-100 text-red-900'
      : stock < threshold
        ? 'bg-amber-100 text-amber-900'
        : 'text-ink';
  return (
    <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-sm font-medium tabular-nums ${style}`}>
      {stock <= 0 ? 'Tugagan' : `${stock} dona`}
    </span>
  );
}
