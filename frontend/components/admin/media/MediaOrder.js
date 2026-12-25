import { useState } from 'react';
import { fill } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { SaveBar, Section, Thumb } from '../kit';
import kit from '../kit.module.css';
import s from './media.module.css';
import MediaPicker from './MediaPicker';

/** The photos of a service or hotel: which ones, in what order, and the cover. Saved on its own. */
export default function MediaOrder({ path, media }) {
  const { w, t } = useAdmin();
  const form = useForm({ media });
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(null);
  const [over, setOver] = useState(null);
  const list = form.value.media;
  const set = (next) => form.put('media', next);

  const move = (from, to) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    set(next);
  };
  const remove = (at) => {
    const next = list.filter((_, i) => i !== at);
    set(list[at].isCover && next.length ? next.map((entry, i) => ({ ...entry, isCover: i === 0 })) : next);
  };
  const add = (chosen) => {
    setOpen(false);
    const next = [...list, ...chosen.filter(({ id }) => !list.some((entry) => entry.id === id)).map((entry) => ({ ...entry, isCover: false }))];
    if (!next.some((entry) => entry.isCover)) next[0] = { ...next[0], isCover: true };
    set(next);
  };
  const send = async () => {
    await adminApi(path, { method: 'PUT', body: { items: list.map(({ id, isCover }) => ({ mediaId: id, isCover: Boolean(isCover) })) } });
  };

  return (
    <form onSubmit={form.submit(send)}>
      <Section title={w.items.photos} text={w.media.orderHint} id="photos">
        <ul className={s.order}>
          {list.map((entry, i) => (
            <li
              key={entry.id}
              draggable
              data-held={held === i || undefined}
              data-over={(over === i && held !== i) || undefined}
              onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setHeld(i); }}
              onDragEnd={() => { setHeld(null); setOver(null); }}
              onDragOver={(e) => { if (held !== null) { e.preventDefault(); setOver(i); } }}
              onDrop={(e) => { e.preventDefault(); if (held !== null) move(held, i); }}
            >
              <Thumb media={entry} />
              <div>
                <button type="button" className={kit.icon} disabled={i === 0} aria-label={`${w.media.earlier}: ${t(entry.alt) || fill(w.media.file, { n: i + 1 })}`} onClick={() => move(i, i - 1)}><Icon name="back" flip /></button>
                <button type="button" className={kit.icon} aria-label={`${w.common.remove}: ${t(entry.alt) || fill(w.media.file, { n: i + 1 })}`} onClick={() => remove(i)}><Icon name="trash" /></button>
                <button type="button" className={`${kit.icon} ${kit.turned}`} disabled={i === list.length - 1} aria-label={`${w.media.later}: ${t(entry.alt) || fill(w.media.file, { n: i + 1 })}`} onClick={() => move(i, i + 1)}><Icon name="back" flip /></button>
              </div>
              <button type="button" className="button" data-kind="quiet" aria-pressed={Boolean(entry.isCover)} disabled={entry.isCover} onClick={() => set(list.map((other, n) => ({ ...other, isCover: n === i })))}>{entry.isCover ? w.media.cover : w.media.makeCover}</button>
            </li>
          ))}
        </ul>
        <div className={kit.actions}>
          <button type="button" className="button" data-kind="quiet" onClick={() => setOpen(true)}><Icon name="plus" />{w.media.choose}</button>
        </div>
      </Section>
      {form.dirty && <SaveBar form={form} />}
      {open && <MediaPicker onClose={() => setOpen(false)} onPick={add} />}
    </form>
  );
}
