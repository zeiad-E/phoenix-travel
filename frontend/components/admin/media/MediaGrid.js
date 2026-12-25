import { useState } from 'react';
import { plural } from '@/lib/format';
import { query, useApi } from '@/lib/admin/hooks';
import { useAdmin } from '../AdminContext';
import { Empty, Loaded, Pager, Tabs, Thumb } from '../kit';
import s from './media.module.css';
import Uploader from './Uploader';

const KINDS = ['IMAGE', 'VIDEO', 'EMBED'];

/** The files of the library, a page at a time, with the uploader above. `chosen` marks some of them. */
export default function MediaGrid({ kind: only, chosen, onOpen, onUploaded }) {
  const { w, t, lang } = useAdmin();
  const [kind, setKind] = useState(only ?? '');
  const [page, setPage] = useState(1);
  const list = useApi(`/media${query({ kind, page, pageSize: 24 })}`);

  return (
    <>
      <Uploader
        onDone={(media) => {
          setPage(1);
          onUploaded?.(media);
        }}
      />
      {!only && <Tabs label={w.media.title} value={kind} options={[['', w.common.all], ...KINDS.map((key) => [key, w.media[key]])]} onChange={(next) => { setKind(next); setPage(1); }} />}
      <Loaded from={list}>
        {({ data, meta }) =>
          data.length === 0 ? (
            <Empty>{w.media.empty}</Empty>
          ) : (
            <>
              <ul className={s.grid}>
                {data.map((media) => (
                  <li key={media.id}>
                    <button type="button" className={s.tile} aria-pressed={chosen ? chosen.includes(media.id) : undefined} onClick={() => onOpen(media)}>
                      <Thumb media={media} />
                      <span>
                        <span className={s.text}>{t(media.alt) || w.media.noAlt}</span>
                        <small>{media.useCount ? plural(w.media.uses, media.useCount, lang) : w.media.unused}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <Pager meta={meta} onPage={setPage} />
            </>
          )
        }
      </Loaded>
    </>
  );
}
