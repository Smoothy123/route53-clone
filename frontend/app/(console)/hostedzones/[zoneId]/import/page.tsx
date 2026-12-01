"use client";

import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import FileUpload from "@cloudscape-design/components/file-upload";
import Form from "@cloudscape-design/components/form";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Spinner from "@cloudscape-design/components/spinner";
import Table from "@cloudscape-design/components/table";
import TextFilter from "@cloudscape-design/components/text-filter";
import Textarea from "@cloudscape-design/components/textarea";
import { useCollection } from "@cloudscape-design/collection-hooks";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import { useZone } from "@/components/useZone";
import { api, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import type { RecordInput, ZoneFilePreview } from "@/lib/types";

const PLACEHOLDER = "subdomain1 0s A 10.0.0.0\nsubdomain2 0s CNAME example.com.";

export default function ImportZoneFilePage() {
  const { zoneId } = useParams<{ zoneId: string }>();
  const router = useRouter();
  const flash = useFlash();
  const { zone, error: zoneError } = useZone(zoneId);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState<ZoneFilePreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!zone) return;
    if (!text.trim()) {
      setPreview(null);
      return;
    }
    setPreviewing(true);
    const t = setTimeout(() => {
      api
        .previewZoneFile(zone.id, text)
        .then(setPreview)
        .catch((e) => setError(errorMessage(e)))
        .finally(() => setPreviewing(false));
    }, 400);
    return () => clearTimeout(t);
  }, [text, zone]);

  const records = preview?.records ?? [];
  const { items, collectionProps, filterProps, paginationProps } = useCollection(records, {
    filtering: { filteringFunction: (r: RecordInput, t) => `${r.name} ${r.type} ${r.values.join(" ")}`.toLowerCase().includes(t.toLowerCase()) },
    pagination: { pageSize: 25 },
    sorting: { defaultState: { sortingColumn: { sortingField: "name" } } },
  });

  const crumbs = [
    { text: "Hosted zones", href: "/hostedzones" },
    { text: zone?.name ?? zoneId, href: `/hostedzones/${zoneId}` },
    { text: "Import zone file", href: `/hostedzones/${zoneId}/import` },
  ];

  if (!zone) {
    return (
      <ConsolePage breadcrumbs={crumbs} navigationOpenDefault={false}>
        {zoneError ? <Alert type="error">{zoneError}</Alert> : <Spinner size="large" />}
      </ConsolePage>
    );
  }

  const submit = async () => {
    setError(null);
    if (!text.trim()) {
      setError("Paste the contents of a zone file or upload one.");
      return;
    }
    setBusy(true);
    try {
      const res = await api.importZoneFile(zone.id, text);
      flash.success(`${res.created} record${res.created === 1 ? " was" : "s were"} successfully imported into ${zone.name}.${res.skipped.length ? ` ${res.skipped.length} record(s) were skipped.` : ""}`);
      router.push(`/hostedzones/${zone.id}`);
    } catch (e) {
      setError(errorMessage(e));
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
        <Form
          header={
            <Header variant="h1" info={<InfoLink title="Import zone file" />} description="You can create records for a Route 53 hosted zone by importing a zone file.">
              Import zone file
            </Header>
          }
          errorText={error}
          actions={
            <SpaceBetween direction="horizontal" size="xs">
              <Button formAction="none" variant="link" onClick={() => router.push(`/hostedzones/${zone.id}`)}>Cancel</Button>
              <Button variant="primary" loading={busy} disabled={Boolean(preview?.errors.length)}>Import</Button>
            </SpaceBetween>
          }
        >
          <SpaceBetween size="l">
            <Container header={<Header variant="h2" description="Paste the contents of your zone file below.">Zone file</Header>}>
              <SpaceBetween size="m">
                <FormField
                  stretch
                  constraintText="If the hosted zone already contains records that appear in the zone file, the import process fails, and no records are created. Enter multiple records on separate lines."
                >
                  <Textarea value={text} placeholder={PLACEHOLDER} rows={9} onChange={(e) => setText(e.detail.value)} spellcheck={false} />
                </FormField>
                <FormField label="Or upload a zone file" description="BIND format (.zone, .txt, .db)">
                  <FileUpload
                    value={files}
                    accept=".zone,.txt,.db,.bind,text/plain"
                    i18nStrings={{
                      uploadButtonText: () => "Choose file",
                      dropzoneText: () => "Drop file to upload",
                      removeFileAriaLabel: () => "Remove file",
                      limitShowFewer: "Show fewer files",
                      limitShowMore: "Show more files",
                      errorIconAriaLabel: "Error",
                      warningIconAriaLabel: "Warning",
                    }}
                    onChange={async ({ detail }) => {
                      setFiles(detail.value);
                      if (detail.value[0]) setText(await detail.value[0].text());
                    }}
                  />
                </FormField>
                {preview?.errors.map((e) => (
                  <Alert key={e} type="error" header="The zone file has errors">{e}</Alert>
                ))}
                {preview && preview.skipped.length > 0 && (
                  <Alert type="info" header={`${preview.skipped.length} record(s) will be skipped`}>
                    <ul style={{ margin: 0 }}>{preview.skipped.map((s) => <li key={s}>{s}</li>)}</ul>
                  </Alert>
                )}
              </SpaceBetween>
            </Container>
            <Table
              {...collectionProps}
              variant="container"
              loading={previewing}
              loadingText="Parsing zone file"
              items={items}
              header={
                <Header counter={`(${records.length})`} description="Route 53 creates the following records when you choose Import zone file. If you edit the contents of the zone file above, the table reflects your changes.">
                  Record preview for {zone.name}
                </Header>
              }
              filter={<TextFilter {...filterProps} filteringPlaceholder="Filter records by property or value" />}
              pagination={<Pagination {...paginationProps} />}
              columnDefinitions={[
                { id: "name", header: "Record name", cell: (r) => r.name.replace(/\.$/, ""), sortingField: "name" },
                { id: "type", header: "Type", cell: (r) => r.type, sortingField: "type" },
                { id: "value", header: "Value/Route traffic to", cell: (r) => <pre className="r53-pre">{r.values.join("\n")}</pre> },
                { id: "ttl", header: "TTL (seconds)", cell: (r) => r.ttl ?? "-", sortingField: "ttl" },
              ]}
              empty={<Box textAlign="center" color="inherit">This table displays records based on the contents of your zone file.</Box>}
            />
          </SpaceBetween>
        </Form>
      </form>
    </ConsolePage>
  );
}
