import json
import math
import secrets
import string
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from models import DNSRecord, HostedZone
from schemas import (
    HostedZoneCreate,
    HostedZoneResponse,
    HostedZoneUpdate,
    PaginatedHostedZonesResponse,
)
from utils.validators import format_record_display


def generate_hosted_zone_id() -> str:
    """Generate an AWS Route53-style Hosted Zone ID (e.g., Z0419283746102938475)."""
    alphabet = string.digits + string.ascii_uppercase
    suffix = "".join(secrets.choice(alphabet) for _ in range(18))
    return f"Z0{suffix}"


def _serialize_hosted_zone(zone: HostedZone, record_count: int) -> HostedZoneResponse:
    return HostedZoneResponse(
        id=zone.id,
        domain_name=zone.domain_name,
        description=zone.description or "",
        zone_type=zone.zone_type,
        vpc_id=zone.vpc_id,
        vpc_region=zone.vpc_region,
        caller_reference=zone.caller_reference,
        created_by=getattr(zone, "created_by", None) or "admin",
        record_count=record_count,
        created_at=zone.created_at,
        updated_at=zone.updated_at,
    )


def get_hosted_zone_or_404(db: Session, zone_id: str) -> HostedZone:
    zone = db.query(HostedZone).filter(HostedZone.id == zone_id).first()
    if not zone:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Hosted zone '{zone_id}' not found.",
        )
    return zone


def get_hosted_zone_detail(db: Session, zone_id: str) -> HostedZoneResponse:
    zone = get_hosted_zone_or_404(db, zone_id)
    count = (
        db.query(func.count(DNSRecord.id))
        .filter(DNSRecord.hosted_zone_id == zone.id)
        .scalar()
        or 0
    )
    return _serialize_hosted_zone(zone, count)


def list_hosted_zones(
    db: Session,
    search: Optional[str] = None,
    zone_type: Optional[str] = None,
    page: int = 1,
    page_size: int = 10,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> PaginatedHostedZonesResponse:
    query = db.query(HostedZone)

    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        query = query.filter(
            or_(
                func.lower(HostedZone.domain_name).like(term),
                func.lower(HostedZone.id).like(term),
                func.lower(func.coalesce(HostedZone.description, "")).like(term),
            )
        )

    if zone_type and zone_type.strip() and zone_type.strip().lower() != "all":
        normalized_type = zone_type.strip().capitalize()
        query = query.filter(HostedZone.zone_type == normalized_type)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if page_size > 0 else 1
    safe_page = min(max(1, page), total_pages)

    sort_column_map = {
        "domain_name": HostedZone.domain_name,
        "zone_type": HostedZone.zone_type,
        "created_at": HostedZone.created_at,
        "updated_at": HostedZone.updated_at,
        "id": HostedZone.id,
    }
    sort_col = sort_column_map.get(sort_by, HostedZone.created_at)
    order_clause = sort_col.asc() if sort_order.lower() == "asc" else sort_col.desc()

    zones = (
        query.order_by(order_clause)
        .offset((safe_page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    zone_ids = [z.id for z in zones]
    counts: Dict[str, int] = {}
    if zone_ids:
        rows = (
            db.query(DNSRecord.hosted_zone_id, func.count(DNSRecord.id))
            .filter(DNSRecord.hosted_zone_id.in_(zone_ids))
            .group_by(DNSRecord.hosted_zone_id)
            .all()
        )
        counts = {zid: cnt for zid, cnt in rows}

    items = [_serialize_hosted_zone(z, counts.get(z.id, 0)) for z in zones]
    return PaginatedHostedZonesResponse(
        items=items,
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


def create_hosted_zone(
    db: Session,
    payload: HostedZoneCreate,
    create_default_ns: bool = True,
    created_by: str = "admin",
) -> HostedZoneResponse:
    existing = (
        db.query(HostedZone)
        .filter(func.lower(HostedZone.domain_name) == payload.domain_name.lower())
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A hosted zone for domain '{payload.domain_name}' already exists.",
        )

    now = datetime.now(timezone.utc)
    zone_id = generate_hosted_zone_id()
    while db.query(HostedZone).filter(HostedZone.id == zone_id).first() is not None:
        zone_id = generate_hosted_zone_id()

    vpc_id = payload.vpc_id if payload.zone_type == "Private" else None
    vpc_region = (
        (payload.vpc_region or "us-east-1")
        if payload.zone_type == "Private" and (payload.vpc_id or payload.vpc_region)
        else None
    )

    zone = HostedZone(
        id=zone_id,
        domain_name=payload.domain_name,
        description=payload.description or "",
        zone_type=payload.zone_type,
        vpc_id=vpc_id,
        vpc_region=vpc_region,
        caller_reference=str(uuid.uuid4()),
        created_by=created_by,
        created_at=now,
        updated_at=now,
    )
    db.add(zone)
    db.flush()

    record_count = 0
    if create_default_ns:
        default_ns = DNSRecord(
            hosted_zone_id=zone.id,
            record_name=zone.domain_name,
            record_type="NS",
            record_value=json.dumps({"name_server": "ns-1024.awsdns-00.org"}),
            ttl=172800,
            routing_policy="Simple",
            is_default=True,
            created_at=now,
            updated_at=now,
        )
        db.add(default_ns)
        record_count = 1

    db.commit()
    db.refresh(zone)
    return _serialize_hosted_zone(zone, record_count)


def update_hosted_zone(
    db: Session, zone_id: str, payload: HostedZoneUpdate
) -> HostedZoneResponse:
    zone = get_hosted_zone_or_404(db, zone_id)

    if payload.domain_name is not None and payload.domain_name != zone.domain_name:
        conflict = (
            db.query(HostedZone)
            .filter(
                func.lower(HostedZone.domain_name) == payload.domain_name.lower(),
                HostedZone.id != zone_id,
            )
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another hosted zone already uses domain '{payload.domain_name}'.",
            )
        old_domain = zone.domain_name
        new_domain = payload.domain_name
        zone.domain_name = new_domain
        # Update records referencing the old root domain suffix
        records = (
            db.query(DNSRecord).filter(DNSRecord.hosted_zone_id == zone.id).all()
        )
        for rec in records:
            if rec.record_name == old_domain:
                rec.record_name = new_domain
            elif rec.record_name.endswith(f".{old_domain}"):
                prefix = rec.record_name[: -(len(old_domain) + 1)]
                rec.record_name = f"{prefix}.{new_domain}"

    if payload.description is not None:
        zone.description = payload.description.strip()

    if payload.zone_type is not None:
        zone.zone_type = payload.zone_type
        if payload.zone_type == "Public":
            zone.vpc_id = None
            zone.vpc_region = None

    if zone.zone_type == "Private":
        if "vpc_id" in payload.model_fields_set:
            zone.vpc_id = payload.vpc_id
        if "vpc_region" in payload.model_fields_set:
            zone.vpc_region = payload.vpc_region

    zone.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(zone)
    return get_hosted_zone_detail(db, zone.id)


def delete_hosted_zone(db: Session, zone_id: str) -> Dict[str, str]:
    zone = get_hosted_zone_or_404(db, zone_id)
    domain_name = zone.domain_name
    db.delete(zone)
    db.commit()
    return {"message": f"Hosted zone '{domain_name}' ({zone_id}) deleted successfully."}


def bulk_delete_hosted_zones(db: Session, zone_ids: List[str]) -> Dict[str, int]:
    zones = db.query(HostedZone).filter(HostedZone.id.in_(zone_ids)).all()
    if not zones:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No matching hosted zones found to delete.",
        )
    deleted_count = len(zones)
    for zone in zones:
        db.delete(zone)
    db.commit()
    return {"deleted_count": deleted_count}


def export_hosted_zone(
    db: Session, zone_id: str, export_format: str = "json"
) -> Tuple[str, str, str]:
    """Return (content, media_type, filename) for JSON or BIND zone export."""
    zone = get_hosted_zone_or_404(db, zone_id)
    records = (
        db.query(DNSRecord)
        .filter(DNSRecord.hosted_zone_id == zone.id)
        .order_by(DNSRecord.record_type.asc(), DNSRecord.record_name.asc())
        .all()
    )

    fmt = export_format.strip().lower()
    if fmt == "bind":
        lines = [
            f"; AWS Route53 Clone - BIND Zone File Export",
            f"; Hosted Zone ID: {zone.id}",
            f"; Zone Type: {zone.zone_type}",
            f"$ORIGIN {zone.domain_name}.",
            f"$TTL 300",
            "",
        ]
        for rec in records:
            try:
                data = json.loads(rec.record_value)
            except json.JSONDecodeError:
                data = {}
            fqdn = f"{rec.record_name}."
            display = format_record_display(rec.record_type, data)
            if rec.record_type in ("CNAME", "NS", "PTR"):
                val = display if display.endswith(".") else f"{display}."
            elif rec.record_type == "MX":
                val = display if display.endswith(".") else f"{display}."
            elif rec.record_type == "SRV":
                val = display if display.endswith(".") else f"{display}."
            else:
                val = display
            lines.append(f"{fqdn:<40} {rec.ttl:<8} IN {rec.record_type:<8} {val}")
        content = "\n".join(lines) + "\n"
        return content, "text/plain", f"{zone.domain_name}.zone"

    payload = {
        "hosted_zone": {
            "id": zone.id,
            "domain_name": zone.domain_name,
            "description": zone.description or "",
            "zone_type": zone.zone_type,
            "vpc_id": zone.vpc_id,
            "vpc_region": zone.vpc_region,
            "created_at": zone.created_at.isoformat(),
        },
        "records": [
            {
                "id": rec.id,
                "record_name": rec.record_name,
                "record_type": rec.record_type,
                "ttl": rec.ttl,
                "routing_policy": rec.routing_policy,
                "structured_value": json.loads(rec.record_value),
                "display_value": format_record_display(
                    rec.record_type, json.loads(rec.record_value)
                ),
            }
            for rec in records
        ],
    }
    return json.dumps(payload, indent=2), "application/json", f"{zone.domain_name}.json"
