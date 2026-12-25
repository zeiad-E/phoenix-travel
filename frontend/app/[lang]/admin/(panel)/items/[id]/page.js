import ItemEditor from '@/components/admin/catalog/ItemEditor';

/** The id 'new' is an empty form. */
export default async function Page({ params }) {
  const { id } = await params;
  return <ItemEditor key={id} id={id === 'new' ? null : id} />;
}
