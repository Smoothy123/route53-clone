"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ButtonDropdown from "@cloudscape-design/components/button-dropdown";
import Header from "@cloudscape-design/components/header";
import Link from "@cloudscape-design/components/link";
import Modal from "@cloudscape-design/components/modal";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import SplitPanel from "@cloudscape-design/components/split-panel";
import Table, { type TableProps } from "@cloudscape-design/components/table";
import PropertyFilter, { type PropertyFilterProps } from "@cloudscape-design/components/property-filter";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import DeleteZoneModal from "@/components/DeleteZoneModal";
import TablePreferences, { columnDisplay, defaultPrefs, type TablePrefs } from "@/components/TablePreferences";
import { ZoneDetailsPanel } from "@/components/ZoneDetails";
import { api, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import { capitalize } from "@/lib/format";
import { useHotkeys } from "@/lib/hotkeys";
import { useStoredState } from "@/lib/preferences";
import type { HostedZone } from "@/lib/types";
import { useServerTable } from "@/lib/useServerTable";
import { EMPTY_QUERY, tokensToParams } from "@/lib/propertyFilter";
import { SPLIT_PANEL_I18N } from "@/components/splitPanel";

const FILTER_PROPERTIES: PropertyFilterProps.FilteringProperty[] = [
  { key: "name", propertyLabel: "Hosted zone name", groupValuesLabel: "Hosted zone name values", operators: [":"] },
  { key: "type", propertyLabel: "Type", groupValuesLabel: "Type values", operators: ["="] },
  { key: "tier", propertyLabel: "Tier", groupValuesLabel: "Tier values", operators: ["="] },
  { key: "description", propertyLabel: "Description", groupValuesLabel: "Description values", operators: [":"] },
  { key: "id", propertyLabel: "Hosted zone ID", groupValuesLabel: "Hosted zone ID values", operators: [":"] },
];
const FILTER_OPTIONS: PropertyFilterProps.FilteringOption[] = [
  { propertyKey: "type", value: "public", label: "Public" },
  { propertyKey: "type", value: "private", label: "Private" },
  { propertyKey: "tier", value: "standard", label: "Standard" },
  { propertyKey: "tier", value: "advanced", label: "Advanced" },
];

const COLUMNS = [
  { id: "name", label: "Hosted zone name", alwaysVisible: true },
  { id: "tier", label: "Tier" },
  { id: "type", label: "Type" },
  { id: "created_by", label: "Created by" },
  { id: "record_count", label: "Record count" },
  { id: "description", label: "Description" },
  { id: "id", label: "Hosted zone ID", visible: false },
];

export default function HostedZonesPage() {
  const router = useRouter();
  const flash = useFlash();
  const filterRef = useRef<PropertyFilterProps.Ref>(null);
  const [query, setQuery] = useState<PropertyFilterProps.Query>(EMPTY_QUERY);
  const [prefs, setPrefs] = useStoredState<TablePrefs>("r53.prefs.zones", defaultPrefs(COLUMNS, 50));
  const [selected, setSelected] = useState<HostedZone[]>([]);
  const [splitOpen, setSplitOpen] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [busy, setBusy] = useState(false);

  const filters = tokensToParams(query, { textKeys: ["name", "description", "id"], singleKeys: { type: "type", tier: "tier" } });
  const table = useServerTable<HostedZone>((q) => api.listZones({ ...q, search: filters.search, ...filters.singles }), {
    pageSize: prefs.pageSize,
    defaultSort: "name",
    filterKey: JSON.stringify(query),
  });
  const filtering = query.tokens.length > 0;

  const single = selected.length === 1 ? selected[0] : null;
  const refresh = () => {
    table.refresh();
    setSelected([]);
  };

  useHotkeys({
    c: () => router.push("/hostedzones/create"),
    r: refresh,
    "/": () => filterRef.current?.focus(),
    Delete: () => selected.length && setDeleting(true),
    Backspace: () => selected.length && setDeleting(true),
  });

  const columnDefinitions: TableProps.ColumnDefinition<HostedZone>[] = [
    {
      id: "name",
      width: 280,
      header: "Hosted zone name",
      sortingField: "name",
      cell: (z) => (
        <Link
          href={`/hostedzones/${z.id}`}
          onFollow={(e) => {
            e.preventDefault();
            router.push(`/hostedzones/${z.id}`);
          }}
        >
          {z.name}
        </Link>
      ),
    },
    { id: "tier", width: 130, header: "Tier", sortingField: "tier", cell: (z) => capitalize(z.tier) },
    { id: "type", width: 130, header: "Type", sortingField: "type", cell: (z) => capitalize(z.type) },
    { id: "created_by", width: 150, header: "Created by", sortingField: "created_by", cell: (z) => z.created_by },
    { id: "record_count", width: 140, header: "Record count", sortingField: "record_count", cell: (z) => z.record_count },
    { id: "description", header: "Description", sortingField: "description", cell: (z) => z.description || "-" },
    { id: "id", header: "Hosted zone ID", sortingField: "name", cell: (z) => z.id },
  ];

  const upgrade = async () => {
    if (!single) return;
    setBusy(true);
    try {
      await api.updateZone(single.id, { tier: "advanced" });
      flash.success(`Hosted zone ${single.name} was upgraded to the Advanced tier.`);
      setUpgrading(false);
      refresh();
    } catch (e) {
      flash.error(errorMessage(e), "Couldn't upgrade hosted zone");
      setUpgrading(false);
    } finally {
      setBusy(false);
    }
  };

  const splitPanel = (
    <SplitPanel
      header={single ? "Hosted zone details" : `${selected.length} hosted zone selected`}
      closeBehavior="collapse"
      i18nStrings={SPLIT_PANEL_I18N}
    >
      {single ? (
        <ZoneDetailsPanel zone={single} />
      ) : (
        <Box>{selected.length ? "Select a single hosted zone to see its details" : "Select a hosted zone to see its details"}</Box>
      )}
    </SplitPanel>
  );

  return (
    <ConsolePage
      breadcrumbs={[{ text: "Hosted zones", href: "/hostedzones" }]}
      contentType="table"
      splitPanel={splitPanel}
      splitPanelOpen={splitOpen}
      onSplitPanelToggle={setSplitOpen}
    >
      <Table
        variant="full-page"
        stickyHeader
        loading={table.loading}
        loadingText="Loading hosted zones"
        items={table.items}
        trackBy="id"
        selectionType="multi"
        selectedItems={selected}
        onSelectionChange={(e) => {
          setSelected(e.detail.selectedItems);
          if (e.detail.selectedItems.length) setSplitOpen(true);
        }}
        onRowClick={({ detail }) => setSelected([detail.item])}
        ariaLabels={{
          selectionGroupLabel: "Hosted zones selection",
          allItemsSelectionLabel: () => "Select all hosted zones",
          itemSelectionLabel: (_s, z) => z.name,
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
            variant="awsui-h1-sticky"
            counter={selected.length ? `(${selected.length}/${table.total})` : `(${table.total})`}
            info={<InfoLink title="Hosted zones"><p>A hosted zone is a container for records, which include information about how you want to route traffic for a domain (such as example.com) and all of its subdomains.</p></InfoLink>}
            description={
              <>
                Automatic mode is the current search behavior optimized for best filter results. <Link variant="primary" fontSize="inherit" onFollow={() => flash.push({ type: "info", content: "Search mode settings are mocked in this clone." })}>To change modes go to settings.</Link>
              </>
            }
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button iconName="refresh" ariaLabel="Refresh hosted zones" onClick={refresh} />
                <Button disabled={!single} onClick={() => single && router.push(`/hostedzones/${single.id}`)}>View details</Button>
                <Button disabled={!single} onClick={() => single && router.push(`/hostedzones/${single.id}/edit`)}>Edit</Button>
                <ButtonDropdown
                  disabled={!single}
                  items={[
                    { id: "upgrade", text: "Upgrade to advanced", disabled: single?.tier === "advanced", disabledReason: "This hosted zone is already Advanced." },
                  ]}
                  onItemClick={(e) => e.detail.id === "upgrade" && setUpgrading(true)}
                >
                  Manage tier
                </ButtonDropdown>
                <Button disabled={!selected.length} onClick={() => setDeleting(true)}>Delete</Button>
                <Button variant="primary" onClick={() => router.push("/hostedzones/create")}>Create hosted zone</Button>
              </SpaceBetween>
            }
          >
            Hosted zones
          </Header>
        }
        filter={
          <PropertyFilter
            ref={filterRef}
            query={query}
            onChange={({ detail }) => setQuery(detail)}
            filteringProperties={FILTER_PROPERTIES}
            filteringOptions={FILTER_OPTIONS}
            filteringPlaceholder="Filter records by property or value"
            filteringAriaLabel="Filter hosted zones"
            countText={filtering ? `${table.total} match${table.total === 1 ? "" : "es"}` : undefined}
            hideOperations
            expandToViewport
          />
        }
        pagination={<Pagination currentPageIndex={table.page} pagesCount={table.pagesCount} onChange={(e) => table.setPage(e.detail.currentPageIndex)} />}
        preferences={<TablePreferences prefs={prefs} onChange={setPrefs} columns={COLUMNS} />}
        empty={
          filtering ? (
            <Box textAlign="center" color="inherit">
              <SpaceBetween size="m">
                <b>No matches</b>
                <Button onClick={() => setQuery(EMPTY_QUERY)}>Clear filter</Button>
              </SpaceBetween>
            </Box>
          ) : (
            <Box textAlign="center" color="inherit">
              <SpaceBetween size="m">
                <Box variant="strong">No hosted zones</Box>
                <Box variant="p" color="inherit">You don&apos;t have any hosted zones.</Box>
                <Button onClick={() => router.push("/hostedzones/create")}>Create hosted zone</Button>
              </SpaceBetween>
            </Box>
          )
        }
      />

      <DeleteZoneModal
        zones={selected}
        visible={deleting}
        onDismiss={() => setDeleting(false)}
        onDeleted={(deleted, failed) => {
          setDeleting(false);
          if (deleted.length) flash.success(deleted.length === 1 ? `Hosted zone ${deleted[0].name} was successfully deleted.` : `${deleted.length} hosted zones were successfully deleted.`);
          failed.forEach((f) => flash.error(f.message, `Couldn't delete hosted zone ${f.zone.name}`));
          refresh();
        }}
      />

      <Modal
        visible={upgrading}
        onDismiss={() => setUpgrading(false)}
        header={`Upgrade ${single?.name ?? ""} to Advanced?`}
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button variant="link" onClick={() => setUpgrading(false)}>Cancel</Button>
              <Button variant="primary" loading={busy} onClick={upgrade}>Upgrade</Button>
            </SpaceBetween>
          </Box>
        }
      >
        The Advanced tier adds record and delegation deletion checks and 365 days of change history. You can&apos;t downgrade an Advanced hosted zone to
        Standard.
      </Modal>
    </ConsolePage>
  );
}
