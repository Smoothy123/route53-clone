import type { DnsRecord, RecordInput, RoutingPolicy } from "./types";

export const RECORD_TYPES: { value: string; description: string; placeholder: string; hint?: string }[] = [
  { value: "A", description: "Routes traffic to an IPv4 address and some AWS resources", placeholder: "192.0.2.235" },
  { value: "AAAA", description: "Routes traffic to an IPv6 address and some AWS resources", placeholder: "2001:0db8:85a3:0:0:8a2e:0370:7334" },
  { value: "CAA", description: "Restricts CAs that can create SSL/TLS certifications for the domain", placeholder: '0 issue "caname.com"', hint: 'Format: [flags] [tag] "[value]"' },
  { value: "CNAME", description: "Routes traffic to another domain name and to some AWS resources", placeholder: "www.example.com" },
  { value: "DS", description: "Delegation signer, used to establish a chain of trust for DNSSEC", placeholder: "12345 13 2 E2D3C916F6DEEAC73294E8268FB5885044A833FC5459588F4A9184CFC41A5766" },
  { value: "HTTPS", description: "Provides the information that a client needs to connect to an HTTPS service", placeholder: '1 . alpn="h2,h3"' },
  { value: "MX", description: "Specifies mail servers", placeholder: "10 mailserver.example.com", hint: "Format: [priority] [mail server host name]" },
  { value: "NAPTR", description: "Is used by Dynamic Delegation Discovery System (DDDS) applications", placeholder: '100 100 "U" "" "!^.*$!sip:info@example.com!" .' },
  { value: "NS", description: "Name servers for a hosted zone", placeholder: "ns-1.example.com" },
  { value: "PTR", description: "Maps an IP address to a domain name", placeholder: "hostname.example.com" },
  { value: "SPF", description: "Lists the servers that are authorized to send email from a domain (not recommended)", placeholder: '"v=spf1 ip4:192.168.0.1/16 -all"' },
  { value: "SRV", description: "Application-specific values that identify servers", placeholder: "1 10 5269 xmpp-server.example.com", hint: "Format: [priority] [weight] [port] [server host name]" },
  { value: "SSHFP", description: "Specifies the fingerprint of the SSH public key", placeholder: "1 1 09F6A01D2175742B257C6B98B7C72C44C4040683" },
  { value: "SVCB", description: "Provides alternative endpoints for a service", placeholder: '1 . alpn="h2"' },
  { value: "TLSA", description: "Associates a TLS server certificate with a domain name", placeholder: "3 1 1 0123456789ABCDEF" },
  { value: "TXT", description: "Used to verify email senders and for application-specific values", placeholder: '"Sample Text Entries"' },
];

export const SOA_TYPE: { value: string; description: string; placeholder: string; hint?: string } = { value: "SOA", description: "Start of authority record", placeholder: "" };

export const typeLabel = (t: string) => {
  const meta = RECORD_TYPES.find((r) => r.value === t) ?? (t === "SOA" ? SOA_TYPE : undefined);
  return meta ? `${t} – ${meta.description}` : t;
};

export const ROUTING_POLICIES: { value: RoutingPolicy; label: string; description: string }[] = [
  { value: "simple", label: "Simple routing", description: "Route traffic to a single resource" },
  { value: "weighted", label: "Weighted", description: "Route traffic to multiple resources in proportions that you specify" },
  { value: "geolocation", label: "Geolocation", description: "Route traffic based on the location of your users" },
  { value: "latency", label: "Latency", description: "Route traffic to the Region that provides the best latency" },
  { value: "ip_based", label: "IP-based", description: "Route traffic based on the location of your users' IP addresses" },
  { value: "failover", label: "Failover", description: "Route traffic to a healthy resource when the primary is unhealthy" },
  { value: "multivalue", label: "Multivalue answer", description: "Respond with up to eight healthy records selected at random" },
  { value: "geoproximity", label: "Geoproximity", description: "Route traffic based on the location of your resources" },
];

export const AWS_REGIONS = [
  "us-east-1", "us-east-2", "us-west-1", "us-west-2", "ca-central-1", "eu-west-1", "eu-west-2", "eu-west-3", "eu-central-1",
  "eu-north-1", "ap-south-1", "ap-southeast-1", "ap-southeast-2", "ap-northeast-1", "ap-northeast-2", "sa-east-1",
];

export const LOCATIONS = ["Default", "Africa", "Antarctica", "Asia", "Europe", "North America", "Oceania", "South America", "India", "United States", "Germany", "Japan", "Brazil"];

export const ALIAS_TARGETS: { value: string; label: string; needsRegion: boolean; zoneId: string; placeholder: string }[] = [
  { value: "API Gateway API", label: "Alias to API Gateway API", needsRegion: true, zoneId: "Z1UJRXOUMOOFQ8", placeholder: "d-abcde12345.execute-api.us-east-1.amazonaws.com" },
  { value: "App Runner application", label: "Alias to App Runner application", needsRegion: true, zoneId: "Z01915732ZBZKC8D32TPT", placeholder: "abc123.us-east-1.awsapprunner.com" },
  { value: "Elastic Beanstalk environment", label: "Alias to Elastic Beanstalk environment", needsRegion: true, zoneId: "Z117KPS5GTRQ2G", placeholder: "my-env.us-east-1.elasticbeanstalk.com" },
  { value: "Application and Classic Load Balancer", label: "Alias to Application and Classic Load Balancer", needsRegion: true, zoneId: "Z35SXDOTRQ7X7K", placeholder: "dualstack.my-alb-1234567890.us-east-1.elb.amazonaws.com" },
  { value: "Network Load Balancer", label: "Alias to Network Load Balancer", needsRegion: true, zoneId: "Z26RNL4JYFTOTI", placeholder: "my-nlb-1234567890.elb.us-east-1.amazonaws.com" },
  { value: "CloudFront distribution", label: "Alias to CloudFront distribution", needsRegion: false, zoneId: "Z2FDTNDATAQYW2", placeholder: "d111111abcdef8.cloudfront.net" },
  { value: "S3 website endpoint", label: "Alias to S3 website endpoint", needsRegion: true, zoneId: "Z3AQBSTGFYJSTF", placeholder: "s3-website-us-east-1.amazonaws.com" },
  { value: "VPC endpoint", label: "Alias to VPC endpoint", needsRegion: true, zoneId: "Z7HUB22UULQXV", placeholder: "vpce-0123456789abcdef-abc123.vpce-svc-0123.us-east-1.vpce.amazonaws.com" },
  { value: "Another record in this hosted zone", label: "Alias to another record in this hosted zone", needsRegion: false, zoneId: "", placeholder: "www.example.com" },
];

/** Form state for one record (strings for numeric inputs so partial edits don't fight the user). */
export interface RecordDraft {
  key: string;
  name: string;
  type: string;
  alias: boolean;
  valueText: string;
  ttl: string;
  routing_policy: RoutingPolicy;
  set_identifier: string;
  weight: string;
  region: string;
  failover: "PRIMARY" | "SECONDARY" | "";
  geolocation: string;
  health_check_id: string;
  protected: boolean;
  alias_target_type: string;
  alias_region: string;
  alias_dns_name: string;
  evaluate_target_health: boolean;
}

let draftCounter = 0;

export function emptyDraft(): RecordDraft {
  return {
    key: `draft-${++draftCounter}`,
    name: "",
    type: "A",
    alias: false,
    valueText: "",
    ttl: "300",
    routing_policy: "simple",
    set_identifier: "",
    weight: "",
    region: "",
    failover: "",
    geolocation: "",
    health_check_id: "",
    protected: false,
    alias_target_type: "",
    alias_region: "us-east-1",
    alias_dns_name: "",
    evaluate_target_health: true,
  };
}

/** Strip the zone suffix so the name input shows only the subdomain part. */
export function relativeName(fqdn: string, zoneName: string): string {
  if (fqdn === zoneName) return "";
  return fqdn.endsWith("." + zoneName) ? fqdn.slice(0, -(zoneName.length + 1)) : fqdn;
}

export function draftFromRecord(r: DnsRecord, zoneName: string): RecordDraft {
  return {
    ...emptyDraft(),
    name: relativeName(r.name, zoneName),
    type: r.type,
    alias: r.alias,
    valueText: r.values.join("\n"),
    ttl: r.ttl === null ? "300" : String(r.ttl),
    routing_policy: r.routing_policy,
    set_identifier: r.set_identifier ?? "",
    weight: r.weight === null ? "" : String(r.weight),
    region: r.region ?? "",
    failover: r.failover ?? "",
    geolocation: r.geolocation ?? "",
    health_check_id: r.health_check_id ?? "",
    protected: r.protected,
    alias_target_type: r.alias_target?.target_type ?? "",
    alias_dns_name: r.alias_target?.dns_name ?? "",
    evaluate_target_health: r.alias_target?.evaluate_target_health ?? true,
  };
}

/** Client-side checks that mirror the API so users get inline errors before submitting. */
export function validateDraft(d: RecordDraft): Partial<Record<keyof RecordDraft, string>> {
  const errors: Partial<Record<keyof RecordDraft, string>> = {};
  if (d.name && !/^(\*\.)?([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?)(\.[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?)*\.?$|^\*$|^@$/i.test(d.name.trim())) {
    errors.name = "Enter a valid record name. Valid characters: a-z, 0-9, - (hyphen), _ (underscore), and * (wildcard, leftmost label only).";
  }
  if (d.alias) {
    if (!d.alias_target_type) errors.alias_target_type = "Choose an endpoint.";
    if (!d.alias_dns_name.trim()) errors.alias_dns_name = "Enter or choose the endpoint to route traffic to.";
  } else {
    const values = d.valueText.split("\n").map((v) => v.trim()).filter(Boolean);
    if (!values.length) errors.valueText = "Value is required.";
    else if (d.type === "A" && values.some((v) => !/^((25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(25[0-5]|2[0-4]\d|1?\d?\d)$/.test(v)))
      errors.valueText = "Enter a valid IPv4 address, such as 192.0.2.235. Enter multiple values on separate lines.";
    else if (d.type === "AAAA" && values.some((v) => !/^[0-9a-f:.]+$/i.test(v) || !v.includes(":")))
      errors.valueText = "Enter a valid IPv6 address.";
    else if ((d.type === "CNAME" || d.type === "SOA") && values.length > 1) errors.valueText = `A ${d.type} record can have only one value.`;
    else if (d.type === "MX" && values.some((v) => !/^\d{1,5}\s+\S+$/.test(v))) errors.valueText = "Format: [priority] [mail server host name], for example 10 mailserver.example.com.";
    else if (d.type === "SRV" && values.some((v) => !/^\d+\s+\d+\s+\d+\s+\S+$/.test(v))) errors.valueText = "Format: [priority] [weight] [port] [server host name].";
    else if (d.type === "CAA" && values.some((v) => !/^\d+\s+[a-z]+\s+.+$/i.test(v))) errors.valueText = 'Format: [flags] [tag] "[value]", for example 0 issue "amazon.com".';
    const ttl = Number(d.ttl);
    if (d.ttl.trim() === "" || !Number.isInteger(ttl) || ttl < 0 || ttl > 2147483647) errors.ttl = "TTL must be a whole number from 0 to 2147483647.";
  }
  if (d.routing_policy !== "simple") {
    if (!d.set_identifier.trim()) errors.set_identifier = "Record ID is required.";
    if (d.routing_policy === "weighted") {
      const w = Number(d.weight);
      if (d.weight.trim() === "" || !Number.isInteger(w) || w < 0 || w > 255) errors.weight = "Weight must be a whole number from 0 to 255.";
    }
    if (d.routing_policy === "latency" && !d.region) errors.region = "Choose a Region.";
    if (d.routing_policy === "failover" && !d.failover) errors.failover = "Choose a failover record type.";
    if (d.routing_policy === "geolocation" && !d.geolocation) errors.geolocation = "Choose a location.";
  }
  return errors;
}

export function draftToInput(d: RecordDraft): RecordInput {
  const target = ALIAS_TARGETS.find((t) => t.value === d.alias_target_type);
  return {
    name: d.name.trim() === "@" ? "" : d.name.trim(),
    type: d.type,
    ttl: d.alias ? null : Number(d.ttl),
    values: d.alias ? [] : d.valueText.split("\n").map((v) => v.trim()).filter(Boolean),
    alias: d.alias,
    alias_target: d.alias
      ? {
          dns_name: d.alias_dns_name.trim(),
          hosted_zone_id: target?.zoneId ?? "",
          evaluate_target_health: d.evaluate_target_health,
          target_type: d.alias_target_type,
        }
      : null,
    routing_policy: d.routing_policy,
    set_identifier: d.routing_policy === "simple" ? null : d.set_identifier.trim(),
    weight: d.routing_policy === "weighted" ? Number(d.weight) : null,
    region: d.routing_policy === "latency" ? d.region : null,
    failover: d.routing_policy === "failover" && d.failover ? d.failover : null,
    geolocation: d.routing_policy === "geolocation" ? d.geolocation : null,
    health_check_id: d.health_check_id.trim() || null,
    protected: d.protected,
  };
}

export function differentiator(r: DnsRecord): string {
  switch (r.routing_policy) {
    case "weighted":
      return r.weight === null ? "-" : String(r.weight);
    case "latency":
      return r.region ?? "-";
    case "failover":
      return r.failover ? r.failover[0] + r.failover.slice(1).toLowerCase() : "-";
    case "geolocation":
      return r.geolocation ?? "-";
    default:
      return "-";
  }
}

export const recordValue = (r: DnsRecord) => (r.alias ? r.alias_target?.dns_name ?? "" : r.values.join("\n"));
