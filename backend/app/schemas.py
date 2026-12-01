from datetime import datetime, timezone
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

T = TypeVar("T")

# SQLite drops tz info; everything is stored in UTC so re-attach it for clients.
UtcDatetime = Annotated[datetime, AfterValidator(lambda d: d if d.tzinfo else d.replace(tzinfo=timezone.utc))]

RecordType = Literal["A", "AAAA", "CAA", "CNAME", "DS", "HTTPS", "MX", "NAPTR", "NS", "PTR", "SOA", "SPF", "SRV", "SSHFP", "SVCB", "TLSA", "TXT"]
RoutingPolicy = Literal["simple", "weighted", "latency", "failover", "geolocation", "multivalue", "ip_based", "geoproximity"]


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


class ApiError(BaseModel):
    code: str
    message: str


# ---------- auth ----------
class LoginRequest(BaseModel):
    account: str = Field(min_length=1, description="Account ID (12 digits) or account alias")
    username: str = Field(min_length=1)
    password: str = Field(min_length=1)


class UserOut(BaseModel):
    username: str
    role: str
    email: str
    account_id: str
    account_alias: str
    account_name: str


class LoginResponse(BaseModel):
    user: UserOut
    expires_at: UtcDatetime


# ---------- hosted zones ----------
class Tag(BaseModel):
    key: str = Field(min_length=1, max_length=128)
    value: str = Field(default="", max_length=256)


class HostedZoneCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str = Field(default="", max_length=256)
    type: Literal["public", "private"] = "public"
    tier: Literal["standard", "advanced"] = "standard"
    vpc_region: str | None = None
    vpc_id: str | None = None
    tags: list[Tag] = Field(default_factory=list, max_length=50)


class HostedZoneUpdate(BaseModel):
    description: str | None = Field(default=None, max_length=256)
    tier: Literal["standard", "advanced"] | None = None
    tags: list[Tag] | None = Field(default=None, max_length=50)
    query_logging_arn: str | None = None


class HostedZoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str
    type: str
    tier: str
    vpc_region: str | None
    vpc_id: str | None
    query_logging_arn: str | None
    created_by: str
    record_count: int
    name_servers: list[str]
    tags: list[Tag]
    created_at: UtcDatetime
    updated_at: UtcDatetime


class BatchIds(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=1000)


class BatchResult(BaseModel):
    succeeded: list[str]
    failed: list[dict]


# ---------- records ----------
class AliasTarget(BaseModel):
    dns_name: str = Field(min_length=1, max_length=1024)
    hosted_zone_id: str = Field(default="", max_length=32)
    evaluate_target_health: bool = False
    target_type: str = Field(default="", max_length=64)  # e.g. "CloudFront distribution"


class RecordIn(BaseModel):
    name: str = Field(default="", max_length=255, description="Relative (subdomain) or fully-qualified name; blank = apex")
    type: RecordType
    ttl: int | None = Field(default=300, ge=0, le=2147483647)
    values: list[str] = Field(default_factory=list, max_length=400)
    alias: bool = False
    alias_target: AliasTarget | None = None
    routing_policy: RoutingPolicy = "simple"
    set_identifier: str | None = Field(default=None, max_length=128)
    weight: int | None = Field(default=None, ge=0, le=255)
    region: str | None = None
    failover: Literal["PRIMARY", "SECONDARY"] | None = None
    geolocation: str | None = None
    health_check_id: str | None = None
    protected: bool = False


class RecordsCreate(BaseModel):
    records: list[RecordIn] = Field(min_length=1, max_length=100)


class RecordProtection(BaseModel):
    ids: list[str] = Field(min_length=1)
    protected: bool


class RecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    zone_id: str
    name: str
    type: str
    ttl: int | None
    values: list[str]
    alias: bool
    alias_target: AliasTarget | None
    routing_policy: str
    set_identifier: str | None
    weight: int | None
    region: str | None
    failover: str | None
    geolocation: str | None
    health_check_id: str | None
    protected: bool
    is_default: bool
    created_at: UtcDatetime
    updated_at: UtcDatetime


# ---------- zone file ----------
class ZoneFileRequest(BaseModel):
    zone_file: str = Field(max_length=2_000_000)


class ZoneFilePreview(BaseModel):
    records: list[RecordIn]
    skipped: list[str]
    errors: list[str]


class ImportResult(BaseModel):
    created: int
    skipped: list[str]


# ---------- misc ----------
class ChangeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    change_id: str
    action: str
    record_name: str
    record_type: str
    details: dict
    performed_by: str
    created_at: UtcDatetime


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    source: str
    title: str
    resource: str
    status: str
    read: bool
    created_at: UtcDatetime


class DashboardSummary(BaseModel):
    hosted_zones: int
    public_zones: int
    private_zones: int
    records: int
