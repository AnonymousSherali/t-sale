import Link from 'next/link';
import { ButtonLink, EmptyState, ErrorMessage, PageHeader, Skeleton, StockBadge } from '@/components/ui';
import SalesChart from '@/components/SalesChart';
import { useApi } from '@/lib/api';
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format';
import { ORDER_STATUSES, getStatusStyle } from '@/lib/orderStatus';

function Figure({ label, value, href }) {
  return (
    <div>
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold tabular-nums">
        {href ? <Link href={href} className="underline decoration-slate-400 underline-offset-4 hover:decoration-ink">{value}</Link> : value}
      </dd>
    </div>
  );
}

/** Orders by stage, drawn to scale, each stage linking to its list. */
function OrderStages({ counts, total }) {
  return (
    <>
      <div className="mb-4 flex h-3 gap-0.5 overflow-hidden rounded" aria-hidden="true">
        {ORDER_STATUSES.filter((s) => counts[s]).map((s) => (
          <div key={s} style={{ flexGrow: counts[s] }} className={getStatusStyle(s).bar} />
        ))}
        {total === 0 && <div className="flex-1 bg-slate-200" />}
      </div>
      <ul className="space-y-0.5">
        {ORDER_STATUSES.map((s) => (
          <li key={s}>
            <Link
              href={{ pathname: '/orders', query: { status: s } }}
              className="-mx-2 flex min-h-[40px] items-center gap-2.5 rounded-md px-2 text-sm hover:bg-slate-50"
            >
              <span className={`h-2.5 w-2.5 rounded-sm ${getStatusStyle(s).bar}`} />
              <span className="flex-1">{s}</span>
              <span className="font-semibold tabular-nums">{counts[s] || 0}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Dashboard({ stats }) {
  const { currency } = stats;

  if (stats.totalProducts === 0 && stats.totalOrders === 0) {
    return (
      <div className="panel">
        <EmptyState title="Do'kon hali bo'sh">
          <p className="mb-4">Mahsulotlarni bittalab qo'shing yoki tayyor Excel fayldan yuklang.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink href="/products/new">Mahsulot qo'shish</ButtonLink>
            <ButtonLink href="/products" variant="secondary">Excel'dan import</ButtonLink>
          </div>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
      <section className="panel lg:col-span-2" aria-labelledby="sales">
        <SalesChart days={stats.salesByDay} currency={currency} titleId="sales" />
      </section>

      <section className="panel" aria-labelledby="stages">
        <h2 id="stages" className="mb-4 font-bold">Buyurtmalar holati</h2>
        <OrderStages counts={stats.ordersByStatus} total={stats.totalOrders} />
      </section>

      <dl className="panel grid grid-cols-2 gap-x-4 gap-y-5 lg:col-span-3 lg:grid-cols-4">
        <Figure label="Jami savdo" value={formatMoney(stats.totalRevenue, currency)} />
        <Figure label="Ombordagi mol qiymati" value={formatMoney(stats.totalValue, currency)} />
        <Figure label="Mahsulot turlari" value={formatNumber(stats.totalProducts)} href="/products" />
        <Figure label="Tugagan mahsulotlar" value={formatNumber(stats.outOfStockProducts)} href="/products?stock=out" />
      </dl>

      <section className="panel lg:col-span-2" aria-labelledby="recent">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h2 id="recent" className="font-bold">Oxirgi buyurtmalar</h2>
          <Link href="/orders" className="text-sm font-semibold text-cobalt-700 hover:underline">Hammasi</Link>
        </div>
        {stats.recentOrders.length === 0 ? (
          <EmptyState title="Hali buyurtma yo'q">
            <ButtonLink href="/orders/new" variant="secondary">Buyurtma yaratish</ButtonLink>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-200">
            {stats.recentOrders.map((order) => (
              <li key={order._id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{order.customerName}</p>
                  <p className="text-sm text-slate-600">
                    {order.orderNumber}, {formatDateTime(order.createdAt)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums">{formatMoney(order.totalAmount, currency)}</p>
                  <span className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-medium ${getStatusStyle(order.status).badge}`}>
                    {order.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel" aria-labelledby="low">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h2 id="low" className="font-bold">Kam qolgan ({stats.lowStockProducts})</h2>
          <Link href="/products?stock=low" className="text-sm font-semibold text-cobalt-700 hover:underline">Hammasi</Link>
        </div>
        {stats.lowStockList.length === 0 ? (
          <p className="py-6 text-sm text-slate-600">Hamma mahsulotdan kamida {stats.lowStockThreshold} dona bor.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {stats.lowStockList.map((product) => (
              <li key={product._id}>
                <Link
                  href={`/products/edit/${product._id}`}
                  className="flex min-h-[48px] items-center justify-between gap-3 py-2 text-sm hover:underline"
                >
                  <span className="line-clamp-2">{product.title}</span>
                  <StockBadge stock={product.stock} threshold={stats.lowStockThreshold} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {stats.categories.length > 0 && (
        <section className="panel lg:col-span-3" aria-labelledby="categories">
          <h2 id="categories" className="mb-3 font-bold">Kategoriyalar</h2>
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {stats.categories.map(({ name, count }) => (
              <li key={name}>
                <Link
                  href={{ pathname: '/products', query: { category: name } }}
                  className="flex min-h-[44px] items-center justify-between gap-3 text-sm hover:underline"
                >
                  <span>{name}</span>
                  <span className="font-semibold tabular-nums">{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function Home() {
  const { data, error, reload } = useApi('/api/stats');

  return (
    <>
      <PageHeader title="Bosh sahifa">
        <ButtonLink href="/orders/new">Yangi buyurtma</ButtonLink>
      </PageHeader>
      {error && <ErrorMessage onRetry={reload}>{error.message}</ErrorMessage>}
      {data ? <Dashboard stats={data.data} /> : !error && <Skeleton rows={3} className="h-40" />}
    </>
  );
}
