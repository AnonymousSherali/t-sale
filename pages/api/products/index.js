import Product from '@/models/Product';
import { adminRoute, parsePagination, pickFields, queryString } from '@/lib/apiHelpers';
import { productFilter, sortProducts } from '@/lib/productFilters';
import { getShopSettings } from '@/lib/settings';

const PRODUCT_FIELDS = ['title', 'description', 'price', 'category', 'images', 'stock', 'sku'];

async function list(req, res) {
  // The order form's picker: every product, but only the columns it shows.
  if (queryString(req.query.view) === 'options') {
    const data = await sortProducts(Product.find({}).select('title price stock'), 'name-az')
      .limit(5000)
      .lean();
    return res.status(200).json({ success: true, data });
  }

  const { page, limit, skip } = parsePagination(req.query);
  const stock = queryString(req.query.stock);
  const filter = productFilter({
    search: queryString(req.query.search),
    category: queryString(req.query.category),
    stock,
    lowStockThreshold: stock === 'low' ? (await getShopSettings()).lowStockThreshold : undefined,
  });

  const [data, total] = await Promise.all([
    sortProducts(
      Product.find(filter).select('title price stock category sku images'),
      queryString(req.query.sortBy)
    )
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  res.status(200).json({ success: true, data, total, page, limit });
}

async function create(req, res) {
  const product = await Product.create(pickFields(req.body, PRODUCT_FIELDS));
  res.status(201).json({ success: true, data: product });
}

export default adminRoute({ GET: list, POST: create });
