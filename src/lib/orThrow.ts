/** Rejects when an `updateFirst` or `deleteFirst` matches no row, since they only return null */
export async function orThrow<Row>(write: Promise<Row | null>): Promise<Row> {
  const row = await write;
  if (row === null) {
    throw new Error("No record was found to update or delete");
  }
  return row;
}
