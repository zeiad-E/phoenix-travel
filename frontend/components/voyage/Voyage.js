'use client';

/* eslint-disable @next/next/no-img-element -- the pictures are ready-made frames of the scene, in the right sizes */

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { localePath } from '@/i18n/config';
import { clamp, lerp, useReducedMotion } from '@/lib/motion';
import s from './Voyage.module.css';

/** When each chapter's words are on screen, by scroll position. The scene's camera rests there too. */
const BEATS = [
  [0, 0.1],
  [0.17, 0.31],
  [0.35, 0.49],
  [0.54, 0.69],
  [0.76, 0.89],
  [0.935, 1],
];
const STILL = '(prefers-reduced-motion: reduce)';
const TALL = '(max-aspect-ratio: 17/20)';
const middle = ([from, to], i) => (i === 0 ? 0 : i === BEATS.length - 1 ? 1 : (from + to) / 2);

/**
 * A day in Matrouh: the section is several screens tall and the picture stays still while the
 * visitor scrolls through the day. The words are normal HTML; the 3D scene is only the backdrop.
 * With reduced motion, or without WebGL, the chapters become a plain list under a still picture.
 */
export default function Voyage({ lang, words, planHref }) {
  const section = useRef(null);
  const canvas = useRef(null);
  const picture = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    // the still version is on screen: reduced motion, or a browser too old for the pinned styles
    if (reduced || getComputedStyle(canvas.current).display === 'none') return;
    const root = section.current;
    const stage = canvas.current.parentElement;
    const beats = [...root.querySelectorAll('[data-beat]')];
    const hours = [...root.querySelectorAll('[data-hour]')];
    const small = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    let voyage;
    let gone = false;
    let near = true;
    let raf = 0;
    let top = 0;
    let length = 1;
    let pos;
    let last = 0;
    let born = 0;
    let clock = 0;
    let ratio = 1;
    let pace = 0.016; // seconds per frame, smoothed
    let check = 2; // when to look at the pace next
    let trial = null; // the last step down, until we know it helped

    const target = () => clamp((window.scrollY - top) / length);

    const measure = () => {
      top = root.getBoundingClientRect().top + window.scrollY;
      length = root.offsetHeight - window.innerHeight;
      voyage?.resize(stage.clientWidth, stage.clientHeight, ratio);
    };

    let shown = '';
    const words = (p) => {
      // touch the page only when something changes, not on every frame
      const state = BEATS.map(([from, to]) => `${p >= from - 0.03}${p >= from - 0.001 && p <= to}`).join() + (p > 0.015);
      if (state === shown) return;
      shown = state;
      let now = -1;
      BEATS.forEach(([from, to], i) => {
        const on = p >= from - 0.001 && p <= to;
        beats[i].toggleAttribute('data-on', on);
        if (p >= from - 0.03) now = i;
      });
      hours.forEach((el, i) => (i === now ? el.setAttribute('aria-current', 'step') : el.removeAttribute('aria-current')));
      root.toggleAttribute('data-started', p > 0.015);
    };

    const frame = (time) => {
      raf = near ? requestAnimationFrame(frame) : 0;
      const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
      last = time;
      pos = lerp(pos, target(), 1 - Math.exp(-dt * 5.5));
      words(pos);
      if (!voyage) return;
      clock += dt;
      born += dt;
      pointer.x = lerp(pointer.x, pointer.tx, 1 - Math.exp(-dt * 3));
      pointer.y = lerp(pointer.y, pointer.ty, 1 - Math.exp(-dt * 3));
      voyage.render(pos, clock, born, pointer);
      // A device that cannot keep up gets fewer pixels, not fewer frames. Where that changes nothing
      // (a screen that only shows 30 frames a second), the sharp picture comes back and stays.
      pace = lerp(pace, dt, 0.05);
      if (clock < check) return;
      check = clock + 1.5;
      if (trial && pace > trial.pace * 0.88 && pace < 0.036) {
        ratio = trial.ratio;
        check = Infinity;
        measure();
      } else if (pace > 0.022 && ratio > 0.75) {
        trial = { pace, ratio };
        ratio = Math.max(0.75, ratio * 0.8);
        measure();
      } else trial = null;
    };

    const watch = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (near && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    const sizes = new ResizeObserver(measure);
    const onPointer = (e) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };

    measure();
    pos = target();
    watch.observe(root);
    sizes.observe(stage);
    if (!small) window.addEventListener('pointermove', onPointer, { passive: true });

    const start = async () => {
      try {
        const { createVoyage } = await import('./scene');
        if (gone) return;
        ratio = Math.min(window.devicePixelRatio, small ? 1.25 : 1.5);
        const made = await createVoyage(canvas.current, { fine: !small, rtl: lang === 'ar' });
        if (gone) return made.dispose();
        made.resize(stage.clientWidth, stage.clientHeight, ratio);
        await made.warm();
        if (gone) return made.dispose();
        voyage = made;
        measure();
        root.dataset.live = '';
      } catch (error) {
        console.error('The 3D scene could not start:', error);
        root.dataset.still = '';
        picture.current.parentElement.querySelectorAll('source').forEach((source) => source.remove());
        picture.current.src = `/voyage/sunrise-${window.matchMedia(TALL).matches ? 'tall' : lang}.webp`;
      }
    };
    start();

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      watch.disconnect();
      sizes.disconnect();
      window.removeEventListener('pointermove', onPointer);
      delete root.dataset.live;
      voyage?.dispose();
    };
  }, [reduced, lang]);

  const goTo = (i, behavior = 'smooth') => {
    const root = section.current;
    const top = root.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + middle(BEATS[i], i) * (root.offsetHeight - window.innerHeight), behavior });
  };
  // Tab into words that are not on screen yet: go to their hour.
  const onFocus = (e) => {
    const beat = e.target.closest('[data-beat]');
    if (!beat.hasAttribute('data-on') && e.target.matches(':focus-visible')) goTo([...e.currentTarget.children].indexOf(beat), 'instant');
  };

  const { chapters, finale } = words;
  return (
    <section ref={section} className={s.voyage} aria-label={words.label}>
      <div className={s.stage}>
        <picture className={s.still} data-cover>
          {/* before sunrise, so the live scene can take over; without motion, the sunrise itself */}
          <source media={`${STILL} and ${TALL}`} srcSet="/voyage/sunrise-tall.webp" />
          <source media={STILL} srcSet={`/voyage/sunrise-${lang}.webp`} />
          <source media={TALL} srcSet="/voyage/dawn-tall.webp" />
          <img ref={picture} src={`/voyage/dawn-${lang}.webp`} alt="" fetchPriority="high" />
        </picture>
        <canvas ref={canvas} className={s.canvas} aria-hidden="true" />

        <div className={s.beats} onFocus={onFocus}>
          {chapters.map((chapter, i) => (
            <div key={chapter.id} data-beat={chapter.id} data-on={i === 0 ? '' : undefined} className={s.beat}>
              <Heading as={i === 0 ? 'h1' : 'h2'} text={chapter.title} />
              <p>{chapter.text}</p>
              <Link className="button" href={chapter.href ?? localePath(lang, `/services/${chapter.service}`)}>{chapter.cta}</Link>
              {i > 0 && <img className={s.scene} src={`/voyage/${chapter.id}.webp`} alt="" width="1200" height="750" loading="lazy" />}
            </div>
          ))}
          <div data-beat="finale" className={`${s.beat} ${s.finale}`}>
            <Heading as="h2" text={finale.title} />
            <p>{finale.text}</p>
            <div className={s.actions}>
              {planHref && <a className="button" data-kind="whatsapp" href={planHref} target="_blank" rel="noreferrer">{finale.cta}</a>}
              <a className="button" data-kind="quiet" href="#services">{finale.second}</a>
            </div>
          </div>
        </div>

        <ol className={s.hours} aria-label={words.label}>
          {chapters.map((chapter, i) => (
            <li key={chapter.id}>
              <button type="button" data-hour onClick={() => goTo(i)}><span>{chapter.time}</span></button>
            </li>
          ))}
        </ol>
        <p className={s.hint} aria-hidden="true">{words.hint}</p>
      </div>
    </section>
  );
}

/** A heading whose words come in one after the other (whole words: Arabic letters must stay joined). */
function Heading({ as: Tag, text }) {
  return (
    <Tag>
      {text.split(' ').map((word, i) => (
        <span key={i} className={s.word} style={{ '--w': i }}>{word} </span>
      ))}
    </Tag>
  );
}
