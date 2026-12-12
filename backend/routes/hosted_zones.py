from typing import Optional

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import (
    BulkDeleteHostedZonesRequest,
    HostedZoneCreate,
    HostedZoneResponse,
    HostedZoneUpdate,
    PaginatedHostedZonesResponse,
)
from services.auth_service import get_current_user
from services.hosted_zone_service import (
    bulk_delete_hosted_zones,
    create_hosted_zone,
    delete_hosted_zone,
    export_hosted_zone,
    get_hosted_zone_detail,
    list_hosted_zones,
    update_hosted_zone,
)

router = APIRouter(prefix="/api/hosted-zones", tags=["Hosted Zones"])


@router.get("", response_model=PaginatedHostedZonesResponse)
def get_hosted_zones(
    search: Optional[str] = Query(default=None),
    zone_type: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    sort_by: str = Query(default="created_at"),
    sort_order: str = Query(default="desc"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_hosted_zones(
        db=db,
        search=search,
        zone_type=zone_type,
        page=page,
        page_size=page_size,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/{zone_id}", response_model=HostedZoneResponse)
def get_hosted_zone(
    zone_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_hosted_zone_detail(db, zone_id)


@router.post("", response_model=HostedZoneResponse, status_code=status.HTTP_201_CREATED)
def create_zone(
    payload: HostedZoneCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_hosted_zone(db, payload, created_by=current_user.username)


@router.put("/{zone_id}", response_model=HostedZoneResponse)
def update_zone(
    zone_id: str,
    payload: HostedZoneUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_hosted_zone(db, zone_id, payload)


@router.delete("/{zone_id}")
def remove_zone(
    zone_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return delete_hosted_zone(db, zone_id)


@router.post("/bulk-delete")
def bulk_remove_zones(
    payload: BulkDeleteHostedZonesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return bulk_delete_hosted_zones(db, payload.zone_ids)


@router.get("/{zone_id}/export")
def export_zone(
    zone_id: str,
    format: str = Query(default="json", pattern="^(json|bind)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content, media_type, filename = export_hosted_zone(db, zone_id, format)
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
