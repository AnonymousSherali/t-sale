import { CANCELLED_STATUS } from '@/lib/orderStatus';

/** Days are counted in shop time; the server usually runs in UTC. */
export const SHOP_TIMEZONE = 'Asia/Tashkent';
export const SALES_DAYS = 14;

const DAY = 24 * 60 * 60 * 1000;

/** The database adds everything up, so no product or order list is loaded. */
export function productStatsPipeline(lowStockThreshold) {
  const stock = { $ifNull: ['$stock', 0] };
  return [
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalProducts: { $sum: 1 },
              totalValue: { $sum: { $multiply: [{ $ifNull: ['$price', 0] }, stock] } },
              totalStock: { $sum: stock },
              lowStockProducts: { $sum: { $cond: [{ $lt: [stock, lowStockThreshold] }, 1, 0] } },
              outOfStockProducts: { $sum: { $cond: [{ $lte: [stock, 0] }, 1, 0] } },
            },
          },
        ],
        categories: [
          { $group: { _id: { $ifNull: ['$category', 'Boshqa'] }, count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ],
      },
    },
  ];
}

export function orderStatsPipeline(now = new Date()) {
  return [
    {
      $facet: {
        byStatus: [
          { $group: { _id: '$status', count: { $sum: 1 }, total: { $sum: '$totalAmount' } } },
        ],
        byDay: [
          {
            $match: {
              status: { $ne: CANCELLED_STATUS },
              createdAt: { $gte: new Date(now.getTime() - SALES_DAYS * DAY) },
            },
          },
          {
            $group: {
              _id: {
                $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: SHOP_TIMEZONE },
              },
              total: { $sum: '$totalAmount' },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ];
}

/** `2026-01-31` for a moment, in shop time. */
export function shopDate(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TIMEZONE }).format(date);
}

export function summariseStats([products] = [], [orders] = [], now = new Date()) {
  const { _id, ...totals } = products?.totals?.[0] || {};
  const byStatus = orders?.byStatus || [];
  const byDay = new Map((orders?.byDay || []).map((day) => [day._id, day]));

  return {
    totalProducts: 0,
    totalValue: 0,
    totalStock: 0,
    lowStockProducts: 0,
    outOfStockProducts: 0,
    ...totals,
    categories: (products?.categories || []).map((c) => ({ name: c._id, count: c.count })),
    totalOrders: byStatus.reduce((sum, s) => sum + s.count, 0),
    totalRevenue: byStatus
      .filter((s) => s._id !== CANCELLED_STATUS)
      .reduce((sum, s) => sum + s.total, 0),
    ordersByStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    // Days without sales are filled in, so the chart has no missing dates.
    salesByDay: Array.from({ length: SALES_DAYS }, (_, i) => {
      const date = shopDate(new Date(now.getTime() - (SALES_DAYS - 1 - i) * DAY));
      const day = byDay.get(date);
      return { date, total: day?.total || 0, count: day?.count || 0 };
    }),
  };
}
