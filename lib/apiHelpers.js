import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/pages/api/auth/[...nextauth]';
import { isAdminEmail } from '@/lib/admin';
import dbConnect from '@/lib/mongoose';

/** An error whose message is safe and useful to show to the user. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

/**
 * Wraps an API route: `adminRoute({ GET: fn, POST: fn })`.
 *
 * Every route goes through the same steps in the same order — method check,
 * cross-site check, admin session, database, handler, error response — so a new
 * route cannot forget one of them. Pass `{ db: false }` when no database is needed.
 */
export function adminRoute(handlers, { db = true } = {}) {
  return async function handler(req, res) {
    // Responses hold customer data; no browser or proxy may keep a copy.
    res.setHeader('Cache-Control', 'private, no-store');

    const handle = Object.hasOwn(handlers, req.method) ? handlers[req.method] : null;
    if (!handle) {
      res.setHeader('Allow', Object.keys(handlers));
      return res
        .status(405)
        .json({ success: false, error: `${req.method} usuli qo'llab-quvvatlanmaydi` });
    }

    try {
      // Browsers set this header themselves and scripts cannot forge it. It backs
      // up the SameSite cookie against another site submitting forms as the admin.
      if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
        throw new HttpError(403, "Boshqa saytdan kelgan so'rov rad etildi");
      }

      const session = await getServerSession(req, res, authOptions);
      if (!session) throw new HttpError(401, 'Tizimga kirish talab qilinadi');
      // Checked on every request, so removing an address from ADMIN_EMAILS takes
      // effect at once instead of when that person's session expires.
      if (!isAdminEmail(session.user?.email)) {
        throw new HttpError(403, "Bu akkauntga admin panelga kirish ruxsati yo'q");
      }

      if (db) await dbConnect();
      await handle(req, res, session);
    } catch (error) {
      sendError(res, error);
    }
  };
}

/**
 * Copies only the allowed keys out of a request body so clients cannot set
 * fields the API never meant to expose (_id, orderNumber, timestamps, ...).
 */
export function pickFields(body, allowedFields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, "So'rov ma'lumotlari noto'g'ri formatda");
  }
  const result = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) result[field] = body[field];
  }
  return result;
}

/** A query parameter as a string; repeated parameters arrive as arrays. */
export function queryString(value) {
  const single = Array.isArray(value) ? value[0] : value;
  return single === undefined || single === null ? '' : String(single);
}

/** Reads `page` and `limit`, clamped so a client cannot ask for everything. */
export function parsePagination(query, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const page = Math.max(1, Math.floor(Number(queryString(query.page))) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, Math.floor(Number(queryString(query.limit))) || defaultLimit)
  );
  return { page, limit, skip: (page - 1) * limit };
}

/** Maps an error to a status and a message that is safe to send. */
export function describeError(error) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };

  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0];
    return {
      status: 409,
      message:
        field === 'sku'
          ? 'Bu SKU allaqachon mavjud. Boshqa SKU kiriting.'
          : 'Bunday yozuv allaqachon mavjud.',
    };
  }
  if (error?.name === 'ValidationError') {
    return {
      status: 400,
      message: Object.values(error.errors)
        .map((e) => (e.name === 'CastError' ? "Noto'g'ri ma'lumot formati" : e.message))
        .join(', '),
    };
  }
  if (error?.name === 'CastError') {
    return { status: 400, message: "Noto'g'ri ma'lumot formati." };
  }
  if (error?.httpCode === 413) {
    return { status: 413, message: 'Fayl hajmi 5MB dan oshmasligi kerak' };
  }
  // Driver and library messages can name hosts, collections and paths.
  return { status: 500, message: "Serverda xatolik yuz berdi. Birozdan so'ng qayta urinib ko'ring." };
}

export function sendError(res, error) {
  const { status, message } = describeError(error);
  if (!(error instanceof HttpError) && status >= 500) console.error(error);
  if (res.headersSent) return res.end();
  res.status(status).json({ success: false, error: message });
}
