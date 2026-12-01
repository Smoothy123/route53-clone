"""Demo data so the console isn't empty on first run (and after free-tier hosts wipe the disk)."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models, schemas
from .security import hash_password
from .services import records as svc

DEMO_ACCOUNT_ID = "123456789012"
DEMO_ALIAS = "demo"
DEMO_USER = "admin"
DEMO_PASSWORD = "route53demo"

R = schemas.RecordIn

ZONES: list[tuple[schemas.HostedZoneCreate, list[schemas.RecordIn]]] = [
    (
        schemas.HostedZoneCreate(name="example.com", description="Primary marketing site", tags=[schemas.Tag(key="env", value="production")]),
        [
            R(name="", type="A", ttl=300, values=["192.0.2.10", "192.0.2.11"]),
            R(name="", type="AAAA", ttl=300, values=["2001:db8::10"]),
            R(name="", type="MX", ttl=3600, values=["10 inbound-smtp.us-east-1.amazonaws.com"]),
            R(name="", type="TXT", ttl=300, values=['"v=spf1 include:amazonses.com ~all"', '"google-site-verification=6Tz0Kq3bLX"']),
            R(name="", type="CAA", ttl=3600, values=['0 issue "amazon.com"', '0 issuewild "amazon.com"']),
            R(name="www", type="CNAME", ttl=300, values=["d111111abcdef8.cloudfront.net"]),
            R(name="api", type="A", alias=True, ttl=None, alias_target=schemas.AliasTarget(
                dns_name="dualstack.api-alb-1234567890.us-east-1.elb.amazonaws.com", hosted_zone_id="Z35SXDOTRQ7X7K",
                evaluate_target_health=True, target_type="Application and Classic Load Balancer")),
            R(name="app", type="A", ttl=60, values=["198.51.100.20"], routing_policy="weighted", set_identifier="blue", weight=80),
            R(name="app", type="A", ttl=60, values=["198.51.100.21"], routing_policy="weighted", set_identifier="green", weight=20),
            R(name="mail", type="A", ttl=300, values=["192.0.2.25"]),
            R(name="_dmarc", type="TXT", ttl=300, values=['"v=DMARC1; p=none;"']),
            R(name="_sip._tcp", type="SRV", ttl=300, values=["10 60 5060 sip.example.com"]),
            R(name="_a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6", type="CNAME", ttl=300, values=["_f1a976548f60e1121c407665c.xlfgrmvvlj.acm-validations.aws"]),
        ],
    ),
    (
        schemas.HostedZoneCreate(name="acme-staging.io", description="", tags=[]),
        [
            R(name="*", type="CNAME", ttl=300, values=["d10d9dvrzik0d.cloudfront.net"]),
            R(name="status", type="A", ttl=60, values=["203.0.113.40"], routing_policy="failover", set_identifier="primary", failover="PRIMARY"),
            R(name="status", type="A", ttl=60, values=["203.0.113.41"], routing_policy="failover", set_identifier="secondary", failover="SECONDARY"),
            R(name="eu", type="A", ttl=120, values=["203.0.113.50"], routing_policy="latency", set_identifier="eu-west-1", region="eu-west-1"),
            R(name="eu", type="A", ttl=120, values=["203.0.113.51"], routing_policy="latency", set_identifier="eu-central-1", region="eu-central-1"),
        ],
    ),
    (
        schemas.HostedZoneCreate(name="corp.internal", description="Internal service discovery", type="private",
                                 vpc_region="us-east-1", vpc_id="vpc-0a1b2c3d4e5f6a7b8"),
        [
            R(name="db", type="CNAME", ttl=60, values=["prod-db.cluster-c9akciq32.us-east-1.rds.amazonaws.com"]),
            R(name="cache", type="A", ttl=60, values=["10.0.12.34"]),
            R(name="ldap", type="A", ttl=300, values=["10.0.1.10", "10.0.1.11"]),
        ],
    ),
    (
        schemas.HostedZoneCreate(name="2.0.192.in-addr.arpa", description="Reverse DNS for 192.0.2.0/24"),
        [
            R(name="10", type="PTR", ttl=3600, values=["example.com"]),
            R(name="25", type="PTR", ttl=3600, values=["mail.example.com"]),
        ],
    ),
]

NOTIFICATIONS = [
    ("[Action Required] AWS Lambda end of support for Node.js 22", "lambda", 9 / 24),
    ("Amazon OpenSearch Service Software Update Available for domain(s)", "opensearch", 5),
    ("System Maintenance for Amazon MSK Connect Connectors", "msk", 5.2),
    ("Route 53 Resolver query logging configuration change", "route53resolver", 11),
    ("A new Amazon ElastiCache service update is available", "elasticache", 24),
]


def seed(db: Session) -> None:
    if db.scalar(select(models.Account).limit(1)) is not None:
        return
    account = models.Account(id=DEMO_ACCOUNT_ID, alias=DEMO_ALIAS, name="Demo Account")
    db.add(account)
    db.add(models.User(account_id=account.id, username=DEMO_USER, password_hash=hash_password(DEMO_PASSWORD),
                       role="Admin", email="admin@example.com"))
    db.flush()
    for zone_in, recs in ZONES:
        zone = svc.create_zone(db, account.id, zone_in, "seed")
        db.flush()
        svc.create_records(db, zone, recs, "seed")
    now = datetime.now(timezone.utc)
    for title, resource, days_ago in NOTIFICATIONS:
        db.add(models.Notification(account_id=account.id, title=f"{title} [AWS Account: {DEMO_ACCOUNT_ID}]",
                                   resource=resource, created_at=now - timedelta(days=days_ago)))
    db.commit()
