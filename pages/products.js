import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ExportButton from '@/components/ExportButton';
import ProductThumbnail from '@/components/ProductThumbnail';
import {
  Button, ButtonLink, ConfirmDialog, EmptyState, ErrorMessage, PageHeader, Pagination,
  SearchInput, Skeleton, StockBadge,
} from '@/components/ui';
import { api, useApi, useDebounced } from '@/lib/api';
import { categories } from '@/lib/categories';
import { formatMoney } from '@/lib/format';
import { SORT_OPTIONS } from '@/lib/productFilters';
import useShopSettings from '@/lib/useShopSettings';

// Loaded when first opened; most visits never import a file.
const ImportProducts = dynamic(() => import('@/components/ImportProducts'), { ssr: false });

const PAGE_SIZE = 20;

function ProductList({ products, currency, threshold, onDelete }) {
  return (
    <div role="table" aria-label="Mahsulotlar">
      <div role="rowgroup" className="hidden md:block">
        <div role="row" className="grid grid-cols-[1fr_11rem_10rem_6rem_12rem] gap-4 border-b border-slate-300 px-2 pb-2 text-sm text-slate-600">
          <span role="columnheader">Mahsulot</span>
          <span role="columnheader">Kategoriya</span>
          <span role="columnheader" className="text-right">Narxi</span>
          <span role="columnheader" className="text-right">Qoldiq</span>
          <span role="columnheader" className="sr-only">Amallar</span>
        </div>
      </div>
      <div role="rowgroup" className="divide-y divide-slate-200">
        {products.map((product) => (
          <div
            role="row"
            key={product._id}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-2 py-3 md:grid-cols-[1fr_11rem_10rem_6rem_12rem]"
          >
            <div role="cell" className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
              <ProductThumbnail src={product.images?.[0]} />
              <div className="min-w-0">
                <Link href={`/products/edit/${product._id}`} className="line-clamp-2 font-medium hover:underline">
                  {product.title}
                </Link>
                {product.sku && <p className="truncate text-sm text-slate-600">{product.sku}</p>}
              </div>
            </div>
            <div role="cell" className="hidden text-sm md:block">{product.category}</div>
            <div role="cell" className="font-semibold tabular-nums md:text-right">
              {formatMoney(product.price, currency)}
            </div>
            <div role="cell" className="text-right">
              <StockBadge stock={product.stock} threshold={threshold} />
            </div>
            <div role="cell" className="col-span-2 -ml-4 flex md:col-span-1 md:ml-0 md:justify-end">
              <ButtonLink href={`/products/edit/${product._id}`} variant="quiet" className="!px-3" aria-label={`${product.title}: tahrirlash`}>
                Tahrirlash
              </ButtonLink>
              <Button variant="quietDanger" className="!px-3" onClick={() => onDelete(product)} aria-label={`${product.title}: o'chirish`}>
                O'chirish
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Products({ initial }) {
  const { currency, lowStockThreshold } = useShopSettings();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ category: initial.category || '', stock: initial.stock || '', sortBy: 'newest' });
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [hasOpenedImport, setHasOpenedImport] = useState(false);

  const query = { search: useDebounced(search), ...filters };
  const { data, error, isLoading, reload } = useApi('/api/products', { ...query, page, limit: PAGE_SIZE });
  const isFiltered = Boolean(query.search || filters.category || filters.stock);

  function setFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  }

  function clearFilters() {
    setSearch('');
    setFilters({ category: '', stock: '', sortBy: filters.sortBy });
    setPage(1);
  }

  async function deleteProduct() {
    const { _id, title } = pendingDelete;
    setPendingDelete(null);
    try {
      await api(`/api/products/${_id}`, { method: 'DELETE' });
      toast.success(`"${title}" o'chirildi`);
      // Deleting the last row of a page would otherwise leave an empty one.
      if (data.data.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      toast.error(err.message);
    }
  }

  // An old link can hold a category that is not in the list any more.
  const categoryOptions = filters.category && !categories.includes(filters.category)
    ? [...categories, filters.category]
    : categories;

  return (
    <>
      <PageHeader title="Mahsulotlar">
        <ExportButton url="/api/products/export" params={query} disabled={!data?.total} />
        <Button
          variant="secondary"
          onClick={() => {
            setHasOpenedImport(true);
            setIsImportOpen(true);
          }}
        >
          Excel'dan import
        </Button>
        <ButtonLink href="/products/new">Mahsulot qo'shish</ButtonLink>
      </PageHeader>

      <div className="panel">
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              label="Nomi yoki SKU bo'yicha qidirish"
            />
          </div>
          <select aria-label="Kategoriya" className="field col-span-2 sm:col-span-1" value={filters.category} onChange={(e) => setFilter('category', e.target.value)}>
            <option value="">Barcha kategoriyalar</option>
            {categoryOptions.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Qoldiq" className="field" value={filters.stock} onChange={(e) => setFilter('stock', e.target.value)}>
            <option value="">Istalgan qoldiq</option>
            <option value="low">Kam qolgan</option>
            <option value="out">Tugagan</option>
          </select>
          <select aria-label="Tartib" className="field sm:col-span-2 lg:col-span-1" value={filters.sortBy} onChange={(e) => setFilter('sortBy', e.target.value)}>
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {error && <ErrorMessage onRetry={reload}>{error.message}</ErrorMessage>}
        {!data ? (
          !error && <Skeleton />
        ) : data.data.length === 0 ? (
          isFiltered ? (
            <EmptyState title="Bunday mahsulot topilmadi">
              <Button variant="secondary" onClick={clearFilters}>Filtrlarni tozalash</Button>
            </EmptyState>
          ) : (
            <EmptyState title="Hali mahsulot yo'q">
              Birinchi mahsulotni qo'shing yoki Excel fayldan yuklang.
            </EmptyState>
          )
        ) : (
          <div aria-busy={isLoading} className={isLoading ? 'opacity-60 transition-opacity' : ''}>
            <ProductList products={data.data} currency={currency} threshold={lowStockThreshold} onDelete={setPendingDelete} />
            <Pagination page={page} limit={PAGE_SIZE} total={data.total} onChange={setPage} />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Mahsulot o'chirilsinmi?"
        message={`"${pendingDelete?.title}" ro'yxatdan butunlay o'chiriladi. Eski buyurtmalarda nomi va narxi saqlanib qoladi.`}
        confirmLabel="Mahsulotni o'chirish"
        onConfirm={deleteProduct}
        onCancel={() => setPendingDelete(null)}
      />
      {hasOpenedImport && (
        <ImportProducts open={isImportOpen} onClose={() => setIsImportOpen(false)} onImported={reload} />
      )}
    </>
  );
}

export default function ProductsPage() {
  const router = useRouter();
  // Dashboard links carry filters in the address, known only once it is parsed.
  if (!router.isReady) return null;
  const { category, stock } = router.query;
  return <Products key={`${category}|${stock}`} initial={{ category, stock }} />;
}
