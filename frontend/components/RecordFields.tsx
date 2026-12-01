"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Checkbox from "@cloudscape-design/components/checkbox";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import FormField from "@cloudscape-design/components/form-field";
import Grid from "@cloudscape-design/components/grid";
import Input from "@cloudscape-design/components/input";
import Select from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import Toggle from "@cloudscape-design/components/toggle";
import { InfoLink } from "./ConsolePage";
import {
  ALIAS_TARGETS,
  AWS_REGIONS,
  LOCATIONS,
  RECORD_TYPES,
  ROUTING_POLICIES,
  SOA_TYPE,
  type RecordDraft,
  typeLabel,
} from "@/lib/records";

type Errors = Partial<Record<keyof RecordDraft, string>>;

function TtlField({ draft, onChange, error }: { draft: RecordDraft; onChange: (p: Partial<RecordDraft>) => void; error?: string }) {
  return (
    <FormField label="TTL (seconds)" info={<InfoLink title="TTL (seconds)"><p>The amount of time, in seconds, that you want DNS recursive resolvers to cache information about this record.</p></InfoLink>} constraintText="Recommended values: 60 to 172800 (two days)" errorText={error} stretch>
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <Input type="number" inputMode="numeric" value={draft.ttl} onChange={(e) => onChange({ ttl: e.detail.value })} />
        </div>
        <Button formAction="none" onClick={() => onChange({ ttl: "60" })}>1m</Button>
        <Button formAction="none" onClick={() => onChange({ ttl: "3600" })}>1h</Button>
        <Button formAction="none" onClick={() => onChange({ ttl: "86400" })}>1d</Button>
      </div>
    </FormField>
  );
}

function RoutingFields({ draft, onChange, errors }: { draft: RecordDraft; onChange: (p: Partial<RecordDraft>) => void; errors: Errors }) {
  const p = draft.routing_policy;
  if (p === "simple") return null;
  return (
    <ColumnLayout columns={2}>
      {p === "weighted" && (
        <FormField label="Weight" constraintText="Enter a value from 0 to 255." errorText={errors.weight}>
          <Input type="number" value={draft.weight} placeholder="0-255" onChange={(e) => onChange({ weight: e.detail.value })} />
        </FormField>
      )}
      {p === "latency" && (
        <FormField label="Region" errorText={errors.region}>
          <Select
            selectedOption={draft.region ? { value: draft.region, label: draft.region } : null}
            placeholder="Choose Region"
            options={AWS_REGIONS.map((r) => ({ value: r, label: r }))}
            onChange={(e) => onChange({ region: e.detail.selectedOption.value ?? "" })}
            filteringType="auto"
          />
        </FormField>
      )}
      {p === "failover" && (
        <FormField label="Failover record type" errorText={errors.failover}>
          <Select
            selectedOption={draft.failover ? { value: draft.failover, label: draft.failover === "PRIMARY" ? "Primary" : "Secondary" } : null}
            placeholder="Choose failover record type"
            options={[{ value: "PRIMARY", label: "Primary" }, { value: "SECONDARY", label: "Secondary" }]}
            onChange={(e) => onChange({ failover: (e.detail.selectedOption.value ?? "") as RecordDraft["failover"] })}
          />
        </FormField>
      )}
      {p === "geolocation" && (
        <FormField label="Location" errorText={errors.geolocation}>
          <Select
            selectedOption={draft.geolocation ? { value: draft.geolocation, label: draft.geolocation } : null}
            placeholder="Choose location"
            options={LOCATIONS.map((l) => ({ value: l, label: l }))}
            onChange={(e) => onChange({ geolocation: e.detail.selectedOption.value ?? "" })}
            filteringType="auto"
          />
        </FormField>
      )}
      <FormField label="Health check - optional" description="Health check ID to associate with this record.">
        <Input value={draft.health_check_id} placeholder="Health check ID" onChange={(e) => onChange({ health_check_id: e.detail.value })} />
      </FormField>
      <FormField label="Record ID" description="Enter a value that uniquely identifies this record among records with the same name and type." errorText={errors.set_identifier}>
        <Input value={draft.set_identifier} placeholder="Record ID" onChange={(e) => onChange({ set_identifier: e.detail.value })} />
      </FormField>
    </ColumnLayout>
  );
}

function AliasFields({ draft, onChange, errors }: { draft: RecordDraft; onChange: (p: Partial<RecordDraft>) => void; errors: Errors }) {
  const target = ALIAS_TARGETS.find((t) => t.value === draft.alias_target_type);
  return (
    <FormField label="Route traffic to" info={<InfoLink title="Route traffic to" />} stretch errorText={errors.alias_target_type ?? errors.alias_dns_name}>
      <SpaceBetween size="xs">
        <Select
          selectedOption={target ? { value: target.value, label: target.label } : null}
          placeholder="Choose endpoint"
          options={ALIAS_TARGETS.map((t) => ({ value: t.value, label: t.label }))}
          onChange={(e) => onChange({ alias_target_type: e.detail.selectedOption.value ?? "" })}
        />
        {target?.needsRegion && (
          <Select
            selectedOption={{ value: draft.alias_region, label: draft.alias_region }}
            options={AWS_REGIONS.map((r) => ({ value: r, label: r }))}
            onChange={(e) => onChange({ alias_region: e.detail.selectedOption.value ?? "us-east-1" })}
          />
        )}
        <Input
          value={draft.alias_dns_name}
          placeholder={target?.placeholder ?? "Choose endpoint first"}
          disabled={!target}
          onChange={(e) => onChange({ alias_dns_name: e.detail.value })}
        />
        <Toggle checked={draft.evaluate_target_health} onChange={(e) => onChange({ evaluate_target_health: e.detail.checked })}>
          Evaluate target health
        </Toggle>
      </SpaceBetween>
    </FormField>
  );
}

/** One record's fields — used in Quick create (layout="wide") and the split-panel editor (layout="narrow"). */
export default function RecordFields({
  draft,
  onChange,
  zoneName,
  errors,
  layout = "wide",
  editing = false,
  isDefault = false,
}: {
  draft: RecordDraft;
  onChange: (patch: Partial<RecordDraft>) => void;
  zoneName: string;
  errors: Errors;
  layout?: "wide" | "narrow";
  editing?: boolean;
  isDefault?: boolean;
}) {
  const typeMeta = RECORD_TYPES.find((t) => t.value === draft.type) ?? (draft.type === "SOA" ? SOA_TYPE : RECORD_TYPES[0]);
  const policy = ROUTING_POLICIES.find((p) => p.value === draft.routing_policy)!;
  const aliasAllowed = !["NS", "SOA", "SSHFP", "TLSA"].includes(draft.type);

  const nameField = (
    <FormField label="Record name" info={<InfoLink title="Record name"><p>Enter the subdomain name, or leave blank to create a record for the root domain ({zoneName}).</p></InfoLink>} constraintText="Keep blank to create a record for the root domain." errorText={errors.name} stretch>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Input value={draft.name} placeholder="subdomain" disabled={editing} onChange={(e) => onChange({ name: e.detail.value })} />
        </div>
        <span className="r53-zone-suffix">{zoneName}</span>
      </div>
    </FormField>
  );

  const typeField = (
    <FormField label="Record type" info={<InfoLink title="Record type" />} stretch>
      <Select
        disabled={editing}
        selectedOption={{ value: draft.type, label: typeLabel(draft.type) }}
        options={RECORD_TYPES.map((t) => ({ value: t.value, label: `${t.value} – ${t.description}` }))}
        onChange={(e) => {
          const type = e.detail.selectedOption.value ?? "A";
          onChange({ type, alias: draft.alias && !["NS", "SSHFP", "TLSA"].includes(type) });
        }}
      />
    </FormField>
  );

  const valueField = draft.alias ? (
    <AliasFields draft={draft} onChange={onChange} errors={errors} />
  ) : (
    <FormField
      label="Value"
      info={<InfoLink title="Value" />}
      constraintText={
        draft.type === "SOA"
          ? "Format: [authority-domain] [hostmaster-email-address] [zone-serial-number] [refresh-time] [retry-time] [expire-time] [negative caching TTL]"
          : typeMeta.hint
            ? `Enter multiple values on separate lines. ${typeMeta.hint}`
            : "Enter multiple values on separate lines."
      }
      errorText={errors.valueText}
      stretch
    >
      <Textarea value={draft.valueText} placeholder={typeMeta.placeholder} rows={3} onChange={(e) => onChange({ valueText: e.detail.value })} />
    </FormField>
  );

  const routingField = (
    <FormField label="Routing policy" info={<InfoLink title="Routing policy" />} stretch>
      <Select
        disabled={isDefault}
        selectedOption={{ value: policy.value, label: policy.label }}
        options={ROUTING_POLICIES.map((p) => ({ value: p.value, label: p.label, description: p.description }))}
        onChange={(e) => onChange({ routing_policy: (e.detail.selectedOption.value ?? "simple") as RecordDraft["routing_policy"] })}
      />
    </FormField>
  );

  const aliasToggle = (
    <Toggle checked={draft.alias} disabled={!aliasAllowed || isDefault} onChange={(e) => onChange({ alias: e.detail.checked })}>
      Alias
    </Toggle>
  );

  const protection = !isDefault && (
    <FormField label="Record protection" info={<InfoLink title="Record protection" />}>
      <Checkbox
        checked={draft.protected}
        onChange={(e) => onChange({ protected: e.detail.checked })}
        description="Prevent the record from being modified or deleted. The record protection must be removed to make changes to the record."
      >
        Enable record protection
      </Checkbox>
    </FormField>
  );

  if (layout === "narrow") {
    return (
      <SpaceBetween size="m">
        {editing ? (
          <>
            <Box>
              <Box variant="awsui-key-label">Record name</Box>
              <Box padding={{ top: "xxxs" }}>{draft.name ? `${draft.name}.${zoneName}` : zoneName}</Box>
            </Box>
            <Box>
              <Box variant="awsui-key-label">Record type</Box>
              <Box padding={{ top: "xxxs" }}>{typeLabel(draft.type)}</Box>
            </Box>
          </>
        ) : (
          <>
            {nameField}
            {typeField}
          </>
        )}
        {aliasToggle}
        {valueField}
        {!draft.alias && <TtlField draft={draft} onChange={onChange} error={errors.ttl} />}
        {routingField}
        <RoutingFields draft={draft} onChange={onChange} errors={errors} />
      </SpaceBetween>
    );
  }

  return (
    <SpaceBetween size="l">
      <Grid gridDefinition={[{ colspan: { default: 12, s: 6 } }, { colspan: { default: 12, s: 6 } }]}>
        {nameField}
        {typeField}
      </Grid>
      {aliasToggle}
      {valueField}
      <Grid gridDefinition={[{ colspan: { default: 12, s: 6 } }, { colspan: { default: 12, s: 6 } }]}>
        {draft.alias ? <div /> : <TtlField draft={draft} onChange={onChange} error={errors.ttl} />}
        {routingField}
      </Grid>
      <RoutingFields draft={draft} onChange={onChange} errors={errors} />
      {protection}
    </SpaceBetween>
  );
}
