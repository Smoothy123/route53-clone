"use client";

import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Form from "@cloudscape-design/components/form";
import Header from "@cloudscape-design/components/header";
import Link from "@cloudscape-design/components/link";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Spinner from "@cloudscape-design/components/spinner";
import Table from "@cloudscape-design/components/table";
import TextFilter from "@cloudscape-design/components/text-filter";
import { useCollection } from "@cloudscape-design/collection-hooks";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import RecordFields from "@/components/RecordFields";
import { useZone } from "@/components/useZone";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import { ROUTING_LABELS } from "@/lib/format";
import { draftToInput, emptyDraft, type RecordDraft, recordValue, validateDraft } from "@/lib/records";
import type { DnsRecord } from "@/lib/types";

function ExistingRecords({ zoneId, zoneName }: { zoneId: string; zoneName: string }) {
  const [records, setRecords] = useState<DnsRecord[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.listRecords(zoneId, { page_size: 1000 }).then((r) => setRecords(r.items)).finally(() => setLoading(false));
  }, [zoneId]);
  const { items, collectionProps, filterProps, paginationProps, filteredItemsCount } = useCollection(records, {
    filtering: { filteringFunction: (r, t) => `${r.name} ${r.type} ${recordValue(r)}`.toLowerCase().includes(t.toLowerCase()) },
    pagination: { pageSize: 25 },
    sorting: {},
  });
  return (
    <Table
      {...collectionProps}
      variant="container"
      loading={loading}
      items={items}
      header={
        <Header counter={`(${records.length})`} info={<InfoLink title="Existing records" />} description="Automatic mode is the current search behavior optimized for best filter results.">
          Existing records
        </Header>
      }
      filter={<TextFilter {...filterProps} filteringPlaceholder="Filter records by property or value" countText={filterProps.filteringText ? `${filteredItemsCount} matches` : undefined} />}
      pagination={<Pagination {...paginationProps} />}
      columnDefinitions={[
        { id: "name", header: "Record name", cell: (r) => r.name, sortingField: "name" },
        { id: "type", header: "Type", cell: (r) => r.type, sortingField: "type" },
        { id: "routing", header: "Routing policy", cell: (r) => ROUTING_LABELS[r.routing_policy] },
        { id: "alias", header: "Alias", cell: (r) => (r.alias ? "Yes" : "No") },
        { id: "value", header: "Value/Route traffic to", maxWidth: 360, cell: (r) => <pre className="r53-pre">{recordValue(r)}</pre> },
        { id: "ttl", header: "TTL (seconds)", cell: (r) => (r.ttl === null ? "-" : r.ttl.toLocaleString("en-US")) },
      ]}
      empty={<Box textAlign="center">No records in {zoneName}</Box>}
    />
  );
}

export default function CreateRecordPage() {
  const { zoneId } = useParams<{ zoneId: string }>();
  const router = useRouter();
  const flash = useFlash();
  const { zone, error: zoneError } = useZone(zoneId);
  const [drafts, setDrafts] = useState<RecordDraft[]>([emptyDraft()]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<{ message: string; index?: number } | null>(null);

  const crumbs = [
    { text: "Hosted zones", href: "/hostedzones" },
    { text: zone?.name ?? zoneId, href: `/hostedzones/${zoneId}` },
    { text: "Create record", href: `/hostedzones/${zoneId}/records/create` },
  ];

  if (!zone) {
    return (
      <ConsolePage breadcrumbs={crumbs} navigationOpenDefault={false}>
        {zoneError ? <Alert type="error">{zoneError}</Alert> : <Spinner size="large" />}
      </ConsolePage>
    );
  }

  const update = (key: string, patch: Partial<RecordDraft>) => setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const allErrors = drafts.map(validateDraft);

  const submit = async () => {
    setSubmitted(true);
    setServerError(null);
    if (allErrors.some((e) => Object.keys(e).length)) {
      setExpanded(Object.fromEntries(drafts.map((d, i) => [d.key, Object.keys(allErrors[i]).length > 0 || expanded[d.key] !== false])));
      return;
    }
    setBusy(true);
    try {
      const created = await api.createRecords(zone.id, drafts.map(draftToInput));
      flash.success(
        created.length === 1
          ? `Record ${created[0].name} was successfully created.`
          : `${created.length} records were successfully created in ${zone.name}.`,
      );
      router.push(`/hostedzones/${zone.id}`);
    } catch (e) {
      setServerError({ message: errorMessage(e), index: e instanceof ApiError ? e.index : undefined });
      setBusy(false);
    }
  };

  return (
    <ConsolePage breadcrumbs={crumbs} contentType="form" navigationOpenDefault={false}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <SpaceBetween size="l">
          <Form
            header={<Header variant="h1" info={<InfoLink title="Create record" />}>Create record</Header>}
            errorText={serverError?.message}
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button formAction="none" variant="link" onClick={() => router.push(`/hostedzones/${zone.id}`)}>Cancel</Button>
                <Button variant="primary" loading={busy}>Create records</Button>
              </SpaceBetween>
            }
          >
            <Container
              header={
                <Header
                  variant="h2"
                  actions={<Link variant="primary" onFollow={() => flash.push({ type: "info", content: "The record creation wizard is coming soon. Quick create supports every record type and routing policy." })}>Switch to wizard</Link>}
                >
                  Quick create record
                </Header>
              }
              footer={
                <Box float="right">
                  <Button formAction="none" disabled={drafts.length >= 20} onClick={() => setDrafts((ds) => [...ds, emptyDraft()])}>
                    Add another record
                  </Button>
                </Box>
              }
            >
              <SpaceBetween size="l">
                {drafts.map((d, i) => {
                  const errors = submitted ? allErrors[i] : {};
                  return (
                    <ExpandableSection
                      key={d.key}
                      variant="default"
                      expanded={expanded[d.key] !== false}
                      onChange={(e) => setExpanded((x) => ({ ...x, [d.key]: e.detail.expanded }))}
                      headerText={`Record ${i + 1}`}
                      headerActions={
                        <Button formAction="none" disabled={drafts.length === 1} onClick={() => setDrafts((ds) => ds.filter((x) => x.key !== d.key))}>
                          Delete
                        </Button>
                      }
                    >
                      <SpaceBetween size="m">
                        {serverError?.index === i && <Alert type="error">{serverError.message}</Alert>}
                        <RecordFields draft={d} onChange={(p) => update(d.key, p)} zoneName={zone.name} errors={errors} />
                      </SpaceBetween>
                    </ExpandableSection>
                  );
                })}
              </SpaceBetween>
            </Container>
          </Form>
          <Container>
            <ExpandableSection headerText="View existing records" headerDescription={`The following table lists the existing records in ${zone.name}.`} variant="footer">
              <ExistingRecords zoneId={zone.id} zoneName={zone.name} />
            </ExpandableSection>
          </Container>
        </SpaceBetween>
      </form>
    </ConsolePage>
  );
}
