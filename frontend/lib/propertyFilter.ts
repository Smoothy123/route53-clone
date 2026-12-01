import type { PropertyFilterProps } from "@cloudscape-design/components/property-filter";

export const EMPTY_QUERY: PropertyFilterProps.Query = { tokens: [], operation: "and" };

/**
 * Translate property-filter tokens into API query params.
 * `textKeys` are properties matched as free text (sent as repeated `search` terms);
 * `listKeys` map a property to a multi-value API param (e.g. type=A&type=MX).
 */
export function tokensToParams(
  query: PropertyFilterProps.Query,
  { textKeys, listKeys = {}, singleKeys = {} }: { textKeys: string[]; listKeys?: Record<string, string>; singleKeys?: Record<string, string> },
) {
  const search: string[] = [];
  const lists: Record<string, string[]> = {};
  const singles: Record<string, string> = {};
  for (const t of query.tokens) {
    const value = String(t.value ?? "").trim();
    if (!value) continue;
    if (!t.propertyKey || textKeys.includes(t.propertyKey)) search.push(value);
    else if (listKeys[t.propertyKey]) (lists[listKeys[t.propertyKey]] ??= []).push(value);
    else if (singleKeys[t.propertyKey]) singles[singleKeys[t.propertyKey]] = value;
  }
  return { search, lists, singles };
}
