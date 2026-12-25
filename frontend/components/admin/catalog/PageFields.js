import Field from '@/components/ui/Field';
import { useAdmin } from '../AdminContext';
import { FormCheck, Row, Section, TwoLang } from '../kit';

/** Whether it is on the site, in which place, and under which address. */
export function Showing({ form, isNew, children }) {
  const { w } = useAdmin();
  return (
    <Section title={w.common.active} text={w.common.siteDelay}>
      <FormCheck form={form} name="active" label={w.common.active} />
      {children}
      <Row>
        <Field label={w.common.sortOrder} hint={w.common.sortHint} type="number" min="-10000" max="10000" {...form.field('sortOrder')} />
        <Field label={w.common.slug} hint={isNew ? w.common.slugHint : w.common.slugEdit} dir="ltr" maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" required={!isNew} {...form.field('slug')} />
      </Row>
    </Section>
  );
}

export function Seo({ form }) {
  const { w } = useAdmin();
  return (
    <Section title={w.seo.title} text={w.seo.text}>
      <TwoLang form={form} name="seo.title" label={w.seo.seoTitle} maxLength={120} />
      <TwoLang form={form} name="seo.description" label={w.seo.seoDescription} as="textarea" maxLength={300} />
    </Section>
  );
}
