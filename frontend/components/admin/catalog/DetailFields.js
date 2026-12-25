import Field, { Check } from '@/components/ui/Field';
import { DETAILS, VIEWS } from '@/lib/admin/details';
import { useAdmin } from '../AdminContext';
import { Row, TwoLang } from '../kit';
import kit from '../kit.module.css';

export default function DetailFields({ form, mode }) {
  const { w } = useAdmin();
  const label = (name) => w.items.d[name];
  const path = (name) => `details.${name}`;
  const small = DETAILS[mode].filter(({ kind }) => !['words', 'keys'].includes(kind));

  return (
    <>
      {small.length > 0 && (
        <Row>
          {small.map(({ name, kind, min, max, required }) => {
            if (kind === 'number') return <Field key={name} label={label(name)} type="number" min={min} max={max} required={required} {...form.field(path(name))} />;
            if (kind === 'text') return <Field key={name} label={label(name)} maxLength={20} {...form.field(path(name))} />;
            const options = kind === 'view' ? VIEWS.map((view) => [view, w.view[view] ?? w.items.d.other]) : [['true', w.items.d.transportYes], ['false', w.items.d.transportNo]];
            return (
              <Field key={name} as="select" label={label(name)} {...form.field(path(name))}>
                <option value="">{w.items.d.transportUnset}</option>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </Field>
            );
          })}
        </Row>
      )}
      {DETAILS[mode].filter(({ kind }) => kind === 'words').map(({ name }) => <TwoLang key={name} form={form} name={path(name)} label={label(name)} maxLength={name === 'schedule' ? 500 : 120} />)}
      {DETAILS[mode].filter(({ kind }) => kind === 'keys').map(({ name }) => {
        const chosen = form.get(path(name)) ?? [];
        // a key the site has no word for yet stays as it is
        const keys = [...new Set([...Object.keys(w.amenity), ...chosen])];
        const toggle = (key) => form.put(path(name), chosen.includes(key) ? chosen.filter((other) => other !== key) : [...chosen, key]);
        return (
          <fieldset key={name} className={kit.checks}>
            <legend>{label(name)}</legend>
            {keys.map((key) => <Check key={key} label={w.amenity[key] ?? key} checked={chosen.includes(key)} onChange={() => toggle(key)} />)}
          </fieldset>
        );
      })}
    </>
  );
}
