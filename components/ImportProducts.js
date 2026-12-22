import { useState } from 'react';
import toast from 'react-hot-toast';
import FileDrop from '@/components/FileDrop';
import { Button, ErrorMessage, Modal } from '@/components/ui';
import { api } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import useShopSettings from '@/lib/useShopSettings';

function send(file, dryRun) {
  const body = new FormData();
  body.append('file', file);
  if (dryRun) body.append('dryRun', 'true');
  return api('/api/products/import', { method: 'POST', body });
}

function RowNotes({ title, rows, className }) {
  if (rows.length === 0) return null;
  return (
    <section className={`rounded-md px-3 py-2 text-sm ${className}`}>
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-1 max-h-36 space-y-1 overflow-y-auto">
        {rows.map((row, i) => (
          <li key={i}>{row.rowNumber}-qator: {row.text}</li>
        ))}
      </ul>
    </section>
  );
}

function Report({ report, currency }) {
  return (
    <div className="space-y-3">
      <p>
        <strong>{report.validCount} ta</strong> mahsulot qo'shiladi
        {report.invalid.length > 0 && <>, <strong>{report.invalid.length} ta</strong> qator o'tkazib yuboriladi</>}.
      </p>
      <RowNotes
        title="Xato qatorlar"
        rows={report.invalid.map((r) => ({ rowNumber: r.rowNumber, text: r.errors.join('; ') }))}
        className="bg-red-50 text-red-900"
      />
      <RowNotes
        title="Qo'shiladi, lekin tekshirib ko'ring"
        rows={report.warnings.map((w) => ({ rowNumber: w.rowNumber, text: w.message }))}
        className="bg-amber-50 text-amber-900"
      />
      {report.unknownHeaders.length > 0 && (
        <p className="text-sm text-slate-700">Bu ustunlar o'qilmadi: {report.unknownHeaders.join(', ')}</p>
      )}
      {report.preview.length > 0 && (
        <section className="text-sm">
          <h3 className="font-semibold">Birinchi {report.preview.length} tasi</h3>
          <ul className="divide-y divide-slate-200">
            {report.preview.map((p, i) => (
              <li key={i} className="flex justify-between gap-4 py-2">
                <span>{p.title}</span>
                <span className="shrink-0 tabular-nums">{formatMoney(p.price, currency)}, {p.stock} dona</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The file is checked first and nothing is saved until the user confirms. */
export default function ImportProducts({ open, onClose, onImported }) {
  const { currency } = useShopSettings();
  const [file, setFile] = useState(null);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function reset() {
    setFile(null);
    setReport(null);
    setError('');
  }

  function close() {
    if (busy) return;
    reset();
    onClose();
  }

  async function check([selected]) {
    if (!selected) return setError('Faqat .xlsx yoki .csv fayl, 5MB gacha');
    reset();
    setBusy(true);
    try {
      setReport((await send(selected, true)).data);
      setFile(selected);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      const { data } = await send(file, false);
      toast[data.failedCount > 0 ? 'error' : 'success'](data.message);
      onImported();
      reset();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      wide
      title="Excel'dan import"
      footer={
        <>
          {report && <Button variant="secondary" onClick={reset} disabled={busy}>Boshqa fayl</Button>}
          <Button onClick={confirm} disabled={!report?.validCount || busy}>
            {busy ? 'Kuting' : report ? `${report.validCount} ta mahsulotni qo'shish` : "Mahsulotlarni qo'shish"}
          </Button>
        </>
      }
    >
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {report ? (
        <Report report={report} currency={currency} />
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-700">
            Birinchi qatorda ustun nomlari turadi. Nomi va Narxi shart; Kategoriya, Tavsif, Miqdor, SKU va Rasmlar ixtiyoriy.{' '}
            <a href="/api/products/import" download className="font-semibold text-cobalt-700 underline">Namuna faylni yuklab olish</a>
          </p>
          <FileDrop
            label="Fayl tanlash"
            busyLabel="Fayl tekshirilmoqda"
            hint="Yoki faylni shu yerga tashlang. .xlsx yoki .csv, 5MB va 2000 qatorgacha."
            busy={busy}
            multiple={false}
            maxSize={5 * 1024 * 1024}
            accept={{
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
              'text/csv': ['.csv'],
            }}
            onDrop={check}
          />
        </>
      )}
    </Modal>
  );
}
