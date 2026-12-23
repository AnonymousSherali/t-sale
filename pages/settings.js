import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, ErrorMessage, Field, PageHeader, Skeleton } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { updateShopSettingsCache } from '@/lib/useShopSettings';

const CURRENCIES = [
  { value: "so'm", label: "So'm (UZS)" },
  { value: '$', label: 'Dollar (USD)' },
  { value: '€', label: 'Yevro (EUR)' },
  { value: '₽', label: 'Rubl (RUB)' },
];

function SettingsForm({ settings }) {
  const [values, setValues] = useState({
    shopName: settings.shopName || '',
    phone: settings.phone || '',
    email: settings.email || '',
    address: settings.address || '',
    currency: settings.currency || "so'm",
    lowStockThreshold: settings.lowStockThreshold ?? 10,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const bind = (name) => ({
    name,
    value: values[name],
    onChange: (e) => setValues((current) => ({ ...current, [name]: e.target.value })),
    className: 'field',
  });

  async function save(e) {
    e.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      const { data } = await api('/api/settings', {
        method: 'PUT',
        body: { ...values, lowStockThreshold: Number(values.lowStockThreshold) },
      });
      updateShopSettingsCache(data);
      toast.success('Sozlamalar saqlandi');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="max-w-3xl space-y-4">
      <section className="panel grid gap-4 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">Do'kon</h2>
        <Field label="Nomi" hint="Menyu tepasida ko'rinadi." className="sm:col-span-2">
          {(props) => <input {...props} {...bind('shopName')} maxLength={60} />}
        </Field>
        <Field label="Telefon">{(props) => <input {...props} {...bind('phone')} type="tel" />}</Field>
        <Field label="Email">{(props) => <input {...props} {...bind('email')} type="email" />}</Field>
        <Field label="Manzil" className="sm:col-span-2">{(props) => <input {...props} {...bind('address')} />}</Field>
      </section>

      <section className="panel grid gap-4 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">Narx va ombor</h2>
        <Field label="Valyuta" hint="Faqat belgi o'zgaradi, narxlar qayta hisoblanmaydi.">
          {(props) => (
            <select {...props} {...bind('currency')}>
              {CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Kam qolgan chegarasi, dona" required hint="Qoldiq bundan kam bo'lsa, mahsulot sariq belgilanadi.">
          {(props) => <input {...props} {...bind('lowStockThreshold')} type="number" inputMode="numeric" min="0" step="1" />}
        </Field>
      </section>

      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button type="submit" disabled={isSaving}>{isSaving ? 'Saqlanmoqda' : 'Saqlash'}</Button>
    </form>
  );
}

export default function Settings() {
  const { data, error, reload } = useApi('/api/settings');
  return (
    <>
      <PageHeader title="Sozlamalar" />
      {error && <ErrorMessage onRetry={reload}>{error.message}</ErrorMessage>}
      {data ? <SettingsForm settings={data.data} /> : !error && <Skeleton rows={2} className="h-48" />}
    </>
  );
}
