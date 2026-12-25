'use client';

import ErrorPage from '../(site)/error';
import kit from '@/components/admin/kit.module.css';

/** When the API cannot be reached while a screen of the dashboard opens. */
export default function AdminError(props) {
  return <main id="main" className={kit.admin}><ErrorPage {...props} /></main>;
}
