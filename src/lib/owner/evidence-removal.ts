type RemoveObjects = (paths: string[]) => Promise<{
  data: { name: string }[] | null;
  error: unknown;
}>;

export async function removeEvidenceObjects(paths: string[], remove: RemoveObjects): Promise<string[]> {
  if (paths.length === 0) return [];

  try {
    const { data, error } = await remove(paths);
    if (error || !data) return paths;

    // Storage returns the full bucket-relative name of each deleted object.
    const confirmed = new Set(data.map(({ name }) => name));
    return paths.filter((path) => !confirmed.has(path));
  } catch {
    return paths;
  }
}
