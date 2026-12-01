"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import ContentLayout from "@cloudscape-design/components/content-layout";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useParams, useRouter } from "next/navigation";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import { PLACEHOLDER_TITLES } from "@/components/navConfig";

/** Mocked sections (Health checks, Resolver, Traffic flow, ...) render a "Coming soon" page. */
export default function ComingSoonPage() {
  const params = useParams<{ slug: string[] }>();
  const router = useRouter();
  const key = (params.slug ?? []).join("/");
  const meta = PLACEHOLDER_TITLES[key];

  if (!meta) {
    return (
      <ConsolePage breadcrumbs={[{ text: "Page not found", href: `/${key}` }]}>
        <ContentLayout header={<Header variant="h1">Page not found</Header>}>
          <Container>
            <SpaceBetween size="m">
              <Box>The page you requested doesn&apos;t exist.</Box>
              <Button onClick={() => router.push("/dashboard")}>Go to dashboard</Button>
            </SpaceBetween>
          </Container>
        </ContentLayout>
      </ConsolePage>
    );
  }

  const crumbs = meta.section ? [{ text: meta.section, href: `/${key}` }, { text: meta.title, href: `/${key}` }] : [{ text: meta.title, href: `/${key}` }];

  return (
    <ConsolePage breadcrumbs={crumbs}>
      <ContentLayout header={<Header variant="h1" info={<InfoLink title={meta.title}>{<p>{meta.description}</p>}</InfoLink>} description={meta.description}>{meta.title}</Header>}>
        <Container>
          <Box textAlign="center" padding={{ vertical: "xxxl" }}>
            <SpaceBetween size="m" alignItems="center">
              <Box variant="h2">Coming soon</Box>
              <Box color="text-body-secondary">
                {meta.title} is not part of this Route 53 clone yet. Hosted zones and DNS records are fully functional.
              </Box>
              <Button variant="primary" onClick={() => router.push("/hostedzones")}>Go to hosted zones</Button>
            </SpaceBetween>
          </Box>
        </Container>
      </ContentLayout>
    </ConsolePage>
  );
}
