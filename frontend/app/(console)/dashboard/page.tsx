"use client";

import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Container from "@cloudscape-design/components/container";
import ContentLayout from "@cloudscape-design/components/content-layout";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import Link from "@cloudscape-design/components/link";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table from "@cloudscape-design/components/table";
import TextFilter from "@cloudscape-design/components/text-filter";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ConsolePage, { InfoLink } from "@/components/ConsolePage";
import { api } from "@/lib/api";
import { useFlash } from "@/lib/flash";
import type { DashboardSummary } from "@/lib/types";

const RESOURCES = [
  ["Documentation", "https://docs.aws.amazon.com/route53/"],
  ["API reference", "/api/docs"],
  ["FAQs", "https://aws.amazon.com/route53/faqs/"],
  ["Forum - DNS and health checks", "https://repost.aws/tags/TAvoNAbpoqTqSfXalNOHB8aw/amazon-route-53"],
  ["Forum - Domain name registration", "https://repost.aws/tags/TAvoNAbpoqTqSfXalNOHB8aw/amazon-route-53"],
  ["Request a limit increase", "https://console.aws.amazon.com/support/home#/case/create"],
] as const;

export default function DashboardPage() {
  const router = useRouter();
  const flash = useFlash();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [domain, setDomain] = useState("");
  const [domainError, setDomainError] = useState<string>();
  const [notifFilter, setNotifFilter] = useState("");

  useEffect(() => {
    api.dashboard().then(setSummary).catch(() => undefined);
  }, []);

  const checkDomain = () => {
    const d = domain.trim().toLowerCase();
    if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)) {
      setDomainError("Enter a valid domain name, such as example.com.");
      return;
    }
    setDomainError(undefined);
    flash.push({
      type: "info",
      header: `${d} — availability check is mocked`,
      content: "Domain registration isn't available in this clone. You can still create a hosted zone for this domain.",
      action: <Button onClick={() => router.push(`/hostedzones/create?name=${encodeURIComponent(d)}`)}>Create hosted zone</Button>,
    });
  };

  return (
    <ConsolePage breadcrumbs={[{ text: "Dashboard", href: "/dashboard" }]} contentType="dashboard" maxContentWidth={1120}>
      <ContentLayout header={<Header variant="h1" info={<InfoLink title="Route 53 Dashboard" />}>Route 53 Dashboard</Header>}>
        <SpaceBetween size="l">
          <Container>
            <ColumnLayout columns={4} variant="text-grid" minColumnWidth={180}>
              <SpaceBetween size="xs" alignItems="center">
                <Box variant="h3" textAlign="center">DNS management</Box>
                <Box textAlign="center">
                  <a
                    href="/hostedzones"
                    className="r53-dashboard-number"
                    onClick={(e) => {
                      e.preventDefault();
                      router.push("/hostedzones");
                    }}
                  >
                    {summary ? summary.hosted_zones : "–"}
                  </a>
                </Box>
                <Box textAlign="center">Hosted zones</Box>
              </SpaceBetween>
              <SpaceBetween size="s" alignItems="center">
                <Box variant="h3" textAlign="center">Availability monitoring</Box>
                <Box textAlign="center">Health checks monitor your applications and web resources, and direct DNS queries to healthy resources.</Box>
                <Button onClick={() => router.push("/healthchecks")}>Create health check</Button>
              </SpaceBetween>
              <SpaceBetween size="s" alignItems="center">
                <Box variant="h3" textAlign="center">Traffic management</Box>
                <Box textAlign="center">A visual tool that lets you easily create policies for multiple endpoints in complex configurations.</Box>
                <Button onClick={() => router.push("/traffic-policies")}>Create policy</Button>
              </SpaceBetween>
              <SpaceBetween size="s" alignItems="center">
                <Box variant="h3" textAlign="center">Domain registration</Box>
                <Box textAlign="center">A domain is the name, such as example.com, that your users use to access your application.</Box>
                <Button onClick={() => router.push("/domains")}>Register domain</Button>
              </SpaceBetween>
            </ColumnLayout>
          </Container>

          <Container header={<Header variant="h2">Register domain</Header>}>
            <SpaceBetween size="s">
              <Box>
                Find and register an available domain, or <Link onFollow={() => router.push("/domains")}>transfer your existing domains</Link> to Route 53.
              </Box>
              <FormField
                stretch
                errorText={domainError}
                constraintText="Each label (each part between dots) can be up to 63 characters long and must start with a-z or 0-9. Maximum length: 255 characters, including dots. Valid characters: a-z, 0-9, and - (hyphen)"
              >
                <Input
                  value={domain}
                  placeholder="Enter a domain name"
                  onChange={(e) => setDomain(e.detail.value)}
                  onKeyDown={(e) => e.detail.key === "Enter" && checkDomain()}
                />
              </FormField>
              <Button onClick={checkDomain}>Check</Button>
            </SpaceBetween>
          </Container>

          <Table
            header={
              <Header variant="h2" actions={<Button iconName="refresh" ariaLabel="Refresh notifications" />}>
                Notifications
              </Header>
            }
            filter={<TextFilter filteringText={notifFilter} filteringPlaceholder="Filter notifications" onChange={(e) => setNotifFilter(e.detail.filteringText)} />}
            pagination={<Pagination currentPageIndex={1} pagesCount={1} />}
            columnDefinitions={[
              { id: "resource", header: "Resource", cell: () => "" },
              { id: "status", header: "Status", cell: () => "" },
              { id: "updated", header: "Last update", cell: () => "", sortingField: "updated" },
            ]}
            sortingColumn={{ sortingField: "updated" }}
            sortingDescending
            items={[]}
            empty={<Box textAlign="center" color="inherit">No notifications to display</Box>}
          />

          <Container header={<Header variant="h2">More resources <Box variant="span" color="text-body-secondary">↗</Box></Header>}>
            <SpaceBetween size="xs">
              {RESOURCES.map(([label, href]) => (
                <Box key={label} padding={{ vertical: "xxs" }}>
                  <Link href={href} external={href.startsWith("http")} target="_blank">
                    {label}
                  </Link>
                </Box>
              ))}
            </SpaceBetween>
          </Container>

          <Container header={<Header variant="h2">Service health</Header>}>
            To view the current status of Route 53, see the{" "}
            <Link external href="https://health.aws.amazon.com/health/status">AWS Service Health Dashboard</Link>.
          </Container>
        </SpaceBetween>
      </ContentLayout>
    </ConsolePage>
  );
}
