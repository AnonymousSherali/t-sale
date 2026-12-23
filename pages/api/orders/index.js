import Order from '@/models/Order';
import { adminRoute, parsePagination, pickFields, queryString } from '@/lib/apiHelpers';
import { orderFilter } from '@/lib/orderFilters';
import { buildOrderItems, nextOrderNumber, reserveStock, restoreStock } from '@/lib/orders';

// No `status`: an order created as "Bekor qilindi" would take stock and never
// give it back. New orders always start at the default status.
const CREATE_FIELDS = ['customerName', 'customerEmail', 'customerPhone', 'customerAddress', 'notes'];

async function list(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const search = queryString(req.query.search);
  const filter = orderFilter({ search, status: queryString(req.query.status) });

  const [data, total, counts] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments(filter),
    Order.aggregate([
      { $match: orderFilter({ search }) },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  res.status(200).json({
    success: true,
    data,
    total,
    page,
    limit,
    statusCounts: Object.fromEntries(counts.map((c) => [c._id, c.count])),
  });
}

async function create(req, res) {
  const customer = pickFields(req.body, CREATE_FIELDS);
  const items = await buildOrderItems(req.body.items);
  const order = new Order({
    ...customer,
    items,
    totalAmount: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    orderNumber: 'ORD-PENDING',
  });
  // Checked before stock or an order number is touched.
  await order.validate();

  await reserveStock(items);
  try {
    order.orderNumber = await nextOrderNumber();
    await order.save();
  } catch (error) {
    await restoreStock(items);
    throw error;
  }

  res.status(201).json({ success: true, data: order });
}

export default adminRoute({ GET: list, POST: create });
