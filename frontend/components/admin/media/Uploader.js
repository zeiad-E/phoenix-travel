import { useRef, useState } from 'react';
import { fill } from '@/lib/format';
import { uploadMedia } from '@/lib/admin/api';
import { useAdmin } from '../AdminContext';
import { Icon } from '../icons';
import s from './media.module.css';

const TYPES = 'image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm';
const MB = 1024 * 1024;

/** Takes files that are dropped or chosen and sends them one after another. */
export default function Uploader({ onDone }) {
  const { w, problem } = useAdmin();
  const [files, setFiles] = useState([]);
  const [over, setOver] = useState(false);
  const count = useRef(0);

  const add = async (list) => {
    const added = Array.from(list, (file) => ({ id: (count.current += 1), file, sent: 0 }));
    const set = (id, part) => setFiles((old) => old.map((entry) => (entry.id === id ? { ...entry, ...part } : entry)));
    setFiles((old) => [...old.filter((entry) => !entry.error), ...added]);
    for (const { id, file } of added) {
      const refuse = !TYPES.includes(file.type || '?') ? 'UNSUPPORTED_MEDIA' : file.size > (file.type.startsWith('image/') ? 10 : 100) * MB ? 'FILE_TOO_LARGE' : null;
      if (refuse) {
        set(id, { error: w.errors[refuse] });
        continue;
      }
      try {
        const media = await uploadMedia(file, (sent) => set(id, { sent }));
        setFiles((old) => old.filter((entry) => entry.id !== id));
        onDone(media);
      } catch (error) {
        set(id, { error: problem(error) });
      }
    }
  };

  return (
    <div
      className={s.drop}
      data-over={over || undefined}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        add(e.dataTransfer.files);
      }}
    >
      <b>{w.media.drop}</b>
      <div>
        <input id="files" type="file" multiple accept={TYPES} onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
        <label htmlFor="files" className="button"><Icon name="upload" />{w.media.pick}</label>
      </div>
      <p>{w.media.limits}</p>
      {files.length > 0 && (
        <ul className={s.files} aria-live="polite">
          {files.map(({ id, file, sent, error }) => (
            <li key={id}>
              {error ? <span><bdi>{file.name}</bdi>: <strong>{error}</strong></span> : <span>{sent === 1 ? w.media.processing : fill(w.media.uploading, { name: file.name })}</span>}
              {!error && <progress value={sent} aria-label={file.name} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
