export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface User {
  username: string;
  role: string;
  email: string;
  account_id: string;
  account_alias: string;
  account_name: string;
}

export interface Tag {
  key: string;
  value: string;
}

export type ZoneType = "public" | "private";
export type ZoneTier = "standard" | "advanced";

export interface HostedZone {
  id: string;
  name: string;
  description: string;
  type: ZoneType;
  tier: ZoneTier;
  vpc_region: string | null;
  vpc_id: string | null;
  query_logging_arn: string | null;
  created_by: string;
  record_count: number;
  name_servers: string[];
  tags: Tag[];
  created_at: string;
  updated_at: string;
}

export type RoutingPolicy =
  | "simple"
  | "weighted"
  | "latency"
  | "failover"
  | "geolocation"
  | "multivalue"
  | "ip_based"
  | "geoproximity";

export interface AliasTarget {
  dns_name: string;
  hosted_zone_id: string;
  evaluate_target_health: boolean;
  target_type: string;
}

export interface DnsRecord {
  id: string;
  zone_id: string;
  name: string;
  type: string;
  ttl: number | null;
  values: string[];
  alias: boolean;
  alias_target: AliasTarget | null;
  routing_policy: RoutingPolicy;
  set_identifier: string | null;
  weight: number | null;
  region: string | null;
  failover: "PRIMARY" | "SECONDARY" | null;
  geolocation: string | null;
  health_check_id: string | null;
  protected: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface RecordInput {
  name: string;
  type: string;
  ttl: number | null;
  values: string[];
  alias: boolean;
  alias_target: AliasTarget | null;
  routing_policy: RoutingPolicy;
  set_identifier: string | null;
  weight: number | null;
  region: string | null;
  failover: "PRIMARY" | "SECONDARY" | null;
  geolocation: string | null;
  health_check_id: string | null;
  protected: boolean;
}

export interface ChangeEntry {
  id: number;
  change_id: string;
  action: "CREATE" | "UPSERT" | "DELETE";
  record_name: string;
  record_type: string;
  details: Record<string, unknown>;
  performed_by: string;
  created_at: string;
}

export interface ZoneFilePreview {
  records: RecordInput[];
  skipped: string[];
  errors: string[];
}

export interface NotificationItem {
  id: number;
  source: string;
  title: string;
  resource: string;
  status: string;
  read: boolean;
  created_at: string;
}

export interface DashboardSummary {
  hosted_zones: number;
  public_zones: number;
  private_zones: number;
  records: number;
}

export interface BatchResult {
  succeeded: string[];
  failed: { id: string; code: string; message: string }[];
}
