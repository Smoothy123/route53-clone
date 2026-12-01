import type {
  BatchResult,
  ChangeEntry,
  DashboardSummary,
  DnsRecord,
  HostedZone,
  NotificationItem,
  Page,
  RecordInput,
  Tag,
  User,
  ZoneFilePreview,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public index?: number,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | string[] | undefined | null>;

function qs(params?: Query): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) v.forEach((item) => sp.append(k, item));
    else sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const res = await fetch(`/api${path}${qs(query)}`, {
    method,
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 401 && path !== "/auth/login") {
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      const redirect = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login?redirect=${redirect}`;
    }
  }
  if (!res.ok) {
    let code = "Error";
    let message = `Request failed with status ${res.status}`;
    let index: number | undefined;
    try {
      const data = await res.json();
      code = data.code ?? code;
      message = data.message ?? message;
      index = data.index;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, code, message, index);
  }
  if (res.status === 204) return undefined as T;
  const type = res.headers.get("content-type") ?? "";
  return (type.includes("application/json") ? res.json() : res.text()) as Promise<T>;
}

export interface ListParams {
  search?: string | string[];
  page?: number;
  page_size?: number;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
}

export const api = {
  login: (account: string, username: string, password: string) =>
    request<{ user: User; expires_at: string }>("POST", "/auth/login", { account, username, password }),
  logout: () => request<void>("POST", "/auth/logout"),
  me: () => request<User>("GET", "/auth/me"),

  dashboard: () => request<DashboardSummary>("GET", "/dashboard"),
  notifications: () => request<NotificationItem[]>("GET", "/notifications"),
  markNotificationsRead: () => request<void>("POST", "/notifications/read"),

  listZones: (params: ListParams & { type?: string; tier?: string } = {}) =>
    request<Page<HostedZone>>("GET", "/hostedzones", undefined, params as Query),
  getZone: (id: string) => request<HostedZone>("GET", `/hostedzones/${id}`),
  createZone: (body: {
    name: string;
    description: string;
    type: string;
    tier: string;
    vpc_region?: string | null;
    vpc_id?: string | null;
    tags: Tag[];
  }) => request<HostedZone>("POST", "/hostedzones", body),
  updateZone: (id: string, body: { description?: string; tier?: string; tags?: Tag[]; query_logging_arn?: string }) =>
    request<HostedZone>("PATCH", `/hostedzones/${id}`, body),
  deleteZone: (id: string) => request<void>("DELETE", `/hostedzones/${id}`),
  deleteZones: (ids: string[]) => request<BatchResult>("POST", "/hostedzones/batch-delete", { ids }),
  listChanges: (id: string, params: ListParams = {}) =>
    request<Page<ChangeEntry>>("GET", `/hostedzones/${id}/changes`, undefined, params as Query),
  exportZone: (id: string, format: "bind" | "json") =>
    request<string | object>("GET", `/hostedzones/${id}/export`, undefined, { format }),

  listRecords: (
    zoneId: string,
    params: ListParams & { type?: string[]; routing_policy?: string[]; alias?: string } = {},
  ) => request<Page<DnsRecord>>("GET", `/hostedzones/${zoneId}/records`, undefined, params as Query),
  createRecords: (zoneId: string, records: RecordInput[]) =>
    request<DnsRecord[]>("POST", `/hostedzones/${zoneId}/records`, { records }),
  updateRecord: (zoneId: string, recordId: string, record: RecordInput) =>
    request<DnsRecord>("PUT", `/hostedzones/${zoneId}/records/${recordId}`, record),
  deleteRecords: (zoneId: string, ids: string[]) =>
    request<BatchResult>("POST", `/hostedzones/${zoneId}/records/batch-delete`, { ids }),
  setProtection: (zoneId: string, ids: string[], value: boolean) =>
    request<DnsRecord[]>("POST", `/hostedzones/${zoneId}/records/protection`, { ids, protected: value }),
  previewZoneFile: (zoneId: string, zone_file: string) =>
    request<ZoneFilePreview>("POST", `/hostedzones/${zoneId}/zonefile/preview`, { zone_file }),
  importZoneFile: (zoneId: string, zone_file: string) =>
    request<{ created: number; skipped: string[] }>("POST", `/hostedzones/${zoneId}/zonefile/import`, { zone_file }),
};

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
