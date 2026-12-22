import ExcelJS from 'exceljs';
import Product from '@/models/Product';
import { adminRoute, HttpError } from '@/lib/apiHelpers';
import { withUploadedFile } from '@/lib/uploads';
import {
  buildImportReport,
  TEMPLATE_HEADERS,
  TEMPLATE_EXAMPLE_ROWS,
} from '@/lib/productImport';

export const config = {
  api: { bodyParser: false },
};

const MAX_ROWS = 2000;

/** Builds the blank sheet users download to see the expected columns. */
async function sendTemplate(req, res) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Mahsulotlar');

  sheet.addRow(TEMPLATE_HEADERS);
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE5E7EB' },
  };

  TEMPLATE_EXAMPLE_ROWS.forEach((row) => sheet.addRow(row));

  sheet.columns = [
    { width: 32 }, { width: 14 }, { width: 22 },
    { width: 36 }, { width: 10 }, { width: 14 }, { width: 30 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="mahsulotlar-namuna.xlsx"');
  res.status(200).send(Buffer.from(buffer));
}

/** Parses the uploaded workbook into an array of raw cell rows. */
async function readRows(filepath, isCsv) {
  const workbook = new ExcelJS.Workbook();

  if (isCsv) {
    await workbook.csv.readFile(filepath);
  } else {
    await workbook.xlsx.readFile(filepath);
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const rows = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    // row.values is 1-based with a leading hole; drop it to get real indexes.
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    rows.push(values);
  });

  return rows;
}

async function importProducts(req, res) {
  await withUploadedFile(req, async (file, fields) => {
    const name = (file.originalFilename || '').toLowerCase();
    const isCsv = name.endsWith('.csv');
    if (!isCsv && !name.endsWith('.xlsx')) {
      throw new HttpError(400, 'Faqat .xlsx yoki .csv fayllar qabul qilinadi');
    }

    let rows;
    try {
      rows = await readRows(file.filepath, isCsv);
    } catch {
      throw new HttpError(
        400,
        "Faylni o'qib bo'lmadi. U buzilgan yoki qo'llab-quvvatlanmaydigan formatda."
      );
    }
    if (rows.length < 2) {
      throw new HttpError(
        400,
        "Faylda ma'lumot yo'q. Birinchi qator ustun nomlari, keyingilari mahsulotlar bo'lishi kerak."
      );
    }
    if (rows.length - 1 > MAX_ROWS) {
      throw new HttpError(
        400,
        `Bir faylda ${MAX_ROWS} tadan ortiq mahsulot bo'lmasligi kerak (${rows.length - 1} ta topildi)`
      );
    }

    const existingSkus = new Set(await Product.distinct('sku', { sku: { $type: 'string' } }));
    const report = buildImportReport(rows, { existingSkus });
    if (report.fatal) throw new HttpError(400, report.fatal);

    const summary = {
      total: rows.length - 1,
      validCount: report.valid.length,
      invalid: report.invalid,
      warnings: report.warnings,
      unknownHeaders: report.unknownHeaders,
      preview: report.valid.slice(0, 5),
    };

    // The client sends the same file twice: once to preview, once to confirm.
    if (fields.dryRun?.[0] === 'true') {
      return res.status(200).json({ success: true, dryRun: true, data: summary });
    }
    if (report.valid.length === 0) {
      throw new HttpError(400, "Import qilinadigan yaroqli qator yo'q");
    }

    // ordered:false keeps going past a row the database rejects, so one bad
    // record does not discard the rest of the file.
    let insertedCount;
    try {
      insertedCount = (await Product.insertMany(report.valid, { ordered: false })).length;
    } catch (error) {
      if (!error?.writeErrors?.length) throw error;
      insertedCount = error.insertedDocs?.length ?? 0;
    }

    const failedCount = report.valid.length - insertedCount;
    res.status(200).json({
      success: true,
      data: {
        ...summary,
        insertedCount,
        failedCount,
        message:
          failedCount > 0
            ? `${insertedCount} ta mahsulot qo'shildi, ${failedCount} tasi bazaga yozilmadi`
            : `${insertedCount} ta mahsulot qo'shildi`,
      },
    });
  });
}

export default adminRoute({ GET: sendTemplate, POST: importProducts });
