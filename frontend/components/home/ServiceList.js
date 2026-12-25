'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Photo from '@/components/site/Photo';
import { ArrowIcon } from '@/components/site/icons';
import RoadPainting from './RoadPainting';
import s from './Services.module.css';

/**
 * The services as a list to read, with one painted photo beside it that follows the reader: the row
 * in the middle of the screen, or the one under the pointer or the focus. On phones every row
 * carries its own photo.
 */
export default function ServiceList({ services, heading: Heading = 'h3' }) {
  const list = useRef(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const rows = [...list.current.children];
    const watch = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActive(rows.indexOf(entry.target))),
      { rootMargin: '-48% 0px -48% 0px' },
    );
    rows.forEach((row) => watch.observe(row));
    return () => watch.disconnect();
  }, []);

  return (
    <div className={s.layout}>
      <ul ref={list} className={s.list}>
        {services.map((service, i) => (
          <li key={service.slug} id={service.slug} className={s.row} data-active={i === active || undefined}>
            <Link href={service.href} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)}>
              <span className={s.small}><Picture service={service} /></span>
              <Heading>{service.name}</Heading>
              <span className={s.price}>{service.price}</span>
              <span className={s.summary}>{service.summary}</span>
              <span className={s.ask}>
                {service.action}
                <ArrowIcon />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className={s.easel} aria-hidden="true">
        <div className={s.frame}>
          {services.map((service, i) => (
            <div key={service.slug} className={s.painting} data-active={i === active || undefined}>
              <Picture service={service} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const Picture = ({ service }) =>
  service.cover ? <Photo media={{ ...service.cover, alt: '' }} sizes="(max-width: 900px) 92vw, 44vw" /> : <RoadPainting />;
