'use client';

import { useState } from 'react';
import Field from '@/components/ui/Field';
import { fill, formatDate, formatMoment } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { useAction, useApi, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Chip, Dialog, Loaded, PageHead, Table } from '../kit';
import kit from '../kit.module.css';

export default function Admins() {
  const { w, lang, admin: me, ask } = useAdmin();
  const list = useApi('/admins');
  const [run, busy] = useAction();
  const [open, setOpen] = useState(null); // an admin, or {} for a new one
  const remove = async ({ id, username }) => {
    const sure = await ask({ title: fill(w.admins.sureDelete, { name: username }), text: w.admins.deleteText, action: w.common.delete });
    if (sure) run(() => adminApi(`/admins/${id}`, { method: 'DELETE' }), w.common.deleted);
  };
  return (
    <>
      <PageHead title={w.admins.title} text={w.admins.text}>
        <button type="button" className="button" onClick={() => setOpen({})}><Icon name="plus" />{w.admins.add}</button>
      </PageHead>
      <Loaded from={list} rows={3}>
        {({ data }) => (
          <Table
            named
            label={w.admins.title}
            head={[w.admins.username, w.admins.last, w.admins.added, w.common.actions]}
            rows={data.map((admin) => ({
              key: admin.id,
              cells: [
                <span key="name" className={kit.actions}><bdi>{admin.username}</bdi>{admin.id === me.id && <Chip tone="done">{w.admins.you}</Chip>}</span>,
                <span key="last">{admin.lastLoginAt ? formatMoment(admin.lastLoginAt, lang) : w.admins.never}</span>,
                formatDate(admin.createdAt.slice(0, 10), lang),
                <span key="actions" className={kit.actions}>
                  <button type="button" className="button" data-kind="quiet" onClick={() => setOpen(admin)}>{w.admins.change}</button>
                  {admin.id !== me.id && <button type="button" className={kit.icon} aria-label={`${w.common.delete}: ${admin.username}`} disabled={busy} onClick={() => remove(admin)}><Icon name="trash" /></button>}
                </span>,
              ],
            }))}
          />
        )}
      </Loaded>
      {open && (
        <Dialog title={open.id ? `${w.admins.change}: ${open.username}` : w.admins.add} small onClose={() => setOpen(null)}>
          <AdminForm admin={open} onDone={() => setOpen(null)} />
        </Dialog>
      )}
    </>
  );
}

function AdminForm({ admin, onDone }) {
  const { w } = useAdmin();
  const form = useForm(admin.id ? { password: '' } : { username: '', password: '' });
  const send = async (body) => {
    await adminApi(admin.id ? `/admins/${admin.id}` : '/admins', { method: admin.id ? 'PATCH' : 'POST', body });
    onDone();
  };
  return (
    <form className={kit.fields} onSubmit={form.submit(send, admin.id ? w.admins.changed : w.common.saved)}>
      {!admin.id && <Field label={w.admins.username} hint={w.admins.usernameHint} dir="ltr" autoComplete="off" autoCapitalize="none" spellCheck={false} required pattern="[a-zA-Z0-9._\-]{3,32}" {...form.field('username')} />}
      <Field label={admin.id ? w.admins.newPassword : w.admins.password} hint={w.admins.passwordHint} type="password" dir="ltr" autoComplete="new-password" required minLength={8} maxLength={72} {...form.field('password')} />
      <div className={kit.actions}><button className="button" disabled={form.busy}>{form.busy ? w.common.saving : w.common.save}</button></div>
    </form>
  );
}
