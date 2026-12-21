import { diagnose } from "@/lib/runtime-diagnostics";

interface MetadataPage<T> {
  data: T[] | null;
  error: unknown;
  count: number | null;
}

/** Fetch a stable, uniquely ordered metadata query through the API row cap. */
export async function readMetadata<T>(
  build: () => { range(from: number, to: number): PromiseLike<MetadataPage<T>> }
): Promise<MetadataPage<T>> {
  const start = performance.now();
  const rows: T[] = [];
  let expected: number | undefined;
  for (;;) {
    const { data, count, error } = await build().range(rows.length, rows.length + 999);
    if (error || !data || count === null || (expected !== undefined && count !== expected)
      || rows.length + data.length > count || (!data.length && rows.length < count)) {
      diagnose("metadata", start, error ?? new Error("Incomplete metadata"));
      return { data: null, count: null, error: error ?? new Error("Incomplete property metadata") };
    }
    expected = count;
    rows.push(...data);
    if (rows.length === count) {
      diagnose("metadata", start, null, 200, undefined, undefined, !count);
      return { data: rows, count, error: null };
    }
  }
}
