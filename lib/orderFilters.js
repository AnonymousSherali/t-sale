import { ORDER_STATUSES } from '@/lib/orderStatus';
import { escapeRegex } from '@/lib/productFilters';

export function orderFilter({ search = '', status = '' } = {}) {
  const filter = {};
  const text = search.trim().slice(0, 100);
  if (text) {
    const pattern = { $regex: escapeRegex(text), $options: 'i' };
    filter.$or = [{ orderNumber: pattern }, { customerName: pattern }, { customerPhone: pattern }];
  }
  if (ORDER_STATUSES.includes(status)) filter.status = status;
  return filter;
}
