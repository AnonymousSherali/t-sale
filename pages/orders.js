import { useRouter } from 'next/router';
import { useState } from 'react';
import toast from 'react-hot-toast';
import ExportButton from '@/components/ExportButton';
import {
  Button, ButtonLink, ConfirmDialog, EmptyState, ErrorMessage, PageHeader, Pagination, SearchInput, Skeleton,
} from '@/components/ui';
import { api, useApi, useDebounced } from '@/lib/api';
import { formatDateTime, formatMoney } from '@/lib/format';
import { CANCELLED_STATUS, DELIVERED_STATUS, ORDER_STATUSES, getStatusStyle } from '@/lib/orderStatus';
import useShopSettings from '@/lib/useShopSettings';

const PAGE_SIZE = 20;

function OrderCard({ order, currency, isSaving, onStatusChange, onDelete }) {
  return (
    <article className="panel" aria-labelledby={`order-${order._id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`order-${order._id}`} className="font-bold tabular-nums">{order.orderNumber}</h2>
          <p className="text-sm text-slate-600">{formatDateTime(order.createdAt)}</p>
        </div>
        <select
          aria-label={`${order.orderNumber} holati`}
          value={order.status}
          disabled={isSaving}
          onChange={(e) => onStatusChange(order, e.target.value)}
          className={`min-h-[44px] rounded-md border-0 px-3 text-base font-semibold disabled:opacity-60 sm:text-sm ${getStatusStyle(order.status).badge}`}
        >
          {ORDER_STATUSES.map((s) => <option key={s} className="bg-white text-ink">{s}</option>)}
        </select>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-[1fr_1.4fr]">
        <div className="text-sm">
          <p className="text-base font-medium">{order.customerName}</p>
          <a href={`tel:${order.customerPhone.replace(/[^\d+]/g, '')}`} className="inline-block py-1 font-medium text-cobalt-700 hover:underline">
            {order.customerPhone}
          </a>
          {order.customerEmail && <p className="break-all text-slate-700">{order.customerEmail}</p>}
          <p className="text-slate-700">{order.customerAddress}</p>
          {order.notes && <p className="mt-2 rounded-md bg-amber-50 px-3 py-2">Izoh: {order.notes}</p>}
        </div>
        <div>
          <ul className="space-y-1.5 text-sm">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span>{item.title} <span className="whitespace-nowrap text-slate-600">× {item.quantity}</span></span>
                <span className="shrink-0 tabular-nums">{formatMoney(item.price * item.quantity, currency)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between gap-4 border-t border-slate-300 pt-3 font-bold">
            <span>Jami</span>
            <span className="tabular-nums">{formatMoney(order.totalAmount, currency)}</span>
          </p>
        </div>
      </div>
      <div className="-mb-2 mt-2 flex justify-end">
        <Button variant="quietDanger" className="!px-3" onClick={() => onDelete(order)} aria-label={`${order.orderNumber}: o'chirish`}>
          O'chirish
        </Button>
      </div>
    </article>
  );
}

function Orders({ initialStatus }) {
  const { currency } = useShopSettings();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(ORDER_STATUSES.includes(initialStatus) ? initialStatus : '');
  const [page, setPage] = useState(1);
  const [savingId, setSavingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const query = { search: useDebounced(search), status };
  const { data, error, isLoading, reload } = useApi('/api/orders', { ...query, page, limit: PAGE_SIZE });
  const counts = data?.statusCounts || {};
  const all = Object.values(counts).reduce((sum, n) => sum + n, 0);

  async function changeStatus(order, next) {
    setSavingId(order._id);
    try {
      await api(`/api/orders/${order._id}`, { method: 'PUT', body: { status: next } });
      toast.success(`${order.orderNumber}: ${next}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingId(null);
      reload();
    }
  }

  async function deleteOrder() {
    const { _id, orderNumber } = pendingDelete;
    setPendingDelete(null);
    try {
      await api(`/api/orders/${_id}`, { method: 'DELETE' });
      toast.success(`${orderNumber} o'chirildi`);
      if (data.data.length === 1 && page > 1) setPage(page - 1);
      else reload();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const keepsStock = [CANCELLED_STATUS, DELIVERED_STATUS].includes(pendingDelete?.status);

  return (
    <>
      <PageHeader title="Buyurtmalar">
        <ExportButton url="/api/orders/export" params={query} disabled={!data?.total} />
        <ButtonLink href="/orders/new">Yangi buyurtma</ButtonLink>
      </PageHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr]">
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          label="Raqam, mijoz yoki telefon"
        />
        <select
          aria-label="Holati"
          className="field"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Barcha holatlar ({all})</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s} ({counts[s] || 0})</option>)}
        </select>
      </div>

      {error && <ErrorMessage onRetry={reload}>{error.message}</ErrorMessage>}
      {!data ? (
        !error && <Skeleton rows={3} className="h-44" />
      ) : data.data.length === 0 ? (
        <div className="panel">
          {query.search || status ? (
            <EmptyState title="Bunday buyurtma topilmadi">Qidiruv so'zini yoki holatni o'zgartirib ko'ring.</EmptyState>
          ) : (
            <EmptyState title="Hali buyurtma yo'q">
              <ButtonLink href="/orders/new">Buyurtma yaratish</ButtonLink>
            </EmptyState>
          )}
        </div>
      ) : (
        <div aria-busy={isLoading} className={isLoading ? 'opacity-60 transition-opacity' : ''}>
          <div className="space-y-3">
            {data.data.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                currency={currency}
                isSaving={savingId === order._id}
                onStatusChange={changeStatus}
                onDelete={setPendingDelete}
              />
            ))}
          </div>
          <Pagination page={page} limit={PAGE_SIZE} total={data.total} onChange={setPage} />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`${pendingDelete?.orderNumber} o'chirilsinmi?`}
        message={
          keepsStock
            ? "Buyurtma butunlay o'chiriladi. Ombordagi qoldiq o'zgarmaydi."
            : "Buyurtma butunlay o'chiriladi, undagi mahsulotlar omborga qaytariladi."
        }
        confirmLabel="Buyurtmani o'chirish"
        onConfirm={deleteOrder}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}

export default function OrdersPage() {
  const router = useRouter();
  if (!router.isReady) return null;
  return <Orders key={router.query.status} initialStatus={router.query.status} />;
}
