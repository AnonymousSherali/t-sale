import Counter from '@/models/Counter';
import Order from '@/models/Order';
import Product from '@/models/Product';
import { HttpError } from '@/lib/apiHelpers';

const COUNTER_ID = 'orderNumber';
const MAX_QUANTITY = 1_000_000;

function incrementCounter() {
  return Counter.findOneAndUpdate(
    { _id: COUNTER_ID },
    { $inc: { seq: 1 } },
    { returnDocument: 'after' }
  );
}

/**
 * The next `ORD-000001` style number. Numbers are never reused, even after the
 * newest order is deleted. The first call continues from existing orders.
 */
export async function nextOrderNumber() {
  let counter = await incrementCounter();

  if (!counter) {
    const last = await Order.findOne({ orderNumber: /^ORD-\d+$/ })
      .sort({ orderNumber: -1 })
      .select('orderNumber')
      .lean();
    try {
      await Counter.create({
        _id: COUNTER_ID,
        seq: last ? parseInt(last.orderNumber.slice(4), 10) : 0,
      });
    } catch (error) {
      // Another request created it first; its value is just as good.
      if (error?.code !== 11000) throw error;
    }
    counter = await incrementCounter();
  }

  return `ORD-${String(counter.seq).padStart(6, '0')}`;
}

/** Puts quantities back into stock. */
export function restoreStock(items) {
  return Promise.all(
    items.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
    )
  );
}

/**
 * Takes quantities out of stock, all or nothing. Each decrement only applies
 * while enough is left, so two requests cannot both sell the last unit.
 */
export async function reserveStock(items) {
  // The same product can be on several rows; it must be checked as one amount.
  const totals = new Map();
  for (const item of items) {
    const key = String(item.product);
    const entry = totals.get(key) || { product: item.product, title: item.title, quantity: 0 };
    entry.quantity += item.quantity;
    totals.set(key, entry);
  }

  const taken = [];
  try {
    for (const entry of totals.values()) {
      const result = await Product.updateOne(
        { _id: entry.product, stock: { $gte: entry.quantity } },
        { $inc: { stock: -entry.quantity } }
      );
      if (result.modifiedCount === 0) {
        const current = await Product.findById(entry.product).select('stock').lean();
        throw new HttpError(
          409,
          `"${entry.title}" omborda yetarli emas: ${current?.stock ?? 0} dona bor, ${entry.quantity} dona kerak`
        );
      }
      taken.push(entry);
    }
  } catch (error) {
    await restoreStock(taken);
    throw error;
  }
}

/**
 * Turns requested `{ product, quantity }` rows into order items. Title and price
 * come from the database, so a tampered request cannot set its own price.
 */
export async function buildOrderItems(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(400, "Buyurtmada kamida bitta mahsulot bo'lishi kerak");
  }
  if (rows.length > 100) {
    throw new HttpError(400, "Bitta buyurtmada 100 tadan ortiq qator bo'lmasligi kerak");
  }

  const products = await Product.find({ _id: { $in: rows.map((row) => String(row?.product)) } })
    .select('title price')
    .lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));

  return rows.map((row) => {
    const product = byId.get(String(row.product));
    if (!product) {
      throw new HttpError(400, "Tanlangan mahsulot topilmadi. Sahifani yangilab, qayta tanlang.");
    }
    const quantity = Number(row.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new HttpError(400, `"${product.title}" soni musbat butun son bo'lishi kerak`);
    }
    return { product: product._id, title: product.title, price: product.price, quantity };
  });
}
