'use client';

import { useState } from 'react';
import Field from '@/components/ui/Field';
import { plural } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { useAction, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Dialog, PageHead, TwoLang } from '../kit';
import kit from '../kit.module.css';
import s from './media.module.css';
import MediaGrid from './MediaGrid';

export default function MediaLibrary() {
  const { w } = useAdmin();
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHead title={w.media.title}>
        <button type="button" className="button" data-kind="quiet" onClick={() => setAdding(true)}><Icon name="play" />{w.media.embed}</button>
      </PageHead>
      <MediaGrid onOpen={setOpen} />
      {open && <File media={open} onClose={() => setOpen(null)} />}
      {adding && <Embed onClose={() => setAdding(false)} />}
    </>
  );
}

function File({ media, onClose }) {
  const { w, t, lang, ask } = useAdmin();
  const [run, busy] = useAction();
  const form = useForm({ alt: media.alt ?? {} });
  const send = async (body) => {
    await adminApi(`/media/${media.id}`, { method: 'PATCH', body });
    onClose();
  };
  const remove = async () => {
    const sure = await ask({ title: w.media.sureDelete, text: w.common.noUndo, action: w.common.delete });
    if (sure && (await run(() => adminApi(`/media/${media.id}`, { method: 'DELETE' }), w.common.deleted))) onClose();
  };
  return (
    <Dialog title={w.media.details} onClose={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the size is ready */}
      {media.kind === 'IMAGE' && <img className={s.preview} src={media.variants[960] ?? media.src} alt={t(media.alt)} />}
      {media.kind === 'VIDEO' && <video className={s.preview} src={media.src} controls preload="metadata" />}
      {media.kind === 'EMBED' && <iframe className={s.preview} src={media.embedUrl} title={t(media.alt) || media.url} allowFullScreen />}
      <p className={kit.muted}>
        {[media.width && `${media.width} × ${media.height}`, media.sizeBytes && `${(media.sizeBytes / 1024 / 1024).toFixed(1)} MB`].filter(Boolean).map((text) => <bdi key={text}>{text} </bdi>)}
        {media.useCount ? plural(w.media.uses, media.useCount, lang) : w.media.unused}
      </p>
      <form className={kit.fields} onSubmit={form.submit(send)}>
        <TwoLang form={form} name="alt" label={w.media.alt} hint={w.media.altHint} maxLength={300} />
        <div className={kit.actions}>
          <button className="button" disabled={form.busy}>{w.common.save}</button>
          <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={remove}><Icon name="trash" />{w.common.delete}</button>
        </div>
      </form>
    </Dialog>
  );
}

function Embed({ onClose }) {
  const { w } = useAdmin();
  const form = useForm({ url: '', alt: {} });
  const send = async (body) => {
    await adminApi('/media', { body });
    onClose();
  };
  return (
    <Dialog title={w.media.embed} onClose={onClose}>
      <form className={kit.fields} onSubmit={form.submit(send)}>
        <Field label={w.media.embedUrl} type="url" dir="ltr" required placeholder="https://www.youtube.com/watch?v=" {...form.field('url')} />
        <TwoLang form={form} name="alt" label={w.media.alt} hint={w.media.altHint} maxLength={300} />
        <div className={kit.actions}><button className="button" disabled={form.busy}>{w.common.add}</button></div>
      </form>
    </Dialog>
  );
}
