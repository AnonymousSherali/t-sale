import Product from '@/models/Product';
import { adminRoute, queryString } from '@/lib/apiHelpers';
import { productFilter, sortProducts } from '@/lib/productFilters';
import { getShopSettings } from '@/lib/settings';
import { ExcelJS, buildSheet, sendWorkbook, datedFilename } from '@/lib/excelExport';

async function exportProducts(req, res) {
  const { currency, lowStockThreshold } = await getShopSettings();

  // The same filters the products page applies, so the file matches the table
  // the user was looking at when they pressed Export.
  const filter = productFilter({
    search: queryString(req.query.search),
    category: queryString(req.query.category),
    stock: queryString(req.query.stock),
    lowStockThreshold,
  });
  const rows = await sortProducts(Product.find(filter), queryString(req.query.sortBy)).lean();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'E-commerce Admin';
  workbook.created = new Date();

  buildSheet(
    workbook,
    'Mahsulotlar',
    [
      { header: 'Nomi', key: 'title', width: 34 },
      { header: 'Kategoriya', key: 'category', width: 22 },
      { header: `Narxi (${currency})`, key: 'price', width: 16, numFmt: '#,##0' },
      { header: 'Miqdor', key: 'stock', width: 10, numFmt: '#,##0' },
      { header: `Umumiy qiymat (${currency})`, key: 'total', width: 20, numFmt: '#,##0' },
      { header: 'SKU', key: 'sku', width: 16 },
      { header: 'Tavsif', key: 'description', width: 44 },
      { header: 'Rasmlar', key: 'images', width: 40 },
      { header: "Qo'shilgan sana", key: 'createdAt', width: 18, numFmt: 'dd.mm.yyyy hh:mm' },
    ],
    rows.map((p) => ({
      title: p.title || '',
      category: p.category || '',
      price: p.price || 0,
      stock: p.stock || 0,
      total: (p.price || 0) * (p.stock || 0),
      sku: p.sku || '',
      description: p.description || '',
      images: (p.images || []).join(', '),
      // A real Date lets Excel sort and format it; a string would not.
      createdAt: p.createdAt ? new Date(p.createdAt) : null,
    }))
  );

  await sendWorkbook(res, workbook, datedFilename('mahsulotlar'));
}

export default adminRoute({ GET: exportProducts });
