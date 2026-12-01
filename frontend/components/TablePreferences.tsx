"use client";

import CollectionPreferences, { type CollectionPreferencesProps } from "@cloudscape-design/components/collection-preferences";

export interface TablePrefs {
  pageSize: number;
  wrapLines: boolean;
  stripedRows: boolean;
  contentDensity: "comfortable" | "compact";
  contentDisplay: CollectionPreferencesProps.ContentDisplayItem[];
}

export function defaultPrefs(columns: { id: string; visible?: boolean }[], pageSize = 50): TablePrefs {
  return {
    pageSize,
    wrapLines: false,
    stripedRows: false,
    contentDensity: "comfortable",
    contentDisplay: columns.map((c) => ({ id: c.id, visible: c.visible ?? true })),
  };
}

export default function TablePreferences({
  title = "Preferences",
  prefs,
  onChange,
  columns,
}: {
  title?: string;
  prefs: TablePrefs;
  onChange: (p: TablePrefs) => void;
  columns: { id: string; label: string; alwaysVisible?: boolean }[];
}) {
  return (
    <CollectionPreferences
      title={title}
      confirmLabel="Confirm"
      cancelLabel="Cancel"
      preferences={prefs}
      onConfirm={({ detail }) => onChange({ ...prefs, ...(detail as TablePrefs) })}
      pageSizePreference={{
        title: "Page size",
        options: [10, 25, 50, 100, 300].map((n) => ({ value: n, label: `${n} resources` })),
      }}
      wrapLinesPreference={{ label: "Wrap lines", description: "Select to see all the text and wrap the lines" }}
      stripedRowsPreference={{ label: "Striped rows", description: "Select to add alternating shaded rows" }}
      contentDensityPreference={{ label: "Compact mode", description: "Select to display content in a denser, more compact mode" }}
      contentDisplayPreference={{
        title: "Column preferences",
        description: "Customize the columns visibility and order.",
        options: columns.map((c) => ({ id: c.id, label: c.label, alwaysVisible: c.alwaysVisible })),
      }}
    />
  );
}

/** Merge stored column prefs with the current column list (handles columns added after prefs were saved). */
export function columnDisplay(prefs: TablePrefs, columns: { id: string; visible?: boolean }[]) {
  const known = new Set(prefs.contentDisplay.map((c) => c.id));
  return [...prefs.contentDisplay.filter((c) => columns.some((col) => col.id === c.id)), ...columns.filter((c) => !known.has(c.id)).map((c) => ({ id: c.id, visible: c.visible ?? true }))];
}
