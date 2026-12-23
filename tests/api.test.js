import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ session: null }));

vi.mock('next-auth/next', () => ({ getServerSession: async () => auth.session }));
vi.mock('@/pages/api/auth/[...nextauth]', () => ({ authOptions: {} }));
vi.mock('@/lib/mongoose', () => ({ default: async () => {} }));
vi.mock('@/models/Product', async () => ({ default: (await import('./fakeModel')).fakeModel('Product') }));
vi.mock('@/models/Counter', async () => ({ default: (await import('./fakeModel')).fakeModel('Counter') }));
vi.mock('@/models/Setting', async () => ({ default: (await import('./fakeModel')).fakeModel('Setting') }));
vi.mock('@/models/Order', async (importOriginal) => {
  await importOriginal(); // registers the real schema for validation
  return { default: (await import('./fakeModel')).fakeModel('Order') };
});

import Counter from '@/models/Counter';
import Order from '@/models/Order';
import Product from '@/models/Product';
import Setting from '@/models/Setting';
import orderRoute from '@/pages/api/orders/[id]';
import ordersRoute from '@/pages/api/orders/index';
import productsRoute from '@/pages/api/products/index';
import statsRoute from '@/pages/api/stats';
import { call } from './fakeModel';

const customer = { customerName: 'Ali', customerPhone: '+998901234567', customerAddress: 'Toshkent' };
const stock = (id) => Product.all().find((p) => p._id === id).stock;
const create = (items, extra = {}) =>
  call(ordersRoute, { method: 'POST', body: { ...customer, items, ...extra } });
const setStatus = (id, status) =>
  call(orderRoute, { method: 'PUT', query: { id }, body: { status } });

beforeEach(() => {
  process.env.ADMIN_EMAILS = 'admin@example.com';
  auth.session = { user: { email: 'admin@example.com' } };
  Counter.reset();
  Order.reset();
  Setting.reset();
  Product.reset([
    { _id: 'a', title: 'Telefon', price: 100, stock: 5, category: 'Elektronika', createdAt: new Date('2026-01-02') },
    { _id: 'b', title: 'Stul (ofis)', price: 30, stock: 1, sku: 'ST-1', category: 'Mebel', createdAt: new Date('2026-01-01') },
  ]);
});

describe('access', () => {
  it('refuses visitors, non-admins and other sites', async () => {
    auth.session = null;
    expect((await call(productsRoute)).status).toBe(401);
    auth.session = { user: { email: 'stranger@example.com' } };
    expect((await call(productsRoute)).status).toBe(403);
    auth.session = { user: { email: 'admin@example.com' } };
    const forged = await call(ordersRoute, {
      method: 'POST',
      body: { ...customer, items: [{ product: 'a', quantity: 1 }] },
      headers: { 'sec-fetch-site': 'cross-site' },
    });
    expect(forged.status).toBe(403);
    expect(stock('a')).toBe(5);
  });

  it('answers unknown methods with 405 and never lets responses be cached', async () => {
    const result = await call(productsRoute, { method: 'PATCH' });
    expect(result.status).toBe(405);
    expect(result.headers['Cache-Control']).toContain('no-store');
  });

  it('does not reveal internal errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(Product, 'countDocuments').mockRejectedValue(new Error('connect ECONNREFUSED db.internal:27017'));
    const result = await call(productsRoute);
    expect(result.status).toBe(500);
    expect(JSON.stringify(result.body)).not.toContain('db.internal');
  });
});

describe('creating orders', () => {
  it('takes stock and uses the database price, not the one sent', async () => {
    const { status, body } = await create([{ product: 'a', quantity: 2, price: 1, title: 'x' }]);
    expect(status).toBe(201);
    expect(body.data).toMatchObject({ orderNumber: 'ORD-000001', totalAmount: 200 });
    expect(body.data.items[0]).toMatchObject({ title: 'Telefon', price: 100 });
    expect(stock('a')).toBe(3);
  });

  it('gives everything back when one product is short', async () => {
    const { status, body } = await create([{ product: 'a', quantity: 2 }, { product: 'b', quantity: 2 }]);
    expect(status).toBe(409);
    expect(body.error).toContain('Stul (ofis)');
    expect([stock('a'), stock('b')]).toEqual([5, 1]);
    expect(Order.all()).toHaveLength(0);
  });

  it('adds up rows of the same product', async () => {
    expect((await create([{ product: 'a', quantity: 3 }, { product: 'a', quantity: 3 }])).status).toBe(409);
    expect(stock('a')).toBe(5);
  });

  it('sells the last unit once', async () => {
    const results = await Promise.all([1, 2, 3].map(() => create([{ product: 'b', quantity: 1 }])));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(stock('b')).toBe(0);
  });

  it('leaves stock alone when customer details are missing', async () => {
    expect((await create([{ product: 'a', quantity: 1 }], { customerName: ' ' })).status).toBe(400);
    expect(stock('a')).toBe(5);
  });

  it.each([0, -1, 1.5, 'abc', null, 1e9])('rejects quantity %s', async (quantity) => {
    expect((await create([{ product: 'a', quantity }])).status).toBe(400);
    expect(stock('a')).toBe(5);
  });

  it('ignores a status sent by the client', async () => {
    const { body } = await create([{ product: 'a', quantity: 1 }], { status: 'Bekor qilindi' });
    expect(body.data.status).toBe('Kutilmoqda');
  });

  it('continues numbering from old orders and never reuses a number', async () => {
    Order.reset([{ _id: 'old', orderNumber: 'ORD-000041', status: 'Yetkazildi', items: [] }]);
    const first = await create([{ product: 'a', quantity: 1 }]);
    expect(first.body.data.orderNumber).toBe('ORD-000042');
    await call(orderRoute, { method: 'DELETE', query: { id: first.body.data._id } });
    expect((await create([{ product: 'a', quantity: 1 }])).body.data.orderNumber).toBe('ORD-000043');
  });

  it('gives simultaneous orders different numbers', async () => {
    const results = await Promise.all([1, 2, 3, 4].map(() => create([{ product: 'a', quantity: 1 }])));
    expect(new Set(results.map((r) => r.body.data.orderNumber)).size).toBe(4);
  });

  it('rejects a missing body', async () => {
    expect((await call(ordersRoute, { method: 'POST' })).status).toBe(400);
  });
});

describe('changing orders', () => {
  const order = (status) => ({
    _id: 'o', orderNumber: 'ORD-000001', status, items: [{ product: 'a', title: 'Telefon', quantity: 2 }],
  });

  it('returns stock once when cancelled twice at the same moment', async () => {
    Order.reset([order('Kutilmoqda')]);
    const results = await Promise.all([setStatus('o', 'Bekor qilindi'), setStatus('o', 'Bekor qilindi')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(stock('a')).toBe(7);
  });

  it('takes stock again when reactivated, and refuses when it is gone', async () => {
    Order.reset([order('Bekor qilindi')]);
    expect((await setStatus('o', 'Tasdiqlandi')).status).toBe(200);
    expect(stock('a')).toBe(3);

    Order.reset([{ ...order('Bekor qilindi'), items: [{ product: 'b', title: 'Stul', quantity: 2 }] }]);
    expect((await setStatus('o', 'Tasdiqlandi')).status).toBe(409);
    expect(Order.all()[0].status).toBe('Bekor qilindi');
  });

  it.each([
    ['Kutilmoqda', 7],
    ['Yetkazildi', 5],
    ['Bekor qilindi', 5],
  ])('deleting a "%s" order leaves %i in stock', async (status, expected) => {
    Order.reset([order(status)]);
    expect((await call(orderRoute, { method: 'DELETE', query: { id: 'o' } })).status).toBe(200);
    expect(stock('a')).toBe(expected);
  });
});

describe('lists', () => {
  const titles = async (query) => (await call(productsRoute, { query })).body.data.map((p) => p.title);

  it('pages, sorts and filters products', async () => {
    expect(await titles({ sortBy: 'price-low' })).toEqual(['Stul (ofis)', 'Telefon']);
    expect(await titles({ limit: '1', page: '2' })).toEqual(['Stul (ofis)']);
    expect(await titles({ category: 'Mebel' })).toEqual(['Stul (ofis)']);
    expect(await titles({ stock: 'low' })).toHaveLength(2);
    expect(await titles({ stock: 'out' })).toHaveLength(0);
    const page = await call(productsRoute, { query: { limit: '1' } });
    expect(page.body.total).toBe(2);
  });

  it('searches text literally, by name or SKU', async () => {
    expect(await titles({ search: 'stul (OFIS)' })).toEqual(['Stul (ofis)']);
    expect(await titles({ search: 'st-1' })).toEqual(['Stul (ofis)']);
    expect(await titles({ search: '.*' })).toEqual([]);
    expect(await titles({ search: ['tele', 'x'] })).toEqual(['Telefon']);
  });

  it('counts orders by status', async () => {
    Order.reset([
      { _id: '1', customerName: 'Ali', status: 'Kutilmoqda' },
      { _id: '2', customerName: 'Vali', status: 'Yetkazildi' },
    ]);
    const { body } = await call(ordersRoute, { query: { status: 'Yetkazildi' } });
    expect(body.total).toBe(1);
    expect(body.statusCounts).toEqual({ Kutilmoqda: 1, Yetkazildi: 1 });
  });
});

describe('dashboard', () => {
  it('adds up stock and sales in shop time', async () => {
    vi.useFakeTimers({ now: new Date('2026-03-10T12:00:00Z'), toFake: ['Date'] });
    Product.reset([
      { _id: 'a', title: 'A', price: 100, stock: 20, category: 'Mebel' },
      { _id: 'b', title: 'B', price: 10, stock: 0 },
    ]);
    Order.reset([
      // 20:00 UTC on the 9th is already the 10th in Tashkent.
      { _id: '1', status: 'Kutilmoqda', totalAmount: 50, createdAt: new Date('2026-03-09T20:00:00Z') },
      { _id: '2', status: 'Bekor qilindi', totalAmount: 999, createdAt: new Date('2026-03-10T10:00:00Z') },
      { _id: '3', status: 'Yetkazildi', totalAmount: 7, createdAt: new Date('2025-01-01T10:00:00Z') },
    ]);
    const { data } = (await call(statsRoute)).body;
    vi.useRealTimers();

    expect(data).toMatchObject({
      totalProducts: 2, totalValue: 2000, totalStock: 20, lowStockProducts: 1, outOfStockProducts: 1,
      totalOrders: 3, totalRevenue: 57,
    });
    expect(data.categories).toEqual([{ name: 'Boshqa', count: 1 }, { name: 'Mebel', count: 1 }]);
    expect(data.salesByDay).toHaveLength(14);
    expect(data.salesByDay.at(-1)).toEqual({ date: '2026-03-10', total: 50, count: 1 });
    expect(data.salesByDay.at(-2).total).toBe(0);
  });

  it('works for an empty shop', async () => {
    Product.reset();
    expect((await call(statsRoute)).body.data).toMatchObject({ totalProducts: 0, totalOrders: 0, totalRevenue: 0 });
  });
});
