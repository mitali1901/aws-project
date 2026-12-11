from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator
from utils.validators import (
    SUPPORTED_RECORD_TYPES,
    SUPPORTED_ROUTING_POLICIES,
    SUPPORTED_ZONE_TYPES,
    VPC_ID_REGEX,
    normalize_domain,
)


# -------------------- Auth Schemas --------------------
class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=128)
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    full_name: str
    account_id: str
    iam_role: str
    created_at: datetime

    model_config = {"from_attributes": True}


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    user: UserResponse


class LogoutResponse(BaseModel):
    message: str


# -------------------- Hosted Zone Schemas --------------------
class HostedZoneBase(BaseModel):
    domain_name: str = Field(..., min_length=3, max_length=253)
    description: Optional[str] = Field(default="", max_length=500)
    zone_type: Literal["Public", "Private"] = "Public"
    vpc_id: Optional[str] = Field(default=None, max_length=64)
    vpc_region: Optional[str] = Field(default=None, max_length=32)

    @field_validator("domain_name")
    @classmethod
    def validate_domain(cls, value: str) -> str:
        return normalize_domain(value)

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: Optional[str]) -> str:
        return (value or "").strip()

    @field_validator("vpc_id")
    @classmethod
    def validate_vpc_id(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None
        cleaned = value.strip().lower()
        if not VPC_ID_REGEX.match(cleaned):
            raise ValueError("VPC ID must match AWS format (e.g., vpc-0a1b2c3d4e5f67890).")
        return cleaned

    @field_validator("vpc_region")
    @classmethod
    def clean_vpc_region(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None
        return value.strip()


class HostedZoneCreate(HostedZoneBase):
    pass


class HostedZoneUpdate(BaseModel):
    domain_name: Optional[str] = Field(default=None, min_length=3, max_length=253)
    description: Optional[str] = Field(default=None, max_length=500)
    zone_type: Optional[Literal["Public", "Private"]] = None
    vpc_id: Optional[str] = Field(default=None, max_length=64)
    vpc_region: Optional[str] = Field(default=None, max_length=32)

    @field_validator("domain_name")
    @classmethod
    def validate_domain(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return normalize_domain(value)

    @field_validator("vpc_id")
    @classmethod
    def validate_vpc_id(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None
        cleaned = value.strip().lower()
        if not VPC_ID_REGEX.match(cleaned):
            raise ValueError("VPC ID must match AWS format (e.g., vpc-0a1b2c3d4e5f67890).")
        return cleaned

    @field_validator("vpc_region")
    @classmethod
    def clean_vpc_region(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None
        return value.strip()


class HostedZoneResponse(BaseModel):
    id: str
    domain_name: str
    description: str
    zone_type: str
    vpc_id: Optional[str] = None
    vpc_region: Optional[str] = None
    caller_reference: str
    created_by: str = "admin"
    record_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaginatedHostedZonesResponse(BaseModel):
    items: List[HostedZoneResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class BulkDeleteHostedZonesRequest(BaseModel):
    zone_ids: List[str] = Field(..., min_length=1)


# -------------------- DNS Record Schemas --------------------
class DNSRecordCreate(BaseModel):
    record_name: str = Field(default="", max_length=253)
    record_type: Literal["A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA"]
    structured_value: Dict[str, Any]
    ttl: int = Field(default=300, ge=0, le=2147483647)
    routing_policy: Literal[
        "Simple",
        "Weighted",
        "Latency",
        "Failover",
        "Geolocation",
        "Multivalue answer",
    ] = "Simple"


class DNSRecordUpdate(BaseModel):
    record_name: Optional[str] = Field(default=None, max_length=253)
    record_type: Optional[
        Literal["A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA"]
    ] = None
    structured_value: Optional[Dict[str, Any]] = None
    ttl: Optional[int] = Field(default=None, ge=0, le=2147483647)
    routing_policy: Optional[
        Literal[
            "Simple",
            "Weighted",
            "Latency",
            "Failover",
            "Geolocation",
            "Multivalue answer",
        ]
    ] = None


class DNSRecordResponse(BaseModel):
    id: int
    hosted_zone_id: str
    record_name: str
    record_type: str
    structured_value: Dict[str, Any]
    display_value: str
    ttl: int
    routing_policy: str
    is_default: bool = False
    created_at: datetime
    updated_at: datetime


class PaginatedDNSRecordsResponse(BaseModel):
    items: List[DNSRecordResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class BulkDeleteRecordsRequest(BaseModel):
    record_ids: List[int] = Field(..., min_length=1)


class BindImportRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=200000)


class BindImportResponse(BaseModel):
    imported_count: int
    skipped_lines: List[str]
    records: List[DNSRecordResponse]


class TestRecordRequest(BaseModel):
    record_name: str = Field(default="", max_length=253)
    record_type: Literal["A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA"] = "A"


class TestRecordResponse(BaseModel):
    query_name: str
    record_type: str
    response_code: str
    protocol: str
    matched_records: List[DNSRecordResponse]
