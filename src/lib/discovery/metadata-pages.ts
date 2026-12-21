interface MetadataPage<T> {
  data: T[] | null;
  error: unknown;
  count: number | null;
}

/** Fetch a stable, uniquely ordered metadata query through the API row cap. */
export async function readMetadata<T>(
  build: () => { range(from: number, to: number): PromiseLike<MetadataPage<T>> }
): Promise<MetadataPage<T>> {
  const rows: T[] = [];
  let expected: number | undefined;
  for (;;) {
    const { data, count, error } = await build().range(rows.length, rows.length + 999);
    if (error || !data || count === null || (expected !== undefined && count !== expected)
      || rows.length + data.length > count || (!data.length && rows.length < count)) {
      return { data: null, count: null, error: error ?? new Error("Incomplete property metadata") };
    }
    expected = count;
    rows.push(...data);
    if (rows.length === count) return { data: rows, count, error: null };
  }
}
