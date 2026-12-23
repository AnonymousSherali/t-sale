import { ButtonLink, EmptyState, PageHeader } from '@/components/ui';

export default function NotFound() {
  return (
    <>
      <PageHeader title="Sahifa topilmadi" />
      <div className="panel">
        <EmptyState title="Bunday manzil yo'q">
          <p className="mb-4">Havola eskirgan yoki noto'g'ri yozilgan bo'lishi mumkin.</p>
          <ButtonLink href="/">Bosh sahifaga o'tish</ButtonLink>
        </EmptyState>
      </div>
    </>
  );
}
