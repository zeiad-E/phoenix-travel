import { redirect } from 'next/navigation';
import Login from '@/components/admin/Login';
import { getAdminDictionary } from '@/i18n/admin';
import { adminBase, currentAdmin } from '@/lib/admin/server';

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { login, title } = await getAdminDictionary(lang);
  return { title: `${login.title} | ${title}` };
}

export default async function LoginPage({ params, searchParams }) {
  const [{ lang }, { next }] = await Promise.all([params, searchParams]);
  const base = adminBase(lang);
  if (await currentAdmin()) redirect(base);
  return <Login words={await getAdminDictionary(lang)} base={base} next={typeof next === 'string' && next.startsWith('/') ? next : ''} />;
}
