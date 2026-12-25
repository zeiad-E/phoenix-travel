import CategoryEditor from '@/components/admin/catalog/CategoryEditor';

/** The id 'new' is an empty form. */
export default async function Page({ params }) {
  const { id } = await params;
  return <CategoryEditor key={id} id={id === 'new' ? null : id} />;
}
