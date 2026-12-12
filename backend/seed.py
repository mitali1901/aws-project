import os
from sqlalchemy.orm import Session

from models import User
from schemas import DNSRecordCreate, HostedZoneCreate
from services.auth_service import hash_password
from services.hosted_zone_service import create_hosted_zone
from services.record_service import create_record


def seed_initial_data(db: Session) -> None:
    """Seed initial demo admin user and sample Route53 hosted zones on first run."""
    if db.query(User).count() > 0:
        return

    demo_username = os.getenv("DEMO_ADMIN_USERNAME", "admin").strip().lower()
    demo_email = os.getenv("DEMO_ADMIN_EMAIL", "admin@route53.local").strip().lower()
    demo_password = os.getenv("DEMO_ADMIN_PASSWORD", "Route53@Demo2026")

    admin_user = User(
        username=demo_username,
        email=demo_email,
        full_name="AWS Route53 Admin",
        account_id="482910384712",
        iam_role="Route53Administrator",
        password_hash=hash_password(demo_password),
    )
    db.add(admin_user)
    db.commit()
    db.refresh(admin_user)

    # Seed realistic initial hosted zones & all 9 DNS record types
    zone_prod = create_hosted_zone(
        db,
        HostedZoneCreate(
            domain_name="acme-cloud.io",
            description="Production public hosted zone for Acme Cloud services",
            zone_type="Public",
        ),
        create_default_ns=True,
    )

    sample_prod_records = [
        DNSRecordCreate(
            record_name="",
            record_type="A",
            structured_value={"ipv4": "52.94.236.248"},
            ttl=300,
            routing_policy="Simple",
        ),
        DNSRecordCreate(
            record_name="",
            record_type="AAAA",
            structured_value={"ipv6": "2600:1f18:2001:4000::1"},
            ttl=300,
            routing_policy="Simple",
        ),
        DNSRecordCreate(
            record_name="www",
            record_type="CNAME",
            structured_value={"target_domain": "d111111abcdef8.cloudfront.net"},
            ttl=300,
            routing_policy="Simple",
        ),
        DNSRecordCreate(
            record_name="api",
            record_type="A",
            structured_value={"ipv4": "54.239.28.85"},
            ttl=60,
            routing_policy="Latency",
        ),
        DNSRecordCreate(
            record_name="",
            record_type="MX",
            structured_value={"priority": 10, "mail_server": "inbound-smtp.us-east-1.amazonaws.com"},
            ttl=3600,
            routing_policy="Simple",
        ),
        DNSRecordCreate(
            record_name="",
            record_type="TXT",
            structured_value={"text_value": "v=spf1 include:amazonses.com ~all"},
            ttl=300,
            routing_policy="Simple",
        ),
        DNSRecordCreate(
            record_name="_sip._tcp",
            record_type="SRV",
            structured_value={
                "service": "_sip",
                "protocol": "_tcp",
                "priority": 10,
                "weight": 60,
                "port": 5060,
                "target": "sip.acme-cloud.io",
            },
            ttl=300,
            routing_policy="Weighted",
        ),
        DNSRecordCreate(
            record_name="",
            record_type="CAA",
            structured_value={"flags": 0, "tag": "issue", "value": "amazon.com"},
            ttl=3600,
            routing_policy="Simple",
        ),
        DNSRecordCreate(
            record_name="248.236.94.52",
            record_type="PTR",
            structured_value={"target_domain": "edge.acme-cloud.io"},
            ttl=300,
            routing_policy="Simple",
        ),
    ]
    for rec in sample_prod_records:
        create_record(db, zone_prod.id, rec)

    zone_private = create_hosted_zone(
        db,
        HostedZoneCreate(
            domain_name="internal.acme.corp",
            description="Private VPC DNS namespace for internal microservices",
            zone_type="Private",
            vpc_id="vpc-0a1b2c3d4e5f67890",
            vpc_region="us-east-1",
        ),
        create_default_ns=True,
    )
    for rec in [
        DNSRecordCreate(
            record_name="auth",
            record_type="A",
            structured_value={"ipv4": "10.0.14.22"},
            ttl=60,
            routing_policy="Failover",
        ),
        DNSRecordCreate(
            record_name="postgres-primary",
            record_type="CNAME",
            structured_value={"target_domain": "db-cluster.us-east-1.rds.amazonaws.com"},
            ttl=60,
            routing_policy="Simple",
        ),
    ]:
        create_record(db, zone_private.id, rec)

    zone_edge = create_hosted_zone(
        db,
        HostedZoneCreate(
            domain_name="edge-cdn.dev",
            description="Staging CDN and developer sandbox zone",
            zone_type="Public",
        ),
        create_default_ns=True,
    )
    create_record(
        db,
        zone_edge.id,
        DNSRecordCreate(
            record_name="assets",
            record_type="CNAME",
            structured_value={"target_domain": "assets-origin.s3.amazonaws.com"},
            ttl=300,
            routing_policy="Geolocation",
        ),
    )
