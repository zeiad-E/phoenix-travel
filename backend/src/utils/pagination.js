// Page arithmetic for { page, pageSize } (validated by PageQuery).

export const pageArgs = ({ page, pageSize }) => ({ skip: (page - 1) * pageSize, take: pageSize });

// One page of an in-memory list, with the meta every paginated response carries.
export function pageOf(list, { page, pageSize }) {
  const { skip, take } = pageArgs({ page, pageSize });
  return { data: list.slice(skip, skip + take), meta: { page, pageSize, total: list.length } };
}
