import { useState } from 'react';
import Field from '@/components/ui/Field';
import { addDays } from '@/lib/dates';
import { fill, formatPrice, formatTime } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { shortDate } from '@/lib/admin/bookings';
import { toText, useAction, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import BlockForm from '../bookings/BlockForm';
import { Icon } from '../icons';
import { Chip, Dialog, Empty, FormCheck, Row, Section, Table, TwoLang } from '../kit';
import kit from '../kit.module.css';

/** The lists that belong to one service. Each row is saved on its own, apart from the form above. */
function PartList({ item, part, title, text, empty, head, rows, cells, Form, editable = true }) {
  const { w, ask } = useAdmin();
  const [run, busy] = useAction();
  const [open, setOpen] = useState(null); // a row, or {} for a new one
  const remove = async (row) => {
    const sure = await ask({ title: fill(w.common.sureDelete, { name: cells(row).name }), text: w.common.noUndo, action: w.common.delete });
    if (sure) run(() => adminApi(`/${part}/${row.id}`, { method: 'DELETE' }), w.common.deleted);
  };
  const save = (row) => (body) => adminApi(row.id ? `/${part}/${row.id}` : `/items/${item.id}/${part}`, { method: row.id ? 'PATCH' : 'POST', body });

  return (
    <Section title={title} text={text} id={part}>
      {rows.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <Table
          named
          label={title}
          head={[...head, w.common.actions]}
          rows={rows.map((row) => {
            const { name, rest } = cells(row);
            return {
              key: row.id,
              cells: [
                name,
                ...rest,
                <span key="actions" className={kit.actions}>
                  {editable && <button type="button" className={kit.icon} aria-label={`${w.common.edit}: ${name}`} onClick={() => setOpen(row)}><Icon name="edit" /></button>}
                  <button type="button" className={kit.icon} aria-label={`${w.common.delete}: ${name}`} disabled={busy} onClick={() => remove(row)}><Icon name="trash" /></button>
                </span>,
              ],
            };
          })}
        />
      )}
      <div className={kit.actions}>
        <button type="button" className="button" data-kind="quiet" onClick={() => setOpen({})}><Icon name="plus" />{w.common.add}</button>
      </div>
      {open && (
        <Dialog title={title} onClose={() => setOpen(null)}>
          <Form item={item} row={open} save={save(open)} onDone={() => setOpen(null)} />
        </Dialog>
      )}
    </Section>
  );
}

function PartForm({ start, toBody, save, onDone, children }) {
  const { w } = useAdmin();
  const form = useForm(start);
  const send = async (value) => {
    await save(toBody(value));
    onDone();
  };
  return (
    <form className={kit.fields} onSubmit={form.submit(send)}>
      {children(form)}
      <div className={kit.actions}><button className="button" disabled={form.busy}>{form.busy ? w.common.saving : w.common.save}</button></div>
    </form>
  );
}

const Money = ({ form, name, label, ...rest }) => {
  const { w } = useAdmin();
  return <Field label={`${label} (${w.common.egp})`} inputMode="decimal" dir="ltr" {...form.field(name)} {...rest} />;
};

const OpenChip = ({ active }) => {
  const { w } = useAdmin();
  return <Chip tone={active ? 'good' : 'off'}>{active ? w.items.open : w.items.shut}</Chip>;
};

// ── Routes of a car ─────────────────────────────────────────────────────────────────────

function RouteForm({ row, ...rest }) {
  const { w } = useAdmin();
  const { from = {}, to = {}, price = '', roundTripPrice = '', active = true, sortOrder = 0 } = row;
  return (
    <PartForm {...rest} start={{ from, to, price, roundTripPrice, active, sortOrder }} toBody={(value) => ({ ...value, roundTripPrice: toText(value.roundTripPrice), sortOrder: Number(value.sortOrder) || 0 })}>
      {(form) => (
        <>
          <TwoLang form={form} name="from" label={w.items.from} required maxLength={200} />
          <TwoLang form={form} name="to" label={w.items.to} required maxLength={200} />
          <Row>
            <Money form={form} name="price" label={w.items.oneWayPrice} required />
            <Money form={form} name="roundTripPrice" label={w.items.roundPrice} />
            <Field label={w.common.sortOrder} type="number" {...form.field('sortOrder')} />
          </Row>
          <FormCheck form={form} name="active" label={w.items.open} />
        </>
      )}
    </PartForm>
  );
}

export function Routes({ item }) {
  const { w, t, lang } = useAdmin();
  return (
    <PartList
      item={item} part="routes" rows={item.routes} Form={RouteForm}
      title={w.items.routes} empty={w.items.routesEmpty}
      head={[w.bookings.route, w.items.oneWayPrice, w.items.roundPrice, w.common.status]}
      cells={(row) => ({
        name: `${t(row.from)} – ${t(row.to)}`,
        rest: [formatPrice(row.price, lang), row.roundTripPrice && formatPrice(row.roundTripPrice, lang), <OpenChip key="open" active={row.active} />],
      })}
    />
  );
}

// ── Start times of a trip ───────────────────────────────────────────────────────────────

function SlotForm({ row, ...rest }) {
  const { w } = useAdmin();
  const { startTime = '', label, active = true } = row;
  return (
    <PartForm {...rest} start={{ startTime, label: label ?? {}, active }} toBody={(value) => value}>
      {(form) => (
        <>
          <Row><Field label={w.items.startTime} type="time" required {...form.field('startTime')} /></Row>
          <TwoLang form={form} name="label" label={fill(w.common.optional, { label: w.items.slotLabel })} maxLength={100} />
          <FormCheck form={form} name="active" label={w.items.open} />
        </>
      )}
    </PartForm>
  );
}

export function Slots({ item }) {
  const { w, t, lang } = useAdmin();
  return (
    <PartList
      item={item} part="slots" rows={item.timeSlots} Form={SlotForm}
      title={w.items.slots} empty={w.items.slotsEmpty}
      head={[w.items.startTime, w.items.slotLabel, w.common.status]}
      cells={(row) => ({ name: formatTime(row.startTime, lang), rest: [t(row.label), <OpenChip key="open" active={row.active} />] })}
    />
  );
}

// ── Prices for some dates, and closed dates. The API's end is the day after the last night. ──

const lastNight = ({ endDate }) => (endDate ? addDays(endDate, -1) : '');

function PriceRuleForm({ row, ...rest }) {
  const { w } = useAdmin();
  const { startDate = '', price = '', label } = row;
  return (
    <PartForm
      {...rest}
      start={{ startDate, last: lastNight(row), price, label: label ?? '' }}
      toBody={(value) => ({ startDate: value.startDate, endDate: addDays(value.last, 1), price: value.price, label: toText(value.label) })}
    >
      {(form) => (
        <>
          <Row>
            <Field label={w.calendar.firstNight} type="date" required {...form.field('startDate')} />
            <Field label={w.calendar.lastNight} type="date" required min={form.value.startDate} {...form.field('last')} error={form.error('endDate')} />
            <Money form={form} name="price" label={w.items.rulePrice} required />
          </Row>
          <Field label={fill(w.common.optional, { label: w.items.ruleLabel })} maxLength={60} {...form.field('label')} />
        </>
      )}
    </PartForm>
  );
}

function usePeriod() {
  const { w, lang } = useAdmin();
  return (row) => fill(w.items.period, { from: shortDate(row.startDate, lang), to: shortDate(lastNight(row), lang) });
}

export function PriceRules({ item }) {
  const { w, lang } = useAdmin();
  const period = usePeriod();
  return (
    <PartList
      item={item} part="price-rules" rows={item.priceRules} Form={PriceRuleForm}
      title={w.items.priceRules} empty={w.items.priceRulesEmpty}
      head={[w.bookings.dates, w.items.rulePrice, w.items.ruleLabel]}
      cells={(row) => ({ name: period(row), rest: [formatPrice(row.price, lang), row.label] })}
    />
  );
}

export function Blocks({ item }) {
  const { w } = useAdmin();
  const period = usePeriod();
  return (
    <PartList
      item={item} part="blocks" rows={item.blocks} Form={BlockForm} editable={false}
      title={w.items.blocks} text={w.calendar.blockText} empty={w.items.blocksEmpty}
      head={[w.bookings.dates, w.calendar.units, w.calendar.note]}
      cells={(row) => ({ name: period(row), rest: [item.stockQuantity > 1 ? row.quantity : '', row.note] })}
    />
  );
}
