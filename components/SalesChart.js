import { useState } from 'react';
import { formatCompact, formatDay, formatMoney } from '@/lib/format';

/** Sales per day. Pointing at, tapping or tabbing to a bar shows that day. */
export default function SalesChart({ days, currency, titleId }) {
  const [selected, setSelected] = useState(null);
  const max = Math.max(...days.map((day) => day.total));
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const count = days.reduce((sum, day) => sum + day.count, 0);
  const day = selected === null ? null : days[selected];

  return (
    <>
      <h2 id={titleId} className="font-bold">Oxirgi {days.length} kunlik savdo</h2>
      <div aria-live="polite" className="mt-2">
        <p className="text-3xl font-bold tracking-tight tabular-nums">
          {formatMoney(day ? day.total : total, currency)}
        </p>
        <p className="text-sm text-slate-600">
          {day ? `${formatDay(day.date)} kuni, ${day.count} ta buyurtma` : `${count} ta buyurtma`}
        </p>
      </div>

      <div className="mt-5 flex gap-2">
        <div aria-hidden="true" className="flex h-40 w-14 shrink-0 flex-col justify-between text-right text-xs tabular-nums text-slate-600">
          <span>{max > 0 && formatCompact(max)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex h-40 border-b border-slate-400" onMouseLeave={() => setSelected(null)}>
            {days.map((d, i) => (
              <button
                key={d.date}
                type="button"
                aria-label={`${formatDay(d.date)}: ${formatMoney(d.total, currency)}, ${d.count} ta buyurtma`}
                onMouseEnter={() => setSelected(i)}
                onFocus={() => setSelected(i)}
                onBlur={() => setSelected(null)}
                onClick={() => setSelected(i)}
                className="flex h-full min-w-0 flex-1 items-end px-[2px] focus-visible:ring-inset focus-visible:ring-offset-0 sm:px-1"
              >
                <span
                  style={{ height: max > 0 && d.total > 0 ? `max(3px, ${(d.total / max) * 100}%)` : 0 }}
                  className={`w-full rounded-t-sm transition-colors ${
                    selected === null || selected === i ? 'bg-cobalt-600' : 'bg-cobalt-200'
                  }`}
                />
              </button>
            ))}
          </div>
          <div aria-hidden="true" className="mt-1.5 flex justify-between text-xs tabular-nums text-slate-600">
            <span>{formatDay(days[0].date)}</span>
            <span>{formatDay(days.at(-1).date)}</span>
          </div>
        </div>
      </div>
    </>
  );
}
