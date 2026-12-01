"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import Form from "@cloudscape-design/components/form";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import Link from "@cloudscape-design/components/link";
import Select from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import Tiles from "@cloudscape-design/components/tiles";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import TagsEditor, { tagsValid } from "@/components/TagsEditor";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import type { Tag, ZoneTier, ZoneType } from "@/lib/types";

const REGIONS = ["us-east-1", "us-east-2", "us-west-1", "us-west-2", "eu-west-1", "eu-central-1", "ap-south-1", "ap-southeast-1", "ap-northeast-1"];
const VPCS = ["vpc-0a1b2c3d4e5f6a7b8", "vpc-0f9e8d7c6b5a49382", "vpc-01234abcd5678ef90"];

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.?$/i;

function CreateHostedZoneForm() {
  const router = useRouter();
  const params = useSearchParams();
  const flash = useFlash();
  const [name, setName] = useState(params.get("name") ?? "");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<ZoneType>("public");
  const [tier, setTier] = useState<ZoneTier>("standard");
  const [region, setRegion] = useState<string | null>(null);
  const [vpc, setVpc] = useState<string | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<{ code: string; message: string } | null>(null);

  const nameError = submitted && !name.trim() ? "Domain name is required." : submitted && !DOMAIN_RE.test(name.trim()) ? "Enter a valid domain name, such as example.com." : serverError?.code === "InvalidDomainName" || serverError?.code === "HostedZoneAlreadyExists" ? serverError.message : undefined;

  const submit = async () => {
    setSubmitted(true);
    setServerError(null);
    if (!name.trim() || !DOMAIN_RE.test(name.trim()) || description.length > 256 || !tagsValid(tags)) return;
    if (type === "private" && (!region || !vpc)) return;
    setBusy(true);
    try {
      const zone = await api.createZone({
        name: name.trim(),
        description,
        type,
        tier,
        vpc_region: type === "private" ? region : null,
        vpc_id: type === "private" ? vpc : null,
        tags: tags.map((t) => ({ key: t.key.trim(), value: t.value })),
      });
      flash.success(
        `Hosted zone ${zone.name} was successfully created. Now you can create records in the hosted zone to specify how you want Route 53 to route traffic for your domain.`,
      );
      router.push(`/hostedzones/${zone.id}`);
    } catch (e) {
      setServerError(e instanceof ApiError ? { code: e.code, message: e.message } : { code: "Error", message: errorMessage(e) });
      setBusy(false);
    }
  };

  return (
    <ConsolePage
      breadcrumbs={[
        { text: "Hosted zones", href: "/hostedzones" },
        { text: "Create hosted zone", href: "/hostedzones/create" },
      ]}
      contentType="form"
      navigationOpenDefault={false}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Form
          header={<Header variant="h1" info={<InfoLink title="Create hosted zone" />}>Create hosted zone</Header>}
          errorText={serverError && !nameError ? serverError.message : undefined}
          actions={
            <SpaceBetween direction="horizontal" size="xs">
              <Button formAction="none" variant="link" onClick={() => router.push("/hostedzones")}>Cancel</Button>
              <Button variant="primary" loading={busy}>Create hosted zone</Button>
            </SpaceBetween>
          }
        >
          <SpaceBetween size="l">
            <Container
              header={
                <Header variant="h2" description="A hosted zone is a container that holds information about how you want to route traffic for a domain, such as example.com, and its subdomains.">
                  Hosted zone configuration
                </Header>
              }
            >
              <SpaceBetween size="l">
                <FormField
                  label="Domain name"
                  info={<InfoLink title="Domain name"><p>Enter the name of the domain that you want to route traffic for, for example, example.com.</p></InfoLink>}
                  description="This is the name of the domain that you want to route traffic for."
                  constraintText={"Valid characters: a-z, 0-9, ! \" # $ % & ' ( ) * + , - / : ; < = > ? @ [ \\ ] ^ _ ` { | } . ~"}
                  errorText={nameError}
                  stretch
                >
                  <Input value={name} placeholder="example.com" onChange={(e) => setName(e.detail.value)} autoFocus />
                </FormField>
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
                <FormField label="Type" info={<InfoLink title="Type" />} description="The type indicates whether you want to route traffic on the internet or in an Amazon VPC." stretch>
                  <Tiles
                    value={type}
                    onChange={(e) => setType(e.detail.value as ZoneType)}
                    items={[
                      { value: "public", label: "Public hosted zone", description: "A public hosted zone determines how traffic is routed on the internet." },
                      { value: "private", label: "Private hosted zone", description: "A private hosted zone determines how traffic is routed within an Amazon VPC." },
                    ]}
                  />
                </FormField>
                <FormField
                  label="Tier"
                  description={
                    <>
                      Choose the tier for this hosted zone. Advanced offers additional features to protect your hosted zone from risky changes.{" "}
                      <Link external href="https://aws.amazon.com/route53/pricing/" fontSize="inherit">View pricing</Link>
                    </>
                  }
                  stretch
                >
                  <Tiles
                    value={tier}
                    onChange={(e) => setTier(e.detail.value as ZoneTier)}
                    items={[
                      {
                        value: "standard",
                        label: "Standard",
                        description: (
                          <>
                            A container for records that route traffic to your domain and its subdomains. Includes:
                            <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                              <li>Record set protection</li>
                              <li>Name server integrity checks</li>
                            </ul>
                          </>
                        ),
                      },
                      {
                        value: "advanced",
                        label: "Advanced",
                        description: (
                          <>
                            Offers additional guardrails and resilience features:
                            <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                              <li>Record/delegation deletion checks</li>
                              <li>365 days of change history</li>
                            </ul>
                          </>
                        ),
                      },
                    ]}
                  />
                </FormField>
              </SpaceBetween>
            </Container>

            {type === "private" && (
              <Container header={<Header variant="h2" info={<InfoLink title="VPCs to associate with the hosted zone" />} description="To use this hosted zone to resolve DNS queries for one or more VPCs, choose the VPCs.">VPCs to associate with the hosted zone</Header>}>
                <SpaceBetween size="l">
                  <Alert type="info">To use private hosted zones, you must set the following Amazon VPC settings to true: enableDnsHostnames and enableDnsSupport.</Alert>
                  <SpaceBetween direction="horizontal" size="l">
                    <FormField label="Region" errorText={submitted && !region ? "Choose a Region." : undefined}>
                      <div style={{ minWidth: 260 }}>
                        <Select
                          selectedOption={region ? { value: region, label: region } : null}
                          placeholder="Choose Region"
                          options={REGIONS.map((r) => ({ value: r, label: r }))}
                          onChange={(e) => setRegion(e.detail.selectedOption.value ?? null)}
                        />
                      </div>
                    </FormField>
                    <FormField label="VPC ID" errorText={submitted && !vpc ? "Choose a VPC." : undefined}>
                      <div style={{ minWidth: 300 }}>
                        <Select
                          selectedOption={vpc ? { value: vpc, label: vpc } : null}
                          placeholder="Choose VPC"
                          disabled={!region}
                          options={VPCS.map((v) => ({ value: v, label: v }))}
                          onChange={(e) => setVpc(e.detail.selectedOption.value ?? null)}
                        />
                      </div>
                    </FormField>
                  </SpaceBetween>
                </SpaceBetween>
              </Container>
            )}

            <Container header={<Header variant="h2" info={<InfoLink title="Tags" />} description="Apply tags to hosted zones to help organize and identify them.">Tags</Header>}>
              <TagsEditor tags={tags} onChange={setTags} />
            </Container>
          </SpaceBetween>
        </Form>
      </form>
    </ConsolePage>
  );
}

export default function CreateHostedZonePage() {
  return (
    <Suspense>
      <CreateHostedZoneForm />
    </Suspense>
  );
}
