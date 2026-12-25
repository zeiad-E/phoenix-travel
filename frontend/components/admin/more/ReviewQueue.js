'use client';

import { useState } from 'react';
import Field from '@/components/ui/Field';
import Stars from '@/components/ui/Stars';
import { fill, formatMoment } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { query, useAction, useApi, useFilters, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Chip, Dialog, Empty, Loaded, PageHead, Pager, Tabs } from '../kit';
import kit from '../kit.module.css';
import { useCounters } from '../Shell';
import s from './more.module.css';

const STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

export default function ReviewQueue() {
  const { w } = useAdmin();
  const [{ status = 'PENDING', page }, set] = useFilters();
  const list = useApi(`/reviews${query({ status, page })}`);
  const waiting = useCounters()?.pendingReviews;
  return (
    <>
      <PageHead title={w.reviews.title} text={w.reviews.text} />
      <Tabs label={w.common.status} value={status} options={STATUSES.map((key) => [key, w.reviews[key], key === 'PENDING' ? waiting : 0])} onChange={(next) => set({ status: next })} />
      <Loaded from={list}>
        {({ data, meta }) =>
          data.length === 0 ? (
            <Empty>{w.reviews.empty[status]}</Empty>
          ) : (
            <>
              <ul className={s.reviews}>{data.map((review) => <Review key={review.id} review={review} />)}</ul>
              <Pager meta={meta} onPage={(next) => set({ page: next })} />
            </>
          )
        }
      </Loaded>
    </>
  );
}

function Review({ review }) {
  const { w, t, lang, ask } = useAdmin();
  const [run, busy] = useAction();
  const [open, setOpen] = useState(null); // 'reply' or 'text'
  const change = (body, done) => run(() => adminApi(`/reviews/${review.id}`, { method: 'PATCH', body }), done);
  const remove = async () => {
    const sure = await ask({ title: fill(w.reviews.sureDelete, review), text: w.common.noUndo, action: w.common.delete });
    if (sure) run(() => adminApi(`/reviews/${review.id}`, { method: 'DELETE' }), w.common.deleted);
  };
  const about = review.item ?? review.category;
  const { status } = review;

  return (
    <li>
      <div className={s.who}>
        <b><bdi>{review.name}</bdi></b>
        <span>{new Intl.DisplayNames(lang, { type: 'region' }).of(review.country)}</span>
        <Stars value={review.rating} label={fill(w.reviews.stars, { n: review.rating })} />
        {review.featured && <Chip tone="wait">{w.reviews.featured}</Chip>}
        <span className={kit.muted}>{formatMoment(review.createdAt, lang)}</span>
        {about && <span className={kit.muted}>{fill(w.reviews.about, { name: t(about.name) })}</span>}
        {review.email && <a className={kit.muted} dir="ltr" href={`mailto:${review.email}`}>{review.email}</a>}
      </div>
      <p className={s.comment}><bdi>{review.comment}</bdi></p>
      {review.internalNote && <p className={kit.muted}>{w.reviews.note}: {review.internalNote}</p>}
      {review.reply && <div className={s.reply}><b>{w.reviews.ourReply}</b><bdi>{review.reply}</bdi></div>}
      <div className={kit.actions}>
        {status !== 'APPROVED' && <button type="button" className="button" disabled={busy} onClick={() => change({ status: 'APPROVED' }, w.reviews.approved)}>{w.reviews.approve}</button>}
        {status !== 'REJECTED' && <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={() => change({ status: 'REJECTED' }, w.reviews.rejected)}>{status === 'APPROVED' ? w.reviews.hide : w.reviews.reject}</button>}
        {status === 'APPROVED' && <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={() => change({ featured: !review.featured })}>{review.featured ? w.reviews.unfeature : w.reviews.feature}</button>}
        <button type="button" className="button" data-kind="quiet" onClick={() => setOpen('reply')}>{w.reviews.reply}</button>
        <button type="button" className={kit.icon} aria-label={`${w.reviews.editText}: ${review.name}`} title={w.reviews.editText} onClick={() => setOpen('text')}><Icon name="edit" /></button>
        <button type="button" className={kit.icon} aria-label={`${w.common.delete}: ${review.name}`} title={w.common.delete} disabled={busy} onClick={remove}><Icon name="trash" /></button>
      </div>
      {open && (
        <Dialog title={open === 'reply' ? w.reviews.replyLabel : w.reviews.editText} onClose={() => setOpen(null)}>
          <ReviewForm review={review} fields={open === 'reply' ? ['reply'] : ['name', 'comment']} onDone={() => setOpen(null)} />
        </Dialog>
      )}
    </li>
  );
}

function ReviewForm({ review, fields, onDone }) {
  const { w } = useAdmin();
  const form = useForm(Object.fromEntries(fields.map((name) => [name, review[name] ?? ''])));
  const send = async (body) => {
    await adminApi(`/reviews/${review.id}`, { method: 'PATCH', body });
    onDone();
  };
  return (
    <form className={kit.fields} onSubmit={form.submit(send)}>
      {fields.includes('name') && <Field label={w.common.name} required maxLength={100} dir="auto" {...form.field('name')} />}
      {fields.includes('comment') && <Field as="textarea" label={w.reviews.comment} required minLength={10} maxLength={2000} dir="auto" {...form.field('comment')} />}
      {fields.includes('reply') && <Field as="textarea" label={w.reviews.reply} maxLength={2000} dir="auto" {...form.field('reply')} />}
      <div className={kit.actions}><button className="button" disabled={form.busy}>{form.busy ? w.common.saving : w.common.save}</button></div>
    </form>
  );
}
