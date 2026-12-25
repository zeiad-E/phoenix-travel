import HotelEditor from '@/components/admin/catalog/HotelEditor';

/** The id 'new' is an empty form. */
export default async function Page({ params }) {
  const { id } = await params;
  return <HotelEditor key={id} id={id === 'new' ? null : id} />;
}
