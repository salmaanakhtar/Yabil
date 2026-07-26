export function matchesWorkspaceSearch(query: string, values: Array<string | null | undefined>) {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  return normalizedQuery === "" || values.some((value) => value?.toLocaleLowerCase().includes(normalizedQuery));
}
