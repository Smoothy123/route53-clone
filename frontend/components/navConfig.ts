import type { SideNavigationProps } from "@cloudscape-design/components/side-navigation";

export const NAV_ITEMS: SideNavigationProps.Item[] = [
  { type: "link", text: "Dashboard", href: "/dashboard" },
  { type: "link", text: "Hosted zones", href: "/hostedzones" },
  { type: "link", text: "Health checks", href: "/healthchecks" },
  { type: "link", text: "Profiles", href: "/profiles" },
  {
    type: "section",
    text: "Global Resolver",
    items: [
      { type: "link", text: "Global resolvers", href: "/global-resolvers", info: "New" as unknown as React.ReactNode },
      { type: "link", text: "Shared DNS views", href: "/shared-dns-views", info: "New" as unknown as React.ReactNode },
    ],
  },
  {
    type: "section",
    text: "VPC Resolver",
    items: [
      { type: "link", text: "VPCs", href: "/resolver/vpcs" },
      { type: "link", text: "Inbound endpoints", href: "/resolver/inbound-endpoints" },
      { type: "link", text: "Outbound endpoints", href: "/resolver/outbound-endpoints" },
      { type: "link", text: "Rules", href: "/resolver/rules" },
      { type: "link", text: "Query logging", href: "/resolver/query-logging" },
      { type: "link", text: "Outposts", href: "/resolver/outposts" },
    ],
  },
  {
    type: "section",
    text: "Domains",
    items: [
      { type: "link", text: "Registered domains", href: "/domains" },
      { type: "link", text: "Requests", href: "/domains/requests" },
    ],
  },
  {
    type: "section",
    text: "IP-based routing",
    items: [{ type: "link", text: "CIDR collections", href: "/cidr-collections" }],
  },
  {
    type: "section",
    text: "Traffic flow",
    items: [
      { type: "link", text: "Traffic policies", href: "/traffic-policies" },
      { type: "link", text: "Policy records", href: "/policy-records" },
    ],
  },
  { type: "divider" },
  { type: "link", text: "DNS Firewall", href: "/dns-firewall", external: true },
  { type: "link", text: "Application Recovery Controller", href: "/application-recovery-controller", external: true },
];

/** Titles for sections that are intentionally placeholders ("Coming soon"). */
export const PLACEHOLDER_TITLES: Record<string, { title: string; description: string; section?: string }> = {
  healthchecks: { title: "Health checks", description: "Health checks monitor your applications and web resources, and direct DNS queries to healthy resources." },
  profiles: { title: "Profiles", description: "Route 53 Profiles let you share DNS settings with VPCs and AWS accounts." },
  "global-resolvers": { title: "Global resolvers", description: "Resolve DNS queries for your workloads from anywhere.", section: "Global Resolver" },
  "shared-dns-views": { title: "Shared DNS views", description: "Share DNS views across accounts.", section: "Global Resolver" },
  "resolver/vpcs": { title: "VPCs", description: "VPC Resolver answers DNS queries for VPC domain names.", section: "VPC Resolver" },
  "resolver/inbound-endpoints": { title: "Inbound endpoints", description: "Forward DNS queries from your network to Route 53 Resolver.", section: "VPC Resolver" },
  "resolver/outbound-endpoints": { title: "Outbound endpoints", description: "Forward DNS queries from Route 53 Resolver to your network.", section: "VPC Resolver" },
  "resolver/rules": { title: "Rules", description: "Resolver rules specify the domains you want to forward queries for.", section: "VPC Resolver" },
  "resolver/query-logging": { title: "Query logging", description: "Log the DNS queries that originate in your VPCs.", section: "VPC Resolver" },
  "resolver/outposts": { title: "Outposts", description: "Resolver on AWS Outposts racks.", section: "VPC Resolver" },
  domains: { title: "Registered domains", description: "Register and manage domain names.", section: "Domains" },
  "domains/requests": { title: "Requests", description: "Pending domain registration and transfer requests.", section: "Domains" },
  "cidr-collections": { title: "CIDR collections", description: "Route traffic based on the IP address of the client.", section: "IP-based routing" },
  "traffic-policies": { title: "Traffic policies", description: "A visual tool that lets you easily create policies for multiple endpoints in complex configurations.", section: "Traffic flow" },
  "policy-records": { title: "Policy records", description: "Records created from traffic policies.", section: "Traffic flow" },
  "dns-firewall": { title: "DNS Firewall", description: "Filter and regulate outbound DNS traffic for your VPCs." },
  "application-recovery-controller": { title: "Application Recovery Controller", description: "Manage and coordinate recovery for your applications across Regions and Availability Zones." },
};
