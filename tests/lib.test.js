import ExcelJS from 'exceljs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAdminEmail } from '@/lib/admin';
import { changedFields } from '@/lib/changedFields';
import { buildSheet } from '@/lib/excelExport';
import { thumbnailUrl } from '@/lib/images';
import { buildImportReport, parseNumber, TEMPLATE_EXAMPLE_ROWS, TEMPLATE_HEADERS } from '@/lib/productImport';
import Product from '@/models/Product';

afterEach(() => vi.unstubAllEnvs());

describe('admin list', () => {
  it('fails closed in production', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('ADMIN_EMAILS', '');
    vi.stubEnv('NODE_ENV', 'production');
    expect(isAdminEmail('a@x.uz')).toBe(false);
  });
  it('matches whole addresses in any letter case', () => {
    vi.stubEnv('ADMIN_EMAILS', 'a@x.uz, Boss@X.uz');
    expect(['A@x.uz', 'boss@x.uz', 'b@x.uz', 'aa@x.uz', '', undefined].map(isAdminEmail))
      .toEqual([true, true, false, false, false, false]);
  });
});

describe('import', () => {
  it.each([
    ['5 000 000', 5000000], ['1,200,000', 1200000], ['1.500.000', 1500000], ['1234,50', 1234.5],
    ["5 000 000 so'm", 5000000], ['250000 UZS', 250000], [12, 12], [{ formula: 'A1', result: 7 }, 7],
    ['arzon', null], ['', null], [{ formula: 'A1' }, null],
  ])('reads %j as %s', (value, expected) => expect(parseNumber(value)).toBe(expected));

  it('reports each bad row with its number', () => {
    const report = buildImportReport(
      [
        ['Nomi', 'Narxi', 'Miqdor', 'SKU', 'Rasmlar', 'Rang'],
        ['A', 1, 2, 'S1', 'https://x.uz/a.jpg'],
        ['', 1], ['B', 'arzon'], ['C', 1, -1], ['D', 1, 1, 'S1'], ['E', 1, 1, 'DB'],
        ['F', 1, 1, '', 'javascript:alert(1)'],
      ],
      { existingSkus: new Set(['DB']) }
    );
    expect(report.valid.map((p) => p.title)).toEqual(['A']);
    expect(report.invalid.map((r) => r.rowNumber)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(report.unknownHeaders).toEqual(['Rang']);
  });

  it('accepts its own template', () => {
    const report = buildImportReport([TEMPLATE_HEADERS, ...TEMPLATE_EXAMPLE_ROWS]);
    expect(report.invalid).toEqual([]);
    expect(report.valid).toHaveLength(TEMPLATE_EXAMPLE_ROWS.length);
  });

  it('reads back a sheet written by the export', async () => {
    const written = new ExcelJS.Workbook();
    buildSheet(written, 'M', [{ header: 'Nomi', key: 'title', width: 9 }, { header: "Narxi (so'm)", key: 'price', width: 9 }], [{ title: 'A', price: 5 }]);
    const read = new ExcelJS.Workbook();
    await read.xlsx.load(await written.xlsx.writeBuffer());
    const rows = [];
    read.worksheets[0].eachRow((row) => rows.push(row.values.slice(1)));
    expect(buildImportReport(rows).valid[0]).toMatchObject({ title: 'A', price: 5 });
  });
});

describe('product rules', () => {
  const problems = async (values) => {
    try {
      await new Product({ title: 'A', price: 1, ...values }).validate();
      return [];
    } catch (error) {
      return Object.keys(error.errors);
    }
  };
  it('accepts a normal product and drops a blank SKU', async () => {
    expect(await problems({ images: ['https://x.uz/a.jpg'], stock: 3 })).toEqual([]);
    expect(new Product({ sku: '' }).sku).toBeUndefined();
  });
  it('rejects unsafe pictures and impossible stock', async () => {
    expect(await problems({ images: ['javascript:alert(1)'] })).toEqual(['images']);
    expect(await problems({ stock: 1.5 })).toEqual(['stock']);
    expect(await problems({ price: -1 })).toEqual(['price']);
  });
});

it('sends only edited fields', () => {
  const before = { title: 'A', stock: 5, images: ['x'] };
  expect(changedFields(before, { title: 'B', stock: 5, images: ['x'] })).toEqual({ title: 'B' });
  expect(changedFields(before, { ...before, images: ['x', 'y'] })).toEqual({ images: ['x', 'y'] });
});

it('resizes Cloudinary pictures only', () => {
  expect(thumbnailUrl('https://res.cloudinary.com/d/image/upload/v1/a.jpg', 44))
    .toBe('https://res.cloudinary.com/d/image/upload/c_fill,w_88,h_88,f_auto,q_auto/v1/a.jpg');
  expect(thumbnailUrl('https://x.uz/a.jpg', 44)).toBe('https://x.uz/a.jpg');
});
