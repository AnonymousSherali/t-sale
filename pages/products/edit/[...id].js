import { useRouter } from 'next/router';
import ProductForm from '@/components/ProductForm';
import { ButtonLink, EmptyState, ErrorMessage, PageHeader, Skeleton } from '@/components/ui';
import { useApi } from '@/lib/api';

export default function EditProduct() {
  const router = useRouter();
  const id = router.query.id?.[0];
  const { data, error, reload } = useApi(id && `/api/products/${encodeURIComponent(id)}`);
  const isMissing = error?.status === 404 || error?.status === 400;

  return (
    <>
      <PageHeader title="Mahsulotni tahrirlash" />
      {isMissing ? (
        <div className="panel">
          <EmptyState title="Mahsulot topilmadi">
            <p className="mb-4">U o'chirilgan bo'lishi mumkin.</p>
            <ButtonLink href="/products">Mahsulotlarga qaytish</ButtonLink>
          </EmptyState>
        </div>
      ) : error ? (
        <ErrorMessage onRetry={reload}>{error.message}</ErrorMessage>
      ) : data ? (
        // Keyed by id: the form reads its starting values once.
        <ProductForm key={data.data._id} product={data.data} />
      ) : (
        <Skeleton rows={3} className="h-28" />
      )}
    </>
  );
}
