'use client';

import { useRef } from 'react';
import { useReveal } from '@/lib/motion';

/** Wraps a section; the [data-reveal] things inside come in as they are scrolled to. */
export default function Reveal({ as: Tag = 'section', children, ...rest }) {
  const ref = useRef(null);
  useReveal(ref);
  return <Tag ref={ref} {...rest}>{children}</Tag>;
}
