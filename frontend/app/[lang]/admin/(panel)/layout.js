import { Renew } from '@/components/admin/Login';
import Shell from '@/components/admin/Shell';
import { getAdminDictionary } from '@/i18n/admin';
import { adminBase, currentAdmin } from '@/lib/admin/server';

/** Every screen of the dashboard: only for someone who is signed in. The API checks each call again. */
export default async function PanelLayout({ children, params }) {
  const { lang } = await params;
  const [words, admin] = await Promise.all([getAdminDictionary(lang), currentAdmin()]);
  if (!admin) return <Renew words={words} base={adminBase(lang)} />;
  return <Shell words={words} base={adminBase(lang)} admin={admin}>{children}</Shell>;
}
