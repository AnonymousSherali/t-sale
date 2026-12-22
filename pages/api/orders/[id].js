import Order from '@/models/Order';
import { adminRoute, HttpError, pickFields, queryString } from '@/lib/apiHelpers';
import { CANCELLED_STATUS, DELIVERED_STATUS } from '@/lib/orderStatus';
import { reserveStock, restoreStock } from '@/lib/orders';

const EDITABLE_FIELDS = [
  'customerName',
  'customerEmail',
  'customerPhone',
  'customerAddress',
  'notes',
  'status',
];

const notFound = () => new HttpError(404, 'Buyurtma topilmadi');

async function read(req, res) {
  const order = await Order.findById(queryString(req.query.id)).lean();
  if (!order) throw notFound();
  res.status(200).json({ success: true, data: order });
}

async function update(req, res) {
  const id = queryString(req.query.id);
  const updates = pickFields(req.body, EDITABLE_FIELDS);

  const existing = await Order.findById(id).lean();
  if (!existing) throw notFound();

  const wasCancelled = existing.status === CANCELLED_STATUS;
  const willBeCancelled = (updates.status ?? existing.status) === CANCELLED_STATUS;
  const reactivating = wasCancelled && !willBeCancelled;

  // Taken before the status changes, so an order cannot come back to life when
  // the stock it needs is gone.
  if (reactivating) await reserveStock(existing.items);

  let order;
  try {
    // Only applies while the status is still the one read above. Otherwise two
    // simultaneous cancellations would each return the same stock.
    order = await Order.findOneAndUpdate(
      { _id: id, status: existing.status },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    );
    if (!order) {
      throw new HttpError(
        409,
        "Buyurtma shu payt boshqa joyda o'zgartirildi. Sahifani yangilab, qayta urinib ko'ring."
      );
    }
  } catch (error) {
    if (reactivating) await restoreStock(existing.items);
    throw error;
  }

  if (!wasCancelled && willBeCancelled) await restoreStock(order.items);
  res.status(200).json({ success: true, data: order });
}

async function remove(req, res) {
  const order = await Order.findByIdAndDelete(queryString(req.query.id));
  if (!order) throw notFound();

  // Cancelled orders already gave their stock back, and delivered goods have
  // left the building. Deleting those records must not add stock.
  if (![CANCELLED_STATUS, DELIVERED_STATUS].includes(order.status)) {
    await restoreStock(order.items);
  }
  res.status(200).json({ success: true, data: {} });
}

export default adminRoute({ GET: read, PUT: update, DELETE: remove });
