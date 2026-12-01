"use client";

import Box from "@cloudscape-design/components/box";
import CopyToClipboard from "@cloudscape-design/components/copy-to-clipboard";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import { capitalize, formatDate } from "@/lib/format";
import type { HostedZone } from "@/lib/types";

export function NameServers({ zone }: { zone: HostedZone }) {
  if (zone.type === "private") return <>-</>;
  return (
    <ul style={{ margin: 0, paddingLeft: 18 }}>
      {zone.name_servers.map((ns) => (
        <li key={ns}>{ns}</li>
      ))}
    </ul>
  );
}

/** Vertical details list used in the hosted zones split panel. */
export function ZoneDetailsPanel({ zone }: { zone: HostedZone }) {
  return (
    <KeyValuePairs
      columns={1}
      items={[
        { label: "Hosted zone name", value: zone.name },
        { label: "Hosted zone ID", value: <CopyToClipboard variant="inline" textToCopy={zone.id} copySuccessText="Hosted zone ID copied" copyErrorText="Failed to copy" /> },
        { label: "Description", value: zone.description || "-" },
        { label: "Query log", value: zone.query_logging_arn || "-" },
        { label: "Type", value: `${capitalize(zone.type)} hosted zone` },
        ...(zone.type === "private" ? [{ label: "VPC", value: `${zone.vpc_id} (${zone.vpc_region})` }] : []),
        { label: "Tier", value: capitalize(zone.tier) },
        { label: "Record count", value: zone.record_count },
        { label: "Name servers", value: <NameServers zone={zone} /> },
      ]}
    />
  );
}

/** Multi-column details shown in the "Hosted zone details" expandable section. */
export function ZoneDetailsGrid({ zone }: { zone: HostedZone }) {
  return (
    <KeyValuePairs
      columns={4}
      items={[
        { label: "Hosted zone name", value: zone.name },
        { label: "Hosted zone ID", value: <CopyToClipboard variant="inline" textToCopy={zone.id} copySuccessText="Hosted zone ID copied" copyErrorText="Failed to copy" /> },
        { label: "Description", value: zone.description || "-" },
        { label: "Query log", value: zone.query_logging_arn || "-" },
        { label: "Type", value: `${capitalize(zone.type)} hosted zone` },
        { label: "Tier", value: capitalize(zone.tier) },
        { label: "Record count", value: zone.record_count },
        { label: "Created", value: <Box variant="span">{formatDate(zone.created_at)}</Box> },
        ...(zone.type === "private"
          ? [
              { label: "VPC ID", value: zone.vpc_id ?? "-" },
              { label: "VPC Region", value: zone.vpc_region ?? "-" },
            ]
          : [{ label: "Name servers", value: <NameServers zone={zone} /> }]),
      ]}
    />
  );
}
