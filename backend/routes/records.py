from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import (
    BindImportRequest,
    BindImportResponse,
    BulkDeleteRecordsRequest,
    DNSRecordCreate,
    DNSRecordResponse,
    DNSRecordUpdate,
    PaginatedDNSRecordsResponse,
    TestRecordRequest,
    TestRecordResponse,
)
from services.auth_service import get_current_user
from services.record_service import (
    bulk_delete_records,
    create_record,
    delete_record,
    get_record_detail,
    import_bind_records,
    list_records,
    test_dns_record,
    update_record,
)

router = APIRouter(tags=["DNS Records"])


@router.get(
    "/api/hosted-zones/{zone_id}/records",
    response_model=PaginatedDNSRecordsResponse,
)
def get_zone_records(
    zone_id: str,
    search: Optional[str] = Query(default=None),
    record_type: Optional[str] = Query(default=None),
    routing_policy: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_records(
        db=db,
        zone_id=zone_id,
        search=search,
        record_type=record_type,
        routing_policy=routing_policy,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/api/hosted-zones/{zone_id}/records",
    response_model=DNSRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_zone_record(
    zone_id: str,
    payload: DNSRecordCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_record(db, zone_id, payload)


@router.post(
    "/api/hosted-zones/{zone_id}/records/bulk-delete",
)
def bulk_remove_zone_records(
    zone_id: str,
    payload: BulkDeleteRecordsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return bulk_delete_records(db, zone_id, payload.record_ids)


@router.post(
    "/api/hosted-zones/{zone_id}/import-bind",
    response_model=BindImportResponse,
)
def import_zone_bind(
    zone_id: str,
    payload: BindImportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return import_bind_records(db, zone_id, payload.content)


@router.post(
    "/api/hosted-zones/{zone_id}/test-record",
    response_model=TestRecordResponse,
)
def test_zone_record(
    zone_id: str,
    payload: TestRecordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return test_dns_record(db, zone_id, payload.record_name, payload.record_type)


@router.get("/api/records/{record_id}", response_model=DNSRecordResponse)
def get_record(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_record_detail(db, record_id)


@router.put("/api/records/{record_id}", response_model=DNSRecordResponse)
def edit_record(
    record_id: int,
    payload: DNSRecordUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_record(db, record_id, payload)


@router.delete("/api/records/{record_id}")
def remove_record(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return delete_record(db, record_id)
