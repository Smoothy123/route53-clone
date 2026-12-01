"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import Form from "@cloudscape-design/components/form";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Spinner from "@cloudscape-design/components/spinner";
import Textarea from "@cloudscape-design/components/textarea";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import TagsEditor, { tagsValid } from "@/components/TagsEditor";
import { api, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import { capitalize } from "@/lib/format";
import type { HostedZone, Tag } from "@/lib/types";

export default function EditHostedZonePage() {
  const { zoneId } = useParams<{ zoneId: string }>();
  const router = useRouter();
  const flash = useFlash();
  const [zone, setZone] = useState<HostedZone | null>(null);
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getZone(zoneId)
      .then((z) => {
        setZone(z);
        setDescription(z.description);
        setTags(z.tags);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [zoneId]);

  const save = async () => {
    if (!zone || description.length > 256 || !tagsValid(tags)) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateZone(zone.id, { description, tags: tags.map((t) => ({ key: t.key.trim(), value: t.value })) });
      flash.success(`Hosted zone ${zone.name} was successfully updated.`);
      router.push(`/hostedzones/${zone.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const crumbs = [
    { text: "Hosted zones", href: "/hostedzones" },
    { text: zone?.name ?? zoneId, href: `/hostedzones/${zoneId}` },
    { text: "Edit", href: `/hostedzones/${zoneId}/edit` },
  ];

  return (
    <ConsolePage breadcrumbs={crumbs} contentType="form" navigationOpenDefault={false}>
      {!zone ? (
        error ? <Box color="text-status-error">{error}</Box> : <Spinner size="large" />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Form
            header={<Header variant="h1" info={<InfoLink title="Edit hosted zone" />}>Edit {zone.name}</Header>}
            errorText={error}
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button formAction="none" variant="link" onClick={() => router.push(`/hostedzones/${zone.id}`)}>Cancel</Button>
                <Button variant="primary" loading={busy}>Save changes</Button>
              </SpaceBetween>
            }
          >
            <SpaceBetween size="l">
              <Container header={<Header variant="h2" description="A hosted zone is a container that holds information about how you want to route traffic for a domain, such as example.com, and its subdomains.">Edit hosted zone</Header>}>
                <SpaceBetween size="l">
                  <KeyValuePairs
                    columns={1}
                    items={[
                      { label: "Domain name", value: zone.name },
                      { label: "Hosted zone ID", value: zone.id },
                      { label: "Record count", value: zone.record_count },
                      { label: "Type", value: `${capitalize(zone.type)} hosted zone` },
                    ]}
                  />
                  <FormField
                    label={<span>Description - <i>optional</i></span>}
                    info={<InfoLink title="Description" />}
                    description="This value lets you distinguish hosted zones that have the same name."
                    constraintText={`The description can have up to 256 characters. ${description.length}/256`}
                    errorText={description.length > 256 ? "The description can't exceed 256 characters." : undefined}
                    stretch
                  >
                    <Textarea value={description} placeholder="The hosted zone is used for..." rows={2} onChange={(e) => setDescription(e.detail.value)} />
                  </FormField>
                </SpaceBetween>
              </Container>
              <Container header={<Header variant="h2" info={<InfoLink title="Tags" />} description="Apply tags to hosted zones to help organize and identify them.">Tags</Header>}>
                <TagsEditor tags={tags} onChange={setTags} />
              </Container>
            </SpaceBetween>
          </Form>
        </form>
      )}
    </ConsolePage>
  );
}
