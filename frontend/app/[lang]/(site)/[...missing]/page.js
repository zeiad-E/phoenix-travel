import { notFound } from 'next/navigation';

/** Any address that is not a page gets our own "not found", inside the site's frame. */
export default function Missing() {
  notFound();
}
