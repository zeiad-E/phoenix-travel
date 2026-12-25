import { useState } from 'react';
import { plural } from '@/lib/format';
import { useAdmin } from '../AdminContext';
import { Dialog } from '../kit';
import kit from '../kit.module.css';
import MediaGrid from './MediaGrid';

/** Chooses from the library, or uploads and chooses at once. `single` takes one photo and closes. */
export default function MediaPicker({ single, onPick, onClose }) {
  const { w, lang } = useAdmin();
  const [chosen, setChosen] = useState([]);
  const toggle = (media) => {
    if (single) return onPick(media);
    setChosen((old) => (old.some(({ id }) => id === media.id) ? old.filter(({ id }) => id !== media.id) : [...old, media]));
  };
  return (
    <Dialog title={w.media.choose} onClose={onClose}>
      <MediaGrid kind={single ? 'IMAGE' : undefined} chosen={chosen.map(({ id }) => id)} onOpen={toggle} onUploaded={(media) => !single && setChosen((old) => [...old, media])} />
      {!single && (
        <div className={kit.saveBar}>
          <button type="button" className="button" disabled={chosen.length === 0} onClick={() => onPick(chosen)}>{chosen.length ? plural(w.media.use, chosen.length, lang) : w.media.choose}</button>
        </div>
      )}
    </Dialog>
  );
}

/** One photo in a form, such as the cover of a category. */
export function CoverField({ label, media, onChange }) {
  const { w } = useAdmin();
  const [open, setOpen] = useState(false);
  return (
    <div className={kit.actions} role="group" aria-label={label}>
      {media && <img className={kit.thumb} data-wide src={Object.values(media.variants)[0] ?? media.src} alt="" /> /* eslint-disable-line @next/next/no-img-element -- the small size is ready */}
      <button type="button" className="button" data-kind="quiet" onClick={() => setOpen(true)}>{media ? w.media.change : w.media.choose}</button>
      {media && <button type="button" className="button" data-kind="quiet" onClick={() => onChange(null)}>{w.common.remove}</button>}
      {open && <MediaPicker single onClose={() => setOpen(false)} onPick={(next) => { setOpen(false); onChange(next); }} />}
    </div>
  );
}
