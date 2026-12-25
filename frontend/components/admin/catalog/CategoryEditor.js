'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Field from '@/components/ui/Field';
import { localePath } from '@/i18n/config';
import { fill } from '@/lib/format';
import { adminApi } from '@/lib/admin/api';
import { depositOf, pageFields } from '@/lib/admin/catalog';
import { useAction, useApi, useForm } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import { Deposit, FormCheck, Loaded, MissingText, PageHead, SaveBar, Section, TwoLang } from '../kit';
import { CoverField } from '../media/MediaPicker';
import { Seo, Showing } from './PageFields';

const EMPTY = { slug: '', bookingMode: '', name: {}, summary: {}, description: {}, cover: null, active: true, whatsappOnly: false, sortOrder: 0, policy: {}, depositType: 'NONE', depositValue: null, seo: {} };

export default function CategoryEditor({ id }) {
  const answer = useApi(id && `/categories/${id}`);
  return id ? <Loaded from={answer}>{({ category }) => <Editor category={category} />}</Loaded> : <Editor category={EMPTY} />;
}

function Editor({ category }) {
  const { w, t, lang, to, ask } = useAdmin();
  const router = useRouter();
  const [run, busy] = useAction();
  const { id } = category;
  const [start] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((key) => [key, category[key]])));
  const form = useForm(start);

  const send = async ({ cover, bookingMode, name, summary, description, policy, whatsappOnly, seo, ...rest }) => {
    const body = { ...pageFields(rest), ...depositOf(rest), name, summary, description, policy, whatsappOnly, seo, coverMediaId: cover?.id ?? null };
    if (id) await adminApi(`/categories/${id}`, { method: 'PATCH', body });
    else router.push(to(`/categories/${(await adminApi('/categories', { body: { ...body, bookingMode } })).category.id}`));
  };
  const remove = async () => {
    const sure = await ask({ title: fill(w.common.sureDelete, { name: t(category.name) }), text: w.common.noUndo, action: w.common.delete });
    if (sure && (await run(() => adminApi(`/categories/${id}`, { method: 'DELETE' }), w.common.deleted))) router.replace(to('/categories'));
  };

  return (
    <>
      <PageHead title={id ? t(category.name) : w.categories.add} back={{ href: '/categories', name: w.categories.title }}>
        {id && category.active && <a className="button" data-kind="quiet" href={localePath(lang, `/services/${category.slug}`)} target="_blank" rel="noreferrer"><Icon name="site" />{w.common.view}</a>}
      </PageHead>
      <MissingText form={form} fields={[['summary', w.common.summary], ['description', w.common.description], ['policy', w.categories.policyText], ['seo.title', w.seo.seoTitle], ['seo.description', w.seo.seoDescription]]} />
      <form onSubmit={form.submit(send)}>
        <Section title={w.categories.mode} text={id ? w.categories.modeLocked : w.categories.modeHint}>
          {id ? <p>{w.modes[category.bookingMode]}</p> : (
            <Field as="select" label={w.categories.mode} required {...form.field('bookingMode')}>
              <option value="" disabled>{w.common.choose}</option>
              {Object.entries(w.modes).map(([mode, name]) => <option key={mode} value={mode}>{name}</option>)}
            </Field>
          )}
        </Section>
        <Section title={w.categories.basics}>
          <TwoLang form={form} name="name" label={w.common.name} required maxLength={200} />
          <TwoLang form={form} name="summary" label={w.common.summary} as="textarea" maxLength={500} />
          <TwoLang form={form} name="description" label={w.common.description} as="textarea" maxLength={5000} />
        </Section>
        <Section title={w.categories.cover}>
          <CoverField label={w.categories.cover} media={form.value.cover} onChange={(cover) => form.put('cover', cover)} />
        </Section>
        <Section title={w.categories.policy} text={w.categories.policyHint}>
          <Deposit form={form} />
          <TwoLang form={form} name="policy" label={w.categories.policyText} as="textarea" maxLength={5000} />
        </Section>
        <Showing form={form} isNew={!id}>
          <FormCheck form={form} name="whatsappOnly" label={w.common.whatsappOnly} />
        </Showing>
        <Seo form={form} />
        <SaveBar form={form}>
          {id && <button type="button" className="button" data-kind="quiet" disabled={busy} onClick={remove}><Icon name="trash" />{w.common.delete}</button>}
        </SaveBar>
      </form>
    </>
  );
}
