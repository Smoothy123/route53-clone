"use client";

import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import FormField from "@cloudscape-design/components/form-field";
import Input from "@cloudscape-design/components/input";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { HostedZone } from "@/lib/types";

export default function DeleteZoneModal({
  zones,
  visible,
  onDismiss,
  onDeleted,
}: {
  zones: HostedZone[];
  visible: boolean;
  onDismiss: () => void;
  onDeleted: (deleted: HostedZone[], failed: { zone: HostedZone; message: string }[]) => void;
}) {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setConfirm("");
      setError(null);
    }
  }, [visible]);

  const single = zones.length === 1 ? zones[0] : null;
  const nonEmpty = zones.filter((z) => z.record_count > 2);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.deleteZones(zones.map((z) => z.id));
      const deleted = zones.filter((z) => res.succeeded.includes(z.id));
      const failed = res.failed.map((f) => ({ zone: zones.find((z) => z.id === f.id)!, message: f.message }));
      if (deleted.length === 0 && failed.length) {
        setError(failed.map((f) => f.message).join(" "));
      } else {
        onDeleted(deleted, failed);
      }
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
      header={single ? `Delete hosted zone ${single.name}?` : `Delete ${zones.length} hosted zones?`}
      footer={
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button variant="link" onClick={onDismiss}>Cancel</Button>
            <Button variant="primary" disabled={confirm !== "delete"} loading={busy} onClick={submit}>
              Delete
            </Button>
          </SpaceBetween>
        </Box>
      }
    >
      <SpaceBetween size="m">
        <Box>
          Delete the {single ? "hosted zone" : "hosted zones"} permanently? This action cannot be undone. Your domain might become unavailable on the
          internet.
        </Box>
        {!single && (
          <ul style={{ margin: 0 }}>
            {zones.map((z) => (
              <li key={z.id}>{z.name}</li>
            ))}
          </ul>
        )}
        {nonEmpty.length > 0 && (
          <Alert
            type="warning"
            header={`Take these actions to delete hosted zone ${nonEmpty.map((z) => z.name).join(", ")}`}
            action={
              single ? (
                <Button onClick={() => router.push(`/hostedzones/${single.id}`)}>Go to hosted zone details</Button>
              ) : undefined
            }
          >
            Complete the following steps to successfully delete this hosted zone. If you don&apos;t complete the steps, the deletion might be blocked by
            Route 53 service validation.
            <ul>
              <li>Delete all records in this hosted zone, except the default NS and SOA records.</li>
            </ul>
          </Alert>
        )}
        {error && <Alert type="error">{error}</Alert>}
        <FormField label={<span>To confirm that you want to delete the hosted zone, enter <i>delete</i> in the field.</span>}>
          <Input
            value={confirm}
            placeholder="delete"
            onChange={(e) => setConfirm(e.detail.value)}
            onKeyDown={(e) => e.detail.key === "Enter" && confirm === "delete" && submit()}
          />
        </FormField>
      </SpaceBetween>
    </Modal>
  );
}
