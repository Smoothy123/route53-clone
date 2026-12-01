"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import CopyToClipboard from "@cloudscape-design/components/copy-to-clipboard";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import SpaceBetween from "@cloudscape-design/components/space-between";
import SplitPanel from "@cloudscape-design/components/split-panel";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import Alert from "@cloudscape-design/components/alert";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import { ROUTING_LABELS } from "@/lib/format";
import { differentiator, draftFromRecord, draftToInput, type RecordDraft, recordValue, typeLabel, validateDraft } from "@/lib/records";
import type { DnsRecord, HostedZone } from "@/lib/types";
import RecordFields from "./RecordFields";

const I18N = { preferencesTitle: "Preferences", closeButtonAriaLabel: "Close panel", openButtonAriaLabel: "Open panel", resizeHandleAriaLabel: "Resize panel" };

export default function RecordSplitPanel({
  zone,
  selected,
  editing,
  setEditing,
  onChanged,
}: {
  zone: HostedZone;
  selected: DnsRecord[];
  editing: boolean;
  setEditing: (v: boolean) => void;
  onChanged: (updated?: DnsRecord) => void;
}) {
  const flash = useFlash();
  const record = selected.length === 1 ? selected[0] : null;
  const [draft, setDraft] = useState<RecordDraft | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(record ? draftFromRecord(record, zone.name) : null);
    setSubmitted(false);
    setError(null);
  }, [record, zone.name, editing]);

  if (!record) {
    return (
      <SplitPanel header={`${selected.length} record${selected.length === 1 ? "" : "s"} selected`} hidePreferencesButton closeBehavior="collapse" i18nStrings={I18N}>
        <Box>{selected.length ? "Select a single record to see its details" : "Select a record to see its details"}</Box>
      </SplitPanel>
    );
  }

  const toggleProtection = async () => {
    try {
      const [updated] = await api.setProtection(zone.id, [record.id], !record.protected);
      flash.success(`Record protection was ${record.protected ? "removed from" : "added to"} ${record.name} (${record.type}).`);
      onChanged(updated);
    } catch (e) {
      flash.error(errorMessage(e));
    }
  };

  if (editing && draft) {
    const errors = submitted ? validateDraft(draft) : {};
    const save = async () => {
      setSubmitted(true);
      if (Object.keys(validateDraft(draft)).length) return;
      setBusy(true);
      setError(null);
      try {
        const updated = await api.updateRecord(zone.id, record.id, { ...draftToInput(draft), protected: record.protected });
        flash.success(`Record ${updated.name} (${updated.type}) was successfully updated.`);
        setEditing(false);
        onChanged(updated);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setBusy(false);
      }
    };
    return (
      <SplitPanel header="Edit record" hidePreferencesButton closeBehavior="collapse" i18nStrings={I18N}>
        <SpaceBetween size="m">
          {record.protected && <Alert type="warning">This record is protected. Remove record protection before you edit it.</Alert>}
          {error && <Alert type="error">{error}</Alert>}
          <RecordFields draft={draft} onChange={(p) => setDraft({ ...draft, ...p })} zoneName={zone.name} errors={errors} layout="narrow" editing isDefault={record.is_default} />
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button variant="link" onClick={() => setEditing(false)}>Cancel</Button>
              <Button variant="primary" loading={busy} disabled={record.protected} onClick={save}>Save</Button>
            </SpaceBetween>
          </Box>
        </SpaceBetween>
      </SplitPanel>
    );
  }

  return (
    <SplitPanel header="Record details" hidePreferencesButton closeBehavior="collapse" i18nStrings={I18N}>
      <SpaceBetween size="l">
        <SpaceBetween size="xs">
          <Button onClick={() => setEditing(true)} disabled={record.protected} disabledReason="Remove record protection to edit this record.">Edit record</Button>
          {!record.is_default && <Button onClick={toggleProtection}>{record.protected ? "Remove record protection" : "Add record protection"}</Button>}
        </SpaceBetween>
        <KeyValuePairs
          columns={1}
          items={[
            { label: "Record name", value: <CopyToClipboard variant="inline" textToCopy={record.name} copySuccessText="Record name copied" copyErrorText="Failed to copy" /> },
            { label: "Record type", value: record.type === "SOA" ? typeLabel("SOA") : record.type },
            {
              label: record.alias ? "Route traffic to" : "Value",
              value: record.alias ? (
                <SpaceBetween size="xxs">
                  <span>{record.alias_target?.target_type}</span>
                  <CopyToClipboard variant="inline" textToCopy={record.alias_target?.dns_name ?? ""} copySuccessText="Copied" copyErrorText="Failed to copy" />
                </SpaceBetween>
              ) : (
                <div style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
                  <CopyToClipboard variant="icon" textToCopy={recordValue(record)} copySuccessText="Value copied" copyErrorText="Failed to copy" />
                  <pre className="r53-pre">{recordValue(record)}</pre>
                </div>
              ),
            },
            { label: "Alias", value: record.alias ? "Yes" : "No" },
            ...(record.alias ? [{ label: "Evaluate target health", value: record.alias_target?.evaluate_target_health ? "Yes" : "No" }] : [{ label: "TTL (seconds)", value: record.ttl ?? "-" }]),
            { label: "Routing policy", value: ROUTING_LABELS[record.routing_policy] },
            ...(record.routing_policy !== "simple"
              ? [
                  { label: "Differentiator", value: differentiator(record) },
                  { label: "Record ID", value: record.set_identifier ?? "-" },
                ]
              : []),
            ...(record.health_check_id ? [{ label: "Health check ID", value: record.health_check_id }] : []),
            {
              label: "Record protection",
              value: record.protected ? <StatusIndicator type="success">Protected</StatusIndicator> : <StatusIndicator type="stopped">Not protected</StatusIndicator>,
            },
          ]}
        />
      </SpaceBetween>
    </SplitPanel>
  );
}
