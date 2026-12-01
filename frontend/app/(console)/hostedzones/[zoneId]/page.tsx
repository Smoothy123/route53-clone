"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ButtonDropdown from "@cloudscape-design/components/button-dropdown";
import Container from "@cloudscape-design/components/container";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import Modal from "@cloudscape-design/components/modal";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Spinner from "@cloudscape-design/components/spinner";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import Table from "@cloudscape-design/components/table";
import Tabs from "@cloudscape-design/components/tabs";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import DeleteZoneModal from "@/components/DeleteZoneModal";
import RecordSplitPanel from "@/components/RecordSplitPanel";
import RecordsTable from "@/components/RecordsTable";
import TestRecordModal from "@/components/TestRecordModal";
import { ZoneDetailsGrid } from "@/components/ZoneDetails";
import { api, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import { capitalize, formatDate } from "@/lib/format";
import type { ChangeEntry, DnsRecord, HostedZone, Page } from "@/lib/types";

function download(filename: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function ChangeHistory({ zone, reloadKey }: { zone: HostedZone; reloadKey: number }) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<ChangeEntry> | null>(null);
  useEffect(() => {
    api.listChanges(zone.id, { page, page_size: 20 }).then(setData).catch(() => undefined);
  }, [zone.id, page, reloadKey]);
  return (
    <Table
      variant="container"
      loading={!data}
      loadingText="Loading change history"
      items={data?.items ?? []}
      header={<Header counter={data ? `(${data.total})` : undefined} description="Changes made to records in this hosted zone.">Change history</Header>}
      pagination={<Pagination currentPageIndex={page} pagesCount={data ? Math.max(1, Math.ceil(data.total / 20)) : 1} onChange={(e) => setPage(e.detail.currentPageIndex)} />}
      columnDefinitions={[
        { id: "time", header: "Date", cell: (c) => formatDate(c.created_at) },
        { id: "change", header: "Change ID", cell: (c) => c.change_id },
        {
          id: "action",
          header: "Action",
          cell: (c) => (
            <StatusIndicator type={c.action === "DELETE" ? "error" : c.action === "CREATE" ? "success" : "info"}>{c.action}</StatusIndicator>
          ),
        },
        { id: "name", header: "Record name", cell: (c) => c.record_name },
        { id: "type", header: "Type", cell: (c) => c.record_type },
        {
          id: "value",
          header: "Value",
          cell: (c) => {
            const d = c.details as { values?: string[]; alias_target?: { dns_name: string } };
            return <pre className="r53-pre">{d.alias_target ? `ALIAS ${d.alias_target.dns_name}` : (d.values ?? []).join("\n")}</pre>;
          },
        },
        { id: "status", header: "Status", cell: () => <StatusIndicator type="success">INSYNC</StatusIndicator> },
        { id: "user", header: "Changed by", cell: (c) => c.performed_by },
      ]}
      empty={<Box textAlign="center">No changes</Box>}
    />
  );
}

function ProtectedRecords({ zone, reloadKey, onChanged }: { zone: HostedZone; reloadKey: number; onChanged: () => void }) {
  const flash = useFlash();
  const [items, setItems] = useState<DnsRecord[] | null>(null);
  const [selected, setSelected] = useState<DnsRecord[]>([]);
  useEffect(() => {
    api.listRecords(zone.id, { page_size: 1000 }).then((r) => setItems(r.items.filter((x) => x.protected))).catch(() => setItems([]));
  }, [zone.id, reloadKey]);
  const remove = async () => {
    try {
      await api.setProtection(zone.id, selected.map((s) => s.id), false);
      flash.success(`Record protection was removed from ${selected.length} record${selected.length === 1 ? "" : "s"}.`);
      setSelected([]);
      onChanged();
    } catch (e) {
      flash.error(errorMessage(e));
    }
  };
  return (
    <Table
      variant="container"
      loading={!items}
      items={items ?? []}
      selectionType="multi"
      selectedItems={selected}
      onSelectionChange={(e) => setSelected(e.detail.selectedItems)}
      trackBy="id"
      header={
        <Header
          counter={items ? `(${items.length})` : undefined}
          description="Protected records can't be modified or deleted until protection is removed."
          actions={<Button disabled={!selected.length} onClick={remove}>Remove record protection</Button>}
        >
          Record protections
        </Header>
      }
      columnDefinitions={[
        { id: "name", header: "Record name", cell: (r) => r.name },
        { id: "type", header: "Type", cell: (r) => r.type },
        { id: "value", header: "Value/Route traffic to", cell: (r) => (r.alias ? r.alias_target?.dns_name : r.values.join(", ")) },
        { id: "status", header: "Record protection", cell: () => <StatusIndicator type="success">Protected</StatusIndicator> },
      ]}
      empty={<Box textAlign="center">No protected records. Select records in the Records tab and choose Manage record protection.</Box>}
    />
  );
}

function PlaceholderTab({ title, description, status }: { title: string; description: string; status: React.ReactNode }) {
  return (
    <Container header={<Header variant="h2" info={<InfoLink title={title} />} description={description}>{title}</Header>}>
      <KeyValuePairs columns={2} items={[{ label: "Status", value: status }, { label: "Availability", value: "Coming soon in this clone" }]} />
    </Container>
  );
}

export default function HostedZonePage() {
  const { zoneId } = useParams<{ zoneId: string }>();
  const router = useRouter();
  const flash = useFlash();
  const [zone, setZone] = useState<HostedZone | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<DnsRecord[]>([]);
  const [editing, setEditing] = useState(false);
  const [splitOpen, setSplitOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("records");
  const [reloadKey, setReloadKey] = useState(0);
  const [modal, setModal] = useState<"delete" | "test" | "upgrade" | "logging" | null>(null);
  const [logArn, setLogArn] = useState("");
  const [busy, setBusy] = useState(false);

  const loadZone = useCallback(() => {
    api
      .getZone(zoneId)
      .then((z) => {
        setZone(z);
        setLoadError(null);
      })
      .catch((e) => setLoadError(errorMessage(e)));
  }, [zoneId]);

  useEffect(loadZone, [loadZone]);

  useEffect(() => {
    if (selected.length !== 1) setEditing(false);
    if (selected.length) setSplitOpen(true);
  }, [selected]);

  const crumbs = [
    { text: "Hosted zones", href: "/hostedzones" },
    { text: zone?.name ?? zoneId, href: `/hostedzones/${zoneId}` },
  ];

  if (!zone) {
    return (
      <ConsolePage breadcrumbs={crumbs}>
        {loadError ? (
          <Container header={<Header variant="h2">Hosted zone not found</Header>}>
            <SpaceBetween size="m">
              <Box>{loadError}</Box>
              <Button onClick={() => router.push("/hostedzones")}>Go to hosted zones</Button>
            </SpaceBetween>
          </Container>
        ) : (
          <Box textAlign="center" padding="xxl"><Spinner size="large" /></Box>
        )}
      </ConsolePage>
    );
  }

  const exportZone = async (format: "bind" | "json") => {
    try {
      const body = await api.exportZone(zone.id, format);
      if (format === "json") download(`${zone.name}.json`, JSON.stringify(body, null, 2), "application/json");
      else download(`${zone.name}.zone`, String(body), "text/plain");
      flash.success(`Exported ${zone.name} as ${format === "json" ? "JSON" : "a BIND zone file"}.`);
    } catch (e) {
      flash.error(errorMessage(e), "Export failed");
    }
  };

  const changed = () => {
    loadZone();
    setReloadKey((k) => k + 1);
  };

  const updateZone = async (body: { tier?: string; query_logging_arn?: string }, message: string) => {
    setBusy(true);
    try {
      setZone(await api.updateZone(zone.id, body));
      flash.success(message);
      setModal(null);
    } catch (e) {
      flash.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const recordsTab = (
    <RecordsTable zone={zone} selected={selected} setSelected={setSelected} onZoneChanged={loadZone} reloadKey={reloadKey} />
  );

  return (
    <ConsolePage
      breadcrumbs={crumbs}
      contentType="table"
      splitPanel={
        activeTab === "records" ? (
          <RecordSplitPanel
            zone={zone}
            selected={selected}
            editing={editing}
            setEditing={(v) => {
              setEditing(v);
              if (v) setSplitOpen(true);
            }}
            onChanged={changed}
          />
        ) : undefined
      }
      splitPanelOpen={splitOpen}
      onSplitPanelToggle={setSplitOpen}
    >
      <SpaceBetween size="l">
        <Header
          variant="h1"
          actions={
            <SpaceBetween direction="horizontal" size="xs">
              {zone.tier === "standard" && <Button onClick={() => setModal("upgrade")}>Upgrade to advanced</Button>}
              <Button onClick={() => setModal("delete")}>Delete zone</Button>
              <Button onClick={() => setModal("test")}>Test record</Button>
              <Button
                onClick={() => {
                  setLogArn(zone.query_logging_arn ?? `arn:aws:logs:us-east-1:123456789012:log-group:/aws/route53/${zone.name}`);
                  setModal("logging");
                }}
              >
                Configure query logging
              </Button>
            </SpaceBetween>
          }
        >
          <SpaceBetween direction="horizontal" size="xs" alignItems="center">
            <span>{zone.name}</span>
            <span className="r53-badge">{capitalize(zone.tier)}</span>
            <span className="r53-badge">{capitalize(zone.type)}</span>
            <span className="r53-inline-info"><InfoLink title="Hosted zone details" /></span>
          </SpaceBetween>
        </Header>

        <Container>
          <ExpandableSection
            headerText="Hosted zone details"
            variant="footer"
            headerActions={
              <SpaceBetween direction="horizontal" size="xs">
                <ButtonDropdown
                  items={[
                    { id: "bind", text: "Export as BIND zone file" },
                    { id: "json", text: "Export as JSON" },
                  ]}
                  onItemClick={(e) => exportZone(e.detail.id as "bind" | "json")}
                >
                  Export
                </ButtonDropdown>
                <Button onClick={() => router.push(`/hostedzones/${zone.id}/edit`)}>Edit hosted zone</Button>
              </SpaceBetween>
            }
          >
            <ZoneDetailsGrid zone={zone} />
          </ExpandableSection>
        </Container>

        <Tabs
          activeTabId={activeTab}
          onChange={(e) => setActiveTab(e.detail.activeTabId)}
          tabs={[
            { id: "records", label: `Records (${zone.record_count})`, content: recordsTab },
            {
              id: "recovery",
              label: "Accelerated recovery",
              content: <PlaceholderTab title="Accelerated recovery" description="Recover DNS changes faster during Regional disruptions." status={<StatusIndicator type="stopped">Disabled</StatusIndicator>} />,
            },
            {
              id: "dnssec",
              label: "DNSSEC signing",
              content: <PlaceholderTab title="DNSSEC signing" description="Protect your domain from DNS spoofing with DNSSEC signing." status={<StatusIndicator type="stopped">Not signing</StatusIndicator>} />,
            },
            {
              id: "guardrails",
              label: "Change guardrails",
              content: (
                <PlaceholderTab
                  title="Change guardrails"
                  description="Block risky changes such as deleting delegation records."
                  status={zone.tier === "advanced" ? <StatusIndicator type="success">Enabled (Advanced tier)</StatusIndicator> : <StatusIndicator type="info">Requires Advanced tier</StatusIndicator>}
                />
              ),
            },
            { id: "history", label: "Change history", content: <ChangeHistory zone={zone} reloadKey={reloadKey} /> },
            { id: "protections", label: "Record protections", content: <ProtectedRecords zone={zone} reloadKey={reloadKey} onChanged={changed} /> },
            {
              id: "tags",
              label: `Hosted zone tags (${zone.tags.length})`,
              content: (
                <Table
                  variant="container"
                  items={zone.tags}
                  header={
                    <Header counter={`(${zone.tags.length})`} actions={<Button onClick={() => router.push(`/hostedzones/${zone.id}/edit`)}>Manage tags</Button>}>
                      Tags
                    </Header>
                  }
                  columnDefinitions={[
                    { id: "key", header: "Key", cell: (t) => t.key },
                    { id: "value", header: "Value", cell: (t) => t.value || "-" },
                  ]}
                  empty={<Box textAlign="center">No tags associated with the resource.</Box>}
                />
              ),
            },
          ]}
        />
      </SpaceBetween>

      <DeleteZoneModal
        zones={[zone]}
        visible={modal === "delete"}
        onDismiss={() => setModal(null)}
        onDeleted={(deleted) => {
          setModal(null);
          if (deleted.length) {
            flash.success(`Hosted zone ${zone.name} was successfully deleted.`);
            router.push("/hostedzones");
          }
        }}
      />
      <TestRecordModal zone={zone} visible={modal === "test"} onDismiss={() => setModal(null)} />
      <Modal
        visible={modal === "upgrade"}
        onDismiss={() => setModal(null)}
        header={`Upgrade ${zone.name} to Advanced?`}
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button variant="link" onClick={() => setModal(null)}>Cancel</Button>
              <Button variant="primary" loading={busy} onClick={() => updateZone({ tier: "advanced" }, `Hosted zone ${zone.name} was upgraded to the Advanced tier.`)}>Upgrade</Button>
            </SpaceBetween>
          </Box>
        }
      >
        The Advanced tier adds record and delegation deletion checks and 365 days of change history. You can&apos;t downgrade an Advanced hosted zone to Standard.
      </Modal>
      <Modal
        visible={modal === "logging"}
        onDismiss={() => setModal(null)}
        header="Configure query logging"
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              {zone.query_logging_arn && (
                <Button onClick={() => updateZone({ query_logging_arn: "" }, `Query logging was disabled for ${zone.name}.`)}>Disable query logging</Button>
              )}
              <Button variant="link" onClick={() => setModal(null)}>Cancel</Button>
              <Button variant="primary" loading={busy} disabled={!logArn.startsWith("arn:")} onClick={() => updateZone({ query_logging_arn: logArn }, `Query logging was configured for ${zone.name}.`)}>Save</Button>
            </SpaceBetween>
          </Box>
        }
      >
        <SpaceBetween size="m">
          <Box>Log the DNS queries that Route 53 receives for {zone.name} to a CloudWatch Logs log group (mocked).</Box>
          <FormField label="Log group ARN" constraintText="The log group must be in us-east-1.">
            <Input value={logArn} onChange={(e) => setLogArn(e.detail.value)} />
          </FormField>
        </SpaceBetween>
      </Modal>
    </ConsolePage>
  );
}
