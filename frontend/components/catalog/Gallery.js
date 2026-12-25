'use client';

import { useRef } from 'react';
import Photo from '@/components/site/Photo';
import { ArrowIcon, CrossIcon } from '@/components/site/icons';
import { fill } from '@/lib/format';
import s from './Gallery.module.css';

/** One large photo and two beside it; a click opens all of them, large, to swipe through. Videos stand below. */
export default function Gallery({ media, words, name }) {
  const dialog = useRef(null);
  const strip = useRef(null);
  const photos = media.filter((m) => m.kind === 'IMAGE');
  const videos = media.filter((m) => m.kind !== 'IMAGE');
  const first = photos[0];

  const show = (i) => {
    dialog.current.showModal();
    strip.current.children[i].scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
  };
  // in Arabic the strip runs to the left, and so does the next photo
  const step = (n) => {
    const { clientWidth } = strip.current;
    strip.current.scrollBy({ left: n * clientWidth * (document.dir === 'rtl' ? -1 : 1) });
  };
  const onKeyDown = (e) => {
    const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!n) return;
    e.preventDefault();
    step(document.dir === 'rtl' ? -n : n);
  };

  return (
    <>
      {first && (
        <div
          className={s.photos}
          data-count={Math.min(photos.length, 3)}
          style={photos.length === 1 ? { maxWidth: `${Math.round(first.width * (first.height > first.width ? 1.1 : 1.5))}px`, aspectRatio: `${first.width} / ${first.height}` } : undefined}
        >
          {photos.slice(0, 3).map((photo, i) => (
            <button key={photo.id} type="button" onClick={() => show(i)} aria-label={fill(words.open, { n: i + 1 })}>
              <Photo media={{ ...photo, alt: photo.alt || name }} sizes={i === 0 ? '(max-width: 1000px) 92vw, 34rem' : '(max-width: 1000px) 46vw, 17rem'} loading={i === 0 ? 'eager' : 'lazy'} />
              {i === 2 && photos.length > 3 && <span dir="ltr">+{photos.length - 3}</span>}
            </button>
          ))}
        </div>
      )}
      {videos.map((video) =>
        video.kind === 'EMBED' ? (
          video.embedUrl && <iframe key={video.id} className={s.video} src={video.embedUrl} title={`${words.video}: ${name}`} loading="lazy" allow="fullscreen; picture-in-picture" />
        ) : (
          <video key={video.id} className={s.video} src={video.src} controls preload="metadata" playsInline aria-label={`${words.video}: ${name}`} />
        ),
      )}

      <dialog ref={dialog} className={s.viewer} aria-label={words.photos} onKeyDown={onKeyDown}>
        <div ref={strip} className={s.strip}>
          {photos.map((photo) => (
            <div key={photo.id}><Photo media={{ ...photo, alt: photo.alt || name }} sizes="100vw" /></div>
          ))}
        </div>
        <div className={s.controls}>
          {photos.length > 1 && (
            <>
              <button type="button" className={s.prev} onClick={() => step(-1)} aria-label={words.prev}><ArrowIcon /></button>
              <button type="button" className={s.next} onClick={() => step(1)} aria-label={words.next}><ArrowIcon /></button>
            </>
          )}
          <button type="button" onClick={() => dialog.current.close()} aria-label={words.close} autoFocus><CrossIcon /></button>
        </div>
      </dialog>
    </>
  );
}
