"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import FormField from "@cloudscape-design/components/form-field";
import Input from "@cloudscape-design/components/input";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import Modal from "@cloudscape-design/components/modal";
import Select from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useState } from "react";
import { api } from "@/lib/api";
import { RECORD_TYPES } from "@/lib/records";
import type { HostedZone } from "@/lib/types";

interface Result {
  query: string;
  code: "NOERROR" | "NXDOMAIN";
  answers: string[];
}

/** "Test record": answers a query from the zone's stored records, like Route 53's TestDNSAnswer. */
export default function TestRecordModal({ zone, visible, onDismiss }: { zone: HostedZone; visible: boolean; onDismiss: () => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState("A");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  const fqdn = name.trim() ? `${name.trim().replace(/\.$/, "")}.${zone.name}`.replace(new RegExp(`\\.${zone.name}\\.${zone.name}$`), `.${zone.name}`) : zone.name;

  const run = async () => {
    setBusy(true);
    try {
      const res = await api.listRecords(zone.id, { page_size: 1000 });
      const exact = res.items.filter((r) => r.name === fqdn);
      const wildcard = res.items.filter((r) => r.name.startsWith("*.") && fqdn.endsWith(r.name.slice(1)));
      const candidates = exact.length ? exact : wildcard;
      let matches = candidates.filter((r) => r.type === type);
      if (!matches.length) matches = candidates.filter((r) => r.type === "CNAME");
      const answers = matches.flatMap((r) => (r.alias ? [`ALIAS ${r.alias_target?.dns_name}`] : r.values.map((v) => `${r.type} ${v}`)));
      setResult({ query: `${fqdn}. ${type}`, code: candidates.length ? "NOERROR" : "NXDOMAIN", answers });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onDismiss={onDismiss}
      size="large"
      header="Test record"
      footer={
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button variant="link" onClick={onDismiss}>Close</Button>
            <Button variant="primary" loading={busy} onClick={run}>Get response</Button>
          </SpaceBetween>
        </Box>
      }
    >
      <SpaceBetween size="l">
        <Box>Check the response that Route 53 returns to DNS queries for records in {zone.name}.</Box>
        <ColumnLayout columns={2}>
          <FormField label="Record name" constraintText="Keep blank to test the root domain.">
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div style={{ flex: 1 }}>
                <Input value={name} placeholder="subdomain" onChange={(e) => setName(e.detail.value)} onKeyDown={(e) => e.detail.key === "Enter" && run()} />
              </div>
              <span className="r53-zone-suffix">{zone.name}</span>
            </div>
          </FormField>
          <FormField label="Type">
            <Select
              selectedOption={{ value: type, label: type }}
              options={[...RECORD_TYPES.map((t) => t.value), "SOA"].map((t) => ({ value: t, label: t }))}
              onChange={(e) => setType(e.detail.selectedOption.value ?? "A")}
            />
          </FormField>
        </ColumnLayout>
        {result && (
          <KeyValuePairs
            columns={2}
            items={[
              { label: "DNS query sent to Route 53", value: result.query },
              { label: "DNS response code", value: result.code === "NOERROR" ? "No error (NOERROR)" : "Non-existent domain (NXDOMAIN)" },
              { label: "Protocol", value: "UDP" },
              { label: "Response returned by Route 53", value: result.answers.length ? <pre className="r53-pre">{result.answers.join("\n")}</pre> : "-" },
            ]}
          />
        )}
      </SpaceBetween>
    </Modal>
  );
}
