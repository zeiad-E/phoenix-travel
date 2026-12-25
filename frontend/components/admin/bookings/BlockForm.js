import Field from '@/components/ui/Field';
import { addDays } from '@/lib/dates';
import { fill } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { toNumber, toText, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Row } from '../kit';
import kit from '../kit.module.css';

/** Closes nights of a room or apartment. People say the last night; the API wants the day after it. */
export default function BlockForm({ item, start = '', onDone, children }) {
  const { w } = useAdmin();
  const form = useForm({ startDate: start, last: start, quantity: '1', note: '' });
  const send = async ({ startDate, last, quantity, note }) => {
    await adminApi(`/items/${item.id}/blocks`, { body: { startDate, endDate: addDays(last, 1), quantity: toNumber(quantity) ?? 1, note: toText(note) } });
    onDone();
  };
  return (
    <form className={kit.fields} onSubmit={form.submit(send, w.calendar.blockedDone)}>
      <p>{w.calendar.blockText}</p>
      <Row>
        <Field label={w.calendar.firstNight} type="date" required {...form.field('startDate')} />
        <Field label={w.calendar.lastNight} type="date" required min={form.value.startDate} {...form.field('last')} error={form.error('endDate')} />
        {item.stockQuantity > 1 && <Field label={w.calendar.units} type="number" min="1" max={item.stockQuantity} required {...form.field('quantity')} />}
      </Row>
      <Field label={fill(w.common.optional, { label: w.calendar.note })} maxLength={200} {...form.field('note')} />
      <div className={kit.actions}>
        <button className="button" disabled={form.busy}>{form.busy ? w.common.saving : w.calendar.block}</button>
        {children}
      </div>
    </form>
  );
}
