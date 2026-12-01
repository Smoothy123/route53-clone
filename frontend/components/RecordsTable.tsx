"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ButtonDropdown from "@cloudscape-design/components/button-dropdown";
import Header from "@cloudscape-design/components/header";
import Multiselect from "@cloudscape-design/components/multiselect";
import Pagination from "@cloudscape-design/components/pagination";
import Select from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import Table, { type TableProps } from "@cloudscape-design/components/table";
import PropertyFilter, { type PropertyFilterProps } from "@cloudscape-design/components/property-filter";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import { ROUTING_LABELS } from "@/lib/format";
import { useHotkeys } from "@/lib/hotkeys";
import { useStoredState } from "@/lib/preferences";
import { differentiator, RECORD_TYPES, ROUTING_POLICIES } from "@/lib/records";
import type { DnsRecord, HostedZone } from "@/lib/types";
import { useServerTable } from "@/lib/useServerTable";
import { EMPTY_QUERY, tokensToParams } from "@/lib/propertyFilter";
import { InfoLink } from "./ConsolePage";
import DeleteRecordsModal from "./DeleteRecordsModal";
import TablePreferences, { columnDisplay, defaultPrefs, type TablePrefs } from "./TablePreferences";

const COLUMNS = [
  { id: "name", label: "Record name", alwaysVisible: true },
  { id: "type", label: "Type" },
  { id: "routing", label: "Routing policy" },
  { id: "differentiator", label: "Differentiator" },
  { id: "alias", label: "Alias" },
  { id: "value", label: "Value/Route traffic to" },
  { id: "ttl", label: "TTL (seconds)" },
  { id: "health", label: "Health check ID" },
  { id: "evaluate", label: "Evaluate target health" },
  { id: "record_id", label: "Record ID" },
  { id: "protection", label: "Record protection" },
];

type Opt = { value: string; label: string };

const ALL_TYPES = [...RECORD_TYPES.map((t) => t.value), "SOA"].sort();
const FILTER_PROPERTIES: PropertyFilterProps.FilteringProperty[] = [
  { key: "name", propertyLabel: "Record name", groupValuesLabel: "Record name values", operators: [":"] },
  { key: "type", propertyLabel: "Type", groupValuesLabel: "Type values", operators: ["="] },
  { key: "routing_policy", propertyLabel: "Routing policy", groupValuesLabel: "Routing policy values", operators: ["="] },
  { key: "alias", propertyLabel: "Alias", groupValuesLabel: "Alias values", operators: ["="] },
  { key: "value", propertyLabel: "Value/Route traffic to", groupValuesLabel: "Value values", operators: [":"] },
  { key: "record_id", propertyLabel: "Record ID", groupValuesLabel: "Record ID values", operators: [":"] },
];
const FILTER_OPTIONS: PropertyFilterProps.FilteringOption[] = [
  ...ALL_TYPES.map((t) => ({ propertyKey: "type", value: t })),
  ...ROUTING_POLICIES.map((p) => ({ propertyKey: "routing_policy", value: p.value, label: p.label })),
  { propertyKey: "alias", value: "yes", label: "Yes" },
  { propertyKey: "alias", value: "no", label: "No" },
];

export default function RecordsTable({
  zone,
  selected,
  setSelected,
  onZoneChanged,
  reloadKey,
}: {
  zone: HostedZone;
  selected: DnsRecord[];
  setSelected: (r: DnsRecord[]) => void;
  onZoneChanged: () => void;
  reloadKey: number;
}) {
  const router = useRouter();
  const flash = useFlash();
  const filterRef = useRef<PropertyFilterProps.Ref>(null);
  const [query, setQuery] = useState<PropertyFilterProps.Query>(EMPTY_QUERY);
  const [prefs, setPrefs] = useStoredState<TablePrefs>("r53.prefs.records", defaultPrefs(COLUMNS, 50));
  const [types, setTypes] = useState<readonly Opt[]>([]);
  const [routing, setRouting] = useState<readonly Opt[]>([]);
  const [alias, setAlias] = useState<Opt | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tokenFilters = tokensToParams(query, {
    textKeys: ["name", "value", "record_id"],
    listKeys: { type: "type", routing_policy: "routing_policy" },
    singleKeys: { alias: "alias" },
  });
  const typeFilter = [...types.map((t) => t.value), ...(tokenFilters.lists.type ?? [])];
  const routingFilter = [...routing.map((r) => r.value), ...(tokenFilters.lists.routing_policy ?? [])];
  const aliasFilter = alias?.value || tokenFilters.singles.alias || undefined;
  const table = useServerTable<DnsRecord>(
    (q) =>
      api.listRecords(zone.id, {
        ...q,
        search: tokenFilters.search,
        type: typeFilter,
        routing_policy: routingFilter,
        alias: aliasFilter,
      }),
    {
      pageSize: prefs.pageSize,
      defaultSort: "name",
      filterKey: JSON.stringify([query, typeFilter, routingFilter, aliasFilter]),
      deps: [zone.id, reloadKey],
    },
  );

  // Keep the selection in sync with freshly loaded rows (so the split panel shows current data).
  useEffect(() => {
    if (!selected.length) return;
    const fresh = selected.map((s) => table.items.find((i) => i.id === s.id)).filter(Boolean) as DnsRecord[];
    if (fresh.length !== selected.length || fresh.some((f, i) => f !== selected[i])) {
      if (!table.loading) setSelected(fresh);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table.items]);

  const refresh = () => {
    table.refresh();
    onZoneChanged();
  };

  const createHref = `/hostedzones/${zone.id}/records/create`;
  useHotkeys({
    c: () => router.push(createHref),
    r: refresh,
    "/": () => filterRef.current?.focus(),
    Delete: () => selected.length && setDeleting(true),
    Backspace: () => selected.length && setDeleting(true),
  });

  const protect = async (value: boolean) => {
    const targets = selected.filter((r) => !r.is_default);
    if (!targets.length) return;
    try {
      await api.setProtection(zone.id, targets.map((r) => r.id), value);
      flash.success(`Record protection was ${value ? "added to" : "removed from"} ${targets.length} record${targets.length === 1 ? "" : "s"}.`);
      refresh();
    } catch (e) {
      flash.error(errorMessage(e));
    }
  };

  const columnDefinitions: TableProps.ColumnDefinition<DnsRecord>[] = [
    { id: "name", width: 300, header: "Record name", sortingField: "name", cell: (r) => r.name },
    { id: "type", width: 90, header: "Type", sortingField: "type", cell: (r) => r.type },
    { id: "routing", width: 130, header: "Routing policy", sortingField: "routing_policy", cell: (r) => ROUTING_LABELS[r.routing_policy].replace(" answer", "") },
    { id: "differentiator", width: 130, header: "Differentiator", sortingField: "differentiator", cell: differentiator },
    { id: "alias", width: 80, header: "Alias", sortingField: "alias", cell: (r) => (r.alias ? "Yes" : "No") },
    {
      id: "value",
      width: 320,
      header: "Value/Route traffic to",
      sortingField: "value",
      cell: (r) => (r.alias ? r.alias_target?.dns_name : <pre className={prefs.wrapLines ? "r53-pre" : "r53-pre-nowrap"}>{r.values.join("\n")}</pre>),
    },
    { id: "ttl", width: 120, header: "TTL (seconds)", sortingField: "ttl", cell: (r) => (r.ttl === null ? "-" : r.ttl.toLocaleString("en-US")) },
    { id: "health", width: 150, header: "Health check ID", sortingField: "health_check_id", cell: (r) => r.health_check_id ?? "-" },
    { id: "evaluate", width: 170, header: "Evaluate target health", sortingField: "evaluate", cell: (r) => (r.alias ? (r.alias_target?.evaluate_target_health ? "Yes" : "No") : "-") },
    { id: "record_id", width: 130, header: "Record ID", sortingField: "set_identifier", cell: (r) => r.set_identifier ?? "-" },
    {
      id: "protection",
      width: 170,
      header: "Record protection",
      sortingField: "protected",
      cell: (r) => (r.protected ? <StatusIndicator type="success">Protected</StatusIndicator> : <StatusIndicator type="stopped">Not protected</StatusIndicator>),
    },
  ];

  const filtersActive = Boolean(query.tokens.length || types.length || routing.length || alias);
  const clearFilters = () => {
    setQuery(EMPTY_QUERY);
    setTypes([]);
    setRouting([]);
    setAlias(null);
  };

  return (
    <>
      <Table
        variant="container"
        loading={table.loading && !table.items.length}
        loadingText="Loading records"
        items={table.items}
        trackBy="id"
        selectionType="multi"
        selectedItems={selected}
        onSelectionChange={(e) => setSelected(e.detail.selectedItems)}
        onRowClick={({ detail }) => setSelected([detail.item])}
        isItemDisabled={() => false}
        ariaLabels={{
          selectionGroupLabel: "Records selection",
          allItemsSelectionLabel: () => "Select all records",
          itemSelectionLabel: (_s, r) => `${r.name} ${r.type}`,
        }}
        columnDefinitions={columnDefinitions}
        columnDisplay={columnDisplay(prefs, COLUMNS)}
        wrapLines={prefs.wrapLines}
        stripedRows={prefs.stripedRows}
        contentDensity={prefs.contentDensity}
        resizableColumns
        sortingColumn={table.sortBy ? { sortingField: table.sortBy } : undefined}
        sortingDescending={table.sortDesc}
        onSortingChange={(e) => table.setSorting(e.detail.sortingColumn.sortingField, e.detail.isDescending ?? false)}
        header={
          <Header
            counter={selected.length ? `(${selected.length}/${table.total})` : `(${table.total})`}
            info={<InfoLink title="Records"><p>Records define how you want to route traffic for your domain and its subdomains.</p></InfoLink>}
            description={`The following table lists the existing records in ${zone.name}. You can't delete the SOA record or the NS record named ${zone.name}.`}
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button iconName="refresh" ariaLabel="Refresh records" loading={table.loading && table.items.length > 0} onClick={refresh} />
                <ButtonDropdown
                  disabled={!selected.length}
                  items={[
                    { id: "add", text: "Add record protection" },
                    { id: "remove", text: "Remove record protection" },
                  ]}
                  onItemClick={(e) => protect(e.detail.id === "add")}
                >
                  Manage record protection
                </ButtonDropdown>
                <Button disabled={!selected.length} onClick={() => setDeleting(true)}>Delete record</Button>
                <Button onClick={() => router.push(`/hostedzones/${zone.id}/import`)}>Import zone file</Button>
                <Button variant="primary" onClick={() => router.push(createHref)}>Create record</Button>
              </SpaceBetween>
            }
          >
            Records
          </Header>
        }
        filter={
          <div className="r53-filter-row">
            <div className="r53-filter-text">
              <PropertyFilter
                ref={filterRef}
                query={query}
                onChange={({ detail }) => setQuery(detail)}
                filteringProperties={FILTER_PROPERTIES}
                filteringOptions={FILTER_OPTIONS}
                filteringPlaceholder="Filter records by property or value"
                filteringAriaLabel="Filter records"
                countText={filtersActive ? `${table.total} match${table.total === 1 ? "" : "es"}` : undefined}
                hideOperations
                expandToViewport
              />
            </div>
            <div className="r53-filter-select">
              <Multiselect
                hideTokens
                selectedOptions={types}
                placeholder="Type"
                options={ALL_TYPES.map((t) => ({ value: t, label: t }))}
                onChange={(e) => setTypes(e.detail.selectedOptions as Opt[])}
                ariaLabel="Filter by record type"
              />
            </div>
            <div className="r53-filter-select">
              <Multiselect
                hideTokens
                selectedOptions={routing}
                placeholder="Routing policy"
                options={ROUTING_POLICIES.map((p) => ({ value: p.value, label: p.label }))}
                onChange={(e) => setRouting(e.detail.selectedOptions as Opt[])}
                ariaLabel="Filter by routing policy"
              />
            </div>
            <div className="r53-filter-select narrow">
              <Select
                selectedOption={alias}
                placeholder="Alias"
                options={[
                  { value: "", label: "Any" },
                  { value: "yes", label: "Yes" },
                  { value: "no", label: "No" },
                ]}
                onChange={(e) => setAlias(e.detail.selectedOption.value ? (e.detail.selectedOption as Opt) : null)}
                ariaLabel="Filter by alias"
              />
            </div>
            {filtersActive && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
          </div>
        }
        pagination={<Pagination currentPageIndex={table.page} pagesCount={table.pagesCount} onChange={(e) => table.setPage(e.detail.currentPageIndex)} />}
        preferences={<TablePreferences prefs={prefs} onChange={setPrefs} columns={COLUMNS} />}
        empty={
          <Box textAlign="center" color="inherit">
            <SpaceBetween size="m">
              <b>{filtersActive ? "No matches" : "No records"}</b>
              {filtersActive ? <Button onClick={clearFilters}>Clear filters</Button> : <Button onClick={() => router.push(createHref)}>Create record</Button>}
            </SpaceBetween>
          </Box>
        }
      />
      <DeleteRecordsModal
        zoneId={zone.id}
        records={selected}
        visible={deleting}
        onDismiss={() => setDeleting(false)}
        onDeleted={(deleted) => {
          setDeleting(false);
          setSelected([]);
          flash.success(
            deleted.length === 1
              ? `Record ${deleted[0].name} (${deleted[0].type}) was successfully deleted.`
              : `${deleted.length} records were successfully deleted.`,
          );
          refresh();
        }}
      />
    </>
  );
}
