import Product from '@/models/Product';
import { adminRoute, HttpError, pickFields, queryString } from '@/lib/apiHelpers';

const PRODUCT_FIELDS = ['title', 'description', 'price', 'category', 'images', 'stock', 'sku'];

const notFound = () => new HttpError(404, 'Mahsulot topilmadi');

async function read(req, res) {
  const product = await Product.findById(queryString(req.query.id)).lean();
  if (!product) throw notFound();
  res.status(200).json({ success: true, data: product });
}

async function update(req, res) {
  const updates = pickFields(req.body, PRODUCT_FIELDS);
  const change = { $set: updates };

  // A blank SKU is removed rather than stored as '', otherwise the unique index
  // treats every product without a SKU as having the same one.
  if (updates.sku === '' || updates.sku === null) {
    delete updates.sku;
    change.$unset = { sku: 1 };
  }

  const product = await Product.findByIdAndUpdate(queryString(req.query.id), change, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!product) throw notFound();
  res.status(200).json({ success: true, data: product });
}

async function remove(req, res) {
  const product = await Product.findByIdAndDelete(queryString(req.query.id));
  if (!product) throw notFound();
  res.status(200).json({ success: true, data: {} });
}

export default adminRoute({ GET: read, PUT: update, DELETE: remove });
