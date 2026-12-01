"use client";

import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Modal from "@cloudscape-design/components/modal";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table from "@cloudscape-design/components/table";
import TextFilter from "@cloudscape-design/components/text-filter";
import { useCollection } from "@cloudscape-design/collection-hooks";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { recordValue } from "@/lib/records";
import type { DnsRecord } from "@/lib/types";

export default function DeleteRecordsModal({
  zoneId,
  records,
  visible,
  onDismiss,
  onDeleted,
}: {
  zoneId: string;
  records: DnsRecord[];
  visible: boolean;
  onDismiss: () => void;
  onDeleted: (deleted: DnsRecord[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { items, collectionProps, filterProps, paginationProps } = useCollection(records, {
    filtering: { filteringFunction: (r, text) => `${r.name} ${r.type} ${recordValue(r)}`.toLowerCase().includes(text.toLowerCase()) },
    pagination: { pageSize: 5 },
  });

  useEffect(() => {
    if (visible) setError(null);
  }, [visible]);

  const blocked = records.filter((r) => r.is_default || r.protected);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.deleteRecords(zoneId, records.map((r) => r.id));
      onDeleted(records);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onDismiss={onDismiss}
      header={records.length === 1 ? "Delete selected record?" : `Delete ${records.length} selected records?`}
      footer={
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button variant="link" onClick={onDismiss}>Cancel</Button>
            <Button variant="primary" loading={busy} disabled={blocked.length > 0} onClick={submit}>Delete</Button>
          </SpaceBetween>
        </Box>
      }
    >
      <SpaceBetween size="m">
        <Box>
          Delete the {records.length === 1 ? "record" : "records"} permanently? This action cannot be undone. Your domain might become unavailable on the
          internet.
        </Box>
        {blocked.length > 0 && (
          <Alert type="warning">
            {blocked.some((r) => r.is_default) && <div>You can&apos;t delete the SOA record or the NS record for the zone apex.</div>}
            {blocked.some((r) => r.protected) && <div>Protected records can&apos;t be deleted. Remove record protection first.</div>}
          </Alert>
        )}
        {error && <Alert type="error">{error}</Alert>}
        <Table
          {...collectionProps}
          variant="embedded"
          items={items}
          filter={<TextFilter {...filterProps} filteringPlaceholder="Search" />}
          pagination={<Pagination {...paginationProps} />}
          columnDefinitions={[
            { id: "name", header: "Record name", cell: (r) => r.name },
            { id: "type", header: "Type", cell: (r) => r.type },
            { id: "value", header: "Value/Route traffic to", cell: (r) => <Box variant="span"><span title={recordValue(r)}>{recordValue(r).split("\n")[0]}{r.values.length > 1 ? "…" : ""}</span></Box> },
          ]}
        />
      </SpaceBetween>
    </Modal>
  );
}
