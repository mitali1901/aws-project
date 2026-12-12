import json
import math
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from models import DNSRecord, HostedZone
from schemas import (
    BindImportResponse,
    DNSRecordCreate,
    DNSRecordResponse,
    DNSRecordUpdate,
    PaginatedDNSRecordsResponse,
    TestRecordResponse,
)
from services.hosted_zone_service import get_hosted_zone_or_404
from utils.validators import (
    SUPPORTED_RECORD_TYPES,
    format_record_display,
    normalize_record_name,
    validate_record_payload,
)


def _serialize_record(record: DNSRecord) -> DNSRecordResponse:
    try:
        structured = json.loads(record.record_value)
    except json.JSONDecodeError:
        structured = {}

    return DNSRecordResponse(
        id=record.id,
        hosted_zone_id=record.hosted_zone_id,
        record_name=record.record_name,
        record_type=record.record_type,
        structured_value=structured,
        display_value=format_record_display(record.record_type, structured),
        ttl=record.ttl,
        routing_policy=record.routing_policy,
        is_default=bool(record.is_default),
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def get_record_or_404(db: Session, record_id: int) -> DNSRecord:
    record = db.query(DNSRecord).filter(DNSRecord.id == record_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"DNS record '{record_id}' not found.",
        )
    return record


def get_record_detail(db: Session, record_id: int) -> DNSRecordResponse:
    record = get_record_or_404(db, record_id)
    return _serialize_record(record)


def list_records(
    db: Session,
    zone_id: str,
    search: Optional[str] = None,
    record_type: Optional[str] = None,
    routing_policy: Optional[str] = None,
    page: int = 1,
    page_size: int = 25,
) -> PaginatedDNSRecordsResponse:
    get_hosted_zone_or_404(db, zone_id)
    query = db.query(DNSRecord).filter(DNSRecord.hosted_zone_id == zone_id)

    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        query = query.filter(
            or_(
                func.lower(DNSRecord.record_name).like(term),
                func.lower(DNSRecord.record_value).like(term),
                func.lower(DNSRecord.record_type).like(term),
            )
        )

    if record_type and record_type.strip() and record_type.strip().upper() != "ALL":
        rtype = record_type.strip().upper()
        if rtype not in SUPPORTED_RECORD_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported record type filter '{record_type}'.",
            )
        query = query.filter(DNSRecord.record_type == rtype)

    if routing_policy and routing_policy.strip() and routing_policy.strip().lower() != "all":
        query = query.filter(DNSRecord.routing_policy == routing_policy.strip())

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if page_size > 0 else 1
    safe_page = min(max(1, page), total_pages)

    records = (
        query.order_by(DNSRecord.record_name.asc(), DNSRecord.record_type.asc(), DNSRecord.id.asc())
        .offset((safe_page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return PaginatedDNSRecordsResponse(
        items=[_serialize_record(r) for r in records],
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
    )


def _resolve_record_name(
    raw_name: str,
    record_type: str,
    validated_data: Dict[str, Any],
    zone_domain: str,
) -> str:
    cleaned = (raw_name or "").strip().lower()
    if record_type == "SRV":
        service = validated_data["service"]
        protocol = validated_data["protocol"]
        prefix = f"{service}.{protocol}"
        if cleaned in ("", "@", zone_domain.lower()):
            return f"{prefix}.{zone_domain}"
        if not cleaned.startswith(prefix):
            cleaned = f"{prefix}.{cleaned}"
    return normalize_record_name(cleaned, zone_domain)


def create_record(
    db: Session, zone_id: str, payload: DNSRecordCreate
) -> DNSRecordResponse:
    zone = get_hosted_zone_or_404(db, zone_id)

    try:
        validated_data = validate_record_payload(
            payload.record_type, payload.structured_value
        )
        record_name = _resolve_record_name(
            payload.record_name,
            payload.record_type,
            validated_data,
            zone.domain_name,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    now = datetime.now(timezone.utc)
    record = DNSRecord(
        hosted_zone_id=zone.id,
        record_name=record_name,
        record_type=payload.record_type,
        record_value=json.dumps(validated_data),
        ttl=payload.ttl,
        routing_policy=payload.routing_policy,
        is_default=False,
        created_at=now,
        updated_at=now,
    )
    zone.updated_at = now
    db.add(record)
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


def update_record(
    db: Session, record_id: int, payload: DNSRecordUpdate
) -> DNSRecordResponse:
    record = get_record_or_404(db, record_id)
    zone = get_hosted_zone_or_404(db, record.hosted_zone_id)

    new_type = payload.record_type or record.record_type
    try:
        current_data = json.loads(record.record_value)
    except json.JSONDecodeError:
        current_data = {}

    raw_structured = (
        payload.structured_value
        if payload.structured_value is not None
        else current_data
    )

    try:
        validated_data = validate_record_payload(new_type, raw_structured)
        raw_name = (
            payload.record_name
            if payload.record_name is not None
            else record.record_name
        )
        record_name = _resolve_record_name(
            raw_name, new_type, validated_data, zone.domain_name
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    now = datetime.now(timezone.utc)
    record.record_type = new_type
    record.record_name = record_name
    record.record_value = json.dumps(validated_data)
    if payload.ttl is not None:
        record.ttl = payload.ttl
    if payload.routing_policy is not None:
        record.routing_policy = payload.routing_policy
    record.updated_at = now
    zone.updated_at = now

    db.commit()
    db.refresh(record)
    return _serialize_record(record)


def delete_record(db: Session, record_id: int) -> Dict[str, str]:
    record = get_record_or_404(db, record_id)
    zone = db.query(HostedZone).filter(HostedZone.id == record.hosted_zone_id).first()
    if zone:
        zone.updated_at = datetime.now(timezone.utc)
    db.delete(record)
    db.commit()
    return {"message": f"DNS record '{record.record_name}' ({record.record_type}) deleted successfully."}


def bulk_delete_records(
    db: Session, zone_id: str, record_ids: List[int]
) -> Dict[str, int]:
    zone = get_hosted_zone_or_404(db, zone_id)
    records = (
        db.query(DNSRecord)
        .filter(DNSRecord.hosted_zone_id == zone.id, DNSRecord.id.in_(record_ids))
        .all()
    )
    if not records:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No matching DNS records found in this hosted zone.",
        )
    deleted_count = len(records)
    for rec in records:
        db.delete(rec)
    zone.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"deleted_count": deleted_count}


def import_bind_records(
    db: Session, zone_id: str, content: str
) -> BindImportResponse:
    """Parse common BIND zone file entries and import valid DNS records into SQLite."""
    zone = get_hosted_zone_or_404(db, zone_id)
    default_ttl = 300
    origin = zone.domain_name
    created_records: List[DNSRecordResponse] = []
    skipped_lines: List[str] = []

    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line or line.startswith(";"):
            continue
        if line.upper().startswith("$TTL"):
            parts = line.split()
            if len(parts) >= 2 and parts[1].isdigit():
                default_ttl = int(parts[1])
            continue
        if line.upper().startswith("$ORIGIN"):
            parts = line.split()
            if len(parts) >= 2:
                origin = parts[1].strip().rstrip(".").lower()
            continue

        # Strip inline comments outside quotes
        cleaned_line = re.sub(r'\s+;[^"]*$', "", line).strip()
        tokens = cleaned_line.split()
        if len(tokens) < 3:
            skipped_lines.append(raw_line)
            continue

        name_tok = tokens[0]
        idx = 1
        ttl_val = default_ttl
        if idx < len(tokens) and tokens[idx].isdigit():
            ttl_val = int(tokens[idx])
            idx += 1
        if idx < len(tokens) and tokens[idx].upper() == "IN":
            idx += 1
        if idx < len(tokens) and tokens[idx].isdigit():
            ttl_val = int(tokens[idx])
            idx += 1

        if idx + 1 >= len(tokens):
            skipped_lines.append(raw_line)
            continue

        rtype = tokens[idx].upper()
        rdata = " ".join(tokens[idx + 1 :]).strip()

        if rtype not in SUPPORTED_RECORD_TYPES:
            skipped_lines.append(raw_line)
            continue

        try:
            structured: Dict[str, Any]
            if rtype == "A":
                structured = {"ipv4": rdata}
            elif rtype == "AAAA":
                structured = {"ipv6": rdata}
            elif rtype == "CNAME":
                structured = {"target_domain": rdata}
            elif rtype == "NS":
                structured = {"name_server": rdata}
            elif rtype == "PTR":
                structured = {"target_domain": rdata}
            elif rtype == "TXT":
                structured = {"text_value": rdata.strip('"')}
            elif rtype == "MX":
                mx_parts = rdata.split(None, 1)
                if len(mx_parts) != 2:
                    raise ValueError("Invalid MX format")
                structured = {"priority": int(mx_parts[0]), "mail_server": mx_parts[1]}
            elif rtype == "SRV":
                srv_parts = rdata.split()
                if len(srv_parts) != 4:
                    raise ValueError("Invalid SRV format")
                name_parts = name_tok.split(".")
                svc = name_parts[0] if len(name_parts) >= 2 and name_parts[0].startswith("_") else "_service"
                proto = name_parts[1] if len(name_parts) >= 2 and name_parts[1].startswith("_") else "_tcp"
                structured = {
                    "service": svc,
                    "protocol": proto,
                    "priority": int(srv_parts[0]),
                    "weight": int(srv_parts[1]),
                    "port": int(srv_parts[2]),
                    "target": srv_parts[3],
                }
            elif rtype == "CAA":
                caa_parts = rdata.split(None, 2)
                if len(caa_parts) != 3:
                    raise ValueError("Invalid CAA format")
                structured = {
                    "flags": int(caa_parts[0]),
                    "tag": caa_parts[1],
                    "value": caa_parts[2].strip('"'),
                }
            else:
                skipped_lines.append(raw_line)
                continue

            rec_name = origin if name_tok == "@" else name_tok
            created = create_record(
                db,
                zone.id,
                DNSRecordCreate(
                    record_name=rec_name,
                    record_type=rtype,  # type: ignore[arg-type]
                    structured_value=structured,
                    ttl=ttl_val,
                    routing_policy="Simple",
                ),
            )
            created_records.append(created)
        except Exception:
            skipped_lines.append(raw_line)

    return BindImportResponse(
        imported_count=len(created_records),
        skipped_lines=skipped_lines,
        records=created_records,
    )


def test_dns_record(
    db: Session, zone_id: str, raw_name: str, record_type: str
) -> TestRecordResponse:
    """Simulate a Route 53 authoritative DNS query against SQLite records in a hosted zone."""
    zone = get_hosted_zone_or_404(db, zone_id)
    try:
        query_name = normalize_record_name(raw_name, zone.domain_name)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        )

    matches = (
        db.query(DNSRecord)
        .filter(
            DNSRecord.hosted_zone_id == zone.id,
            DNSRecord.record_name == query_name,
            DNSRecord.record_type == record_type.upper(),
        )
        .all()
    )

    if matches:
        code = "NOERROR"
    else:
        any_for_name = (
            db.query(DNSRecord)
            .filter(
                DNSRecord.hosted_zone_id == zone.id,
                DNSRecord.record_name == query_name,
            )
            .first()
        )
        code = "NOERROR (NODATA)" if any_for_name else "NXDOMAIN"

    return TestRecordResponse(
        query_name=query_name,
        record_type=record_type.upper(),
        response_code=code,
        protocol="UDP / Authoritative Route 53 Simulation",
        matched_records=[_serialize_record(m) for m in matches],
    )
