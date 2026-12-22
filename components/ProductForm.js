import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, ButtonLink, ErrorMessage, Field, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { categories } from '@/lib/categories';
import { changedFields } from '@/lib/changedFields';
import useShopSettings from '@/lib/useShopSettings';

const ImageUpload = dynamic(() => import('@/components/ImageUpload'), {
  ssr: false,
  loading: () => <Skeleton rows={1} className="h-32" />,
});

function toValues(product) {
  return {
    title: product?.title || '',
    description: product?.description || '',
    price: product?.price ?? '',
    category: product?.category || 'Boshqa',
    images: product?.images || [],
    stock: product?.stock ?? 0,
    sku: product?.sku || '',
  };
}

export default function ProductForm({ product }) {
  const router = useRouter();
  const { currency } = useShopSettings();
  const [initial] = useState(() => toValues(product));
  const [values, setValues] = useState(initial);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const bind = (name) => ({
    name,
    value: values[name],
    onChange: (e) => setValues((current) => ({ ...current, [name]: e.target.value })),
    className: 'field',
  });

  // Imported products can have a category outside the standard list.
  const options = categories.includes(values.category) ? categories : [values.category, ...categories];

  async function save(e) {
    e.preventDefault();
    const body = {
      ...values,
      title: values.title.trim(),
      description: values.description.trim(),
      sku: values.sku.trim(),
      price: Number(values.price),
      stock: Number(values.stock),
    };

    setIsSaving(true);
    setError('');
    try {
      if (product) {
        // Only what was edited. Sending every field would also write back the
        // stock from when the page was opened, undoing orders placed since.
        const changes = changedFields(initial, body);
        if (Object.keys(changes).length > 0) {
          await api(`/api/products/${product._id}`, { method: 'PUT', body: changes });
        }
        toast.success('Mahsulot saqlandi');
      } else {
        await api('/api/products', { method: 'POST', body });
        toast.success("Mahsulot qo'shildi");
      }
      await router.push('/products');
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="max-w-3xl space-y-4">
      <div className="panel grid gap-4 sm:grid-cols-2">
        <Field label="Nomi" required className="sm:col-span-2">
          {(props) => <input {...props} {...bind('title')} maxLength={200} />}
        </Field>
        <Field label={`Narxi, ${currency}`} required>
          {(props) => <input {...props} {...bind('price')} type="number" inputMode="decimal" min="0" step="0.01" />}
        </Field>
        <Field label="Ombordagi soni" required>
          {(props) => <input {...props} {...bind('stock')} type="number" inputMode="numeric" min="0" step="1" />}
        </Field>
        <Field label="Kategoriya">
          {(props) => (
            <select {...props} {...bind('category')}>
              {options.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </Field>
        <Field label="SKU" hint="Ichki kod. Har bir mahsulotda har xil bo'ladi.">
          {(props) => <input {...props} {...bind('sku')} maxLength={100} />}
        </Field>
        <Field label="Tavsif" className="sm:col-span-2">
          {(props) => <textarea {...props} {...bind('description')} rows={4} maxLength={2000} />}
        </Field>
      </div>

      <div className="panel">
        <h2 className="mb-3 font-bold">Rasmlar</h2>
        <ImageUpload
          images={values.images}
          setImages={(update) => setValues((current) => ({ ...current, images: update(current.images) }))}
          onBusyChange={setIsUploading}
        />
      </div>

      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSaving || isUploading}>
          {isUploading ? 'Rasm yuklanmoqda' : isSaving ? 'Saqlanmoqda' : product ? 'Saqlash' : "Mahsulot qo'shish"}
        </Button>
        <ButtonLink href="/products" variant="quiet">Bekor qilish</ButtonLink>
      </div>
    </form>
  );
}
