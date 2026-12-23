import { createServer } from 'node:http';
import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

const cloud = vi.hoisted(() => ({ upload: null }));
vi.mock('next-auth/next', () => ({ getServerSession: async () => ({ user: { email: 'admin@example.com' } }) }));
vi.mock('@/pages/api/auth/[...nextauth]', () => ({ authOptions: {} }));
vi.mock('@/lib/mongoose', () => ({ default: async () => {} }));
vi.mock('cloudinary', () => ({ v2: { config: () => {}, uploader: { upload: (...args) => cloud.upload(...args) } } }));
for (const name of ['Product', 'Order', 'Setting']) {
  vi.doMock(`@/models/${name}`, async () => ({ default: (await import('./fakeModel')).fakeModel(name) }));
}

// Loaded after the mocks above are registered.
const { default: Product } = await import('@/models/Product');
const { default: Order } = await import('@/models/Order');
const routes = {
  '/import': (await import('@/pages/api/products/import')).default,
  '/export': (await import('@/pages/api/products/export')).default,
  '/orders': (await import('@/pages/api/orders/export')).default,
  '/upload': (await import('@/pages/api/upload')).default,
};

let server;
let base;
beforeAll(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    req.query = Object.fromEntries(url.searchParams);
    res.status = (code) => ((res.statusCode = code), res);
    res.json = (value) => res.end(JSON.stringify(value));
    res.send = (value) => res.end(value);
    routes[url.pathname](req, res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => server.close());

beforeEach(() => {
  process.env.ADMIN_EMAILS = 'admin@example.com';
  process.env.CLOUDINARY_CLOUD_NAME = 'demo';
  Order.reset();
  Product.reset([{ _id: 'a', title: 'Bor', price: 5, stock: 1, sku: 'S1', category: 'Mebel' }]);
});

async function sheet(rows) {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet('M').addRows(rows);
  return new Blob([await workbook.xlsx.writeBuffer()]);
}
async function post(path, blob, name, fields = {}) {
  const body = new FormData();
  body.append('file', blob, name);
  Object.entries(fields).forEach(([key, value]) => body.append(key, value));
  const response = await fetch(base + path, { method: 'POST', body });
  return { status: response.status, body: await response.json() };
}
async function openSheet(path) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await (await fetch(base + path)).arrayBuffer());
  return workbook;
}

it('previews without saving, then imports the valid rows', async () => {
  const file = await sheet([['Nomi', 'Narxi', 'SKU'], ['Yangi', 10, 'S2'], ['Takror', 10, 'S1']]);
  const preview = await post('/import', file, 'a.xlsx', { dryRun: 'true' });
  expect(preview.body.data).toMatchObject({ validCount: 1, invalid: [{ rowNumber: 3 }] });
  expect(Product.all()).toHaveLength(1);

  const saved = await post('/import', file, 'a.xlsx');
  expect(saved.body.data).toMatchObject({ insertedCount: 1, failedCount: 0 });
  expect(Product.all().map((p) => p.title)).toEqual(['Bor', 'Yangi']);
});

it('reads CSV and explains unreadable files', async () => {
  const csv = await post('/import', new Blob(['Nomi,Narxi\nA,5\n']), 'a.csv', { dryRun: 'true' });
  expect(csv.body.data.validCount).toBe(1);
  expect((await post('/import', new Blob(['not a zip']), 'a.xlsx')).status).toBe(400);
  expect((await post('/import', new Blob(['x']), 'a.pdf')).status).toBe(400);
});

it('refuses files over 5MB and leaves nothing on disk', async () => {
  const before = readdirSync(tmpdir()).length;
  const result = await post('/import', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), 'a.xlsx');
  expect(result.status).toBe(413);
  await vi.waitFor(() => expect(readdirSync(tmpdir()).length).toBeLessThanOrEqual(before));
});

it('serves the template', async () => {
  expect((await openSheet('/import')).worksheets[0].getCell('A1').value).toBe('Nomi');
});

it('exports only the filtered products', async () => {
  Product.reset([{ title: 'A', price: 1, stock: 2, category: 'Mebel' }, { title: 'B', price: 1, stock: 2, category: 'Boshqa' }]);
  const exported = (await openSheet('/export?category=Mebel')).worksheets[0];
  expect(exported.rowCount).toBe(2);
  expect(exported.getCell('A2').value).toBe('A');
});

it('exports orders with a sheet of sold items', async () => {
  Order.reset([{ orderNumber: 'ORD-000001', status: 'Kutilmoqda', customerName: 'Ali', totalAmount: 6, items: [{ title: 'A', price: 3, quantity: 2 }] }]);
  const workbook = await openSheet('/orders');
  expect(workbook.worksheets).toHaveLength(2);
  expect(workbook.worksheets[1].getCell('H2').value).toBe(6);
});

it('uploads pictures and refuses other files', async () => {
  cloud.upload = vi.fn(async () => ({ secure_url: 'https://res.cloudinary.com/a.png' }));
  const image = await post('/upload', new Blob(['x'], { type: 'image/png' }), 'a.png');
  expect(image.body.url).toBe('https://res.cloudinary.com/a.png');
  expect((await post('/upload', new Blob(['x'], { type: 'text/html' }), 'a.html')).status).toBe(400);
  expect(cloud.upload).toHaveBeenCalledTimes(1);
});
