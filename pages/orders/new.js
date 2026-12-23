import { useRouter } from 'next/router';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import Icon from '@/components/icons';
import { Button, ButtonLink, EmptyState, ErrorMessage, Field, PageHeader } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import useShopSettings from '@/lib/useShopSettings';

const EMPTY_CUSTOMER = { customerName: '', customerPhone: '', customerEmail: '', customerAddress: '', notes: '' };

export default function NewOrder() {
  const router = useRouter();
  const { currency } = useShopSettings();
  const { data, error: loadError, reload } = useApi('/api/products', { view: 'options' });
  const products = data?.data || [];

  const nextKey = useRef(1);
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [rows, setRows] = useState([{ key: 0, product: '', quantity: '1' }]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const byId = new Map(products.map((p) => [p._id, p]));
  // The same product on two rows draws on the same stock.
  const requested = {};
  for (const row of rows) {
    if (row.product) requested[row.product] = (requested[row.product] || 0) + (Number(row.quantity) || 0);
  }

  function rowError({ product, quantity }) {
    if (!product) return null;
    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) return 'Butun son kiriting';
    const { stock = 0 } = byId.get(product);
    return requested[product] > stock ? `Omborda ${stock} dona` : null;
  }

  const chosen = rows.filter((row) => row.product);
  const hasRowError = rows.some(rowError);
  const total = chosen.reduce(
    (sum, row) => sum + (byId.get(row.product)?.price || 0) * (Number(row.quantity) || 0),
    0
  );

  const updateRow = (key, change) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));

  const bind = (name) => ({
    name,
    value: customer[name],
    onChange: (e) => setCustomer((current) => ({ ...current, [name]: e.target.value })),
    className: 'field',
  });

  async function save(e) {
    e.preventDefault();
    if (chosen.length === 0) return setError('Kamida bitta mahsulot tanlang');
    if (hasRowError) return setError("Mahsulotlar sonini to'g'rilang");

    setIsSaving(true);
    setError('');
    try {
      const { data: order } = await api('/api/orders', {
        method: 'POST',
        body: { ...customer, items: chosen.map((row) => ({ product: row.product, quantity: Number(row.quantity) })) },
      });
      toast.success(`${order.orderNumber} yaratildi`);
      await router.push('/orders');
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
      // Someone else may have bought the stock; show what is left now.
      if (err.status === 409) reload();
    }
  }

  return (
    <>
      <PageHeader title="Yangi buyurtma" />
      {loadError && <ErrorMessage onRetry={reload}>{loadError.message}</ErrorMessage>}

      {data && products.length === 0 ? (
        <div className="panel">
          <EmptyState title="Avval mahsulot qo'shing">
            <p className="mb-4">Buyurtma ombordagi mahsulotlardan tuziladi.</p>
            <ButtonLink href="/products/new">Mahsulot qo'shish</ButtonLink>
          </EmptyState>
        </div>
      ) : (
        <form onSubmit={save} className="grid items-start gap-4 lg:grid-cols-[1fr_20rem] lg:gap-5">
          <div className="space-y-4 lg:space-y-5">
            <section className="panel">
              <h2 className="mb-4 font-bold">Mahsulotlar</h2>
              <ul className="space-y-4">
                {rows.map((row, index) => {
                  const product = byId.get(row.product);
                  return (
                    <li key={row.key} className="grid grid-cols-[1fr_44px] gap-3 border-b border-slate-200 pb-4 last:border-0 last:pb-0 sm:grid-cols-[1fr_6.5rem_9rem_44px]">
                      <Field label={`${index + 1}-mahsulot`} className="col-span-2 sm:col-span-1">
                        {(props) => (
                          <select {...props} className="field" disabled={!data} value={row.product} onChange={(e) => updateRow(row.key, { product: e.target.value })}>
                            <option value="">{data ? 'Tanlang' : 'Yuklanmoqda'}</option>
                            {products.map((p) => (
                              <option key={p._id} value={p._id} disabled={!p.stock}>
                                {p.title} ({p.stock ? `${p.stock} dona` : 'tugagan'})
                              </option>
                            ))}
                          </select>
                        )}
                      </Field>
                      <Field label="Soni" error={rowError(row)}>
                        {(props) => (
                          <input {...props} type="number" inputMode="numeric" min="1" step="1" className="field" value={row.quantity} onChange={(e) => updateRow(row.key, { quantity: e.target.value })} />
                        )}
                      </Field>
                      <p className="col-start-1 self-center empty:hidden sm:empty:block font-semibold tabular-nums sm:col-start-auto sm:self-start sm:pt-9 sm:text-right">
                        {product && formatMoney(product.price * (Number(row.quantity) || 0), currency)}
                      </p>
                      <button
                        type="button"
                        aria-label={`${index + 1}-mahsulotni olib tashlash`}
                        disabled={rows.length === 1}
                        onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                        className="col-start-2 flex h-11 w-11 items-center justify-center rounded-md text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:hidden sm:disabled:invisible sm:disabled:flex sm:col-start-auto sm:mt-[26px]"
                      >
                        <Icon name="close" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Button variant="quiet" className="-ml-4 mt-2" onClick={() => setRows((current) => [...current, { key: nextKey.current++, product: '', quantity: '1' }])}>
                Yana mahsulot qo'shish
              </Button>
            </section>

            <section className="panel">
              <h2 className="mb-4 font-bold">Mijoz</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Ism familiya" required>{(props) => <input {...props} {...bind('customerName')} maxLength={200} autoComplete="off" />}</Field>
                <Field label="Telefon" required>{(props) => <input {...props} {...bind('customerPhone')} type="tel" maxLength={50} placeholder="+998 90 123 45 67" autoComplete="off" />}</Field>
                <Field label="Yetkazish manzili" required className="sm:col-span-2">{(props) => <input {...props} {...bind('customerAddress')} maxLength={500} autoComplete="off" />}</Field>
                <Field label="Email">{(props) => <input {...props} {...bind('customerEmail')} type="email" maxLength={200} autoComplete="off" />}</Field>
                <Field label="Izoh">{(props) => <input {...props} {...bind('notes')} maxLength={2000} placeholder="Masalan, kechqurun yetkazish" />}</Field>
              </div>
            </section>
          </div>

          <aside className="panel lg:sticky lg:top-8">
            <p className="text-sm text-slate-600">Jami</p>
            <p className="mb-4 text-2xl font-bold tracking-tight tabular-nums">{formatMoney(total, currency)}</p>
            {error && <ErrorMessage>{error}</ErrorMessage>}
            <Button type="submit" className="w-full" disabled={isSaving}>{isSaving ? 'Yaratilmoqda' : 'Buyurtma yaratish'}</Button>
            <ButtonLink href="/orders" variant="quiet" className="mt-2 w-full">Bekor qilish</ButtonLink>
          </aside>
        </form>
      )}
    </>
  );
}
