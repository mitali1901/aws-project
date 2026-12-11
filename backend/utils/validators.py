import ipaddress
import re
from typing import Any, Dict

SUPPORTED_RECORD_TYPES = ("A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA")
SUPPORTED_ZONE_TYPES = ("Public", "Private")
SUPPORTED_ROUTING_POLICIES = (
    "Simple",
    "Weighted",
    "Latency",
    "Failover",
    "Geolocation",
    "Multivalue answer",
)
SUPPORTED_CAA_TAGS = ("issue", "issuewild", "iodef")

DOMAIN_REGEX = re.compile(
    r"^(?:\*\.)?(?:[a-zA-Z0-9_](?:[a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?\.)+[a-zA-Z]{2,63}\.?$"
)
HOST_LABEL_REGEX = re.compile(
    r"^(?:\*\.)?(?:[a-zA-Z0-9_](?:[a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?)(?:\.[a-zA-Z0-9_](?:[a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?)*\.?$"
)
VPC_ID_REGEX = re.compile(r"^vpc-[a-f0-9]{8,17}$")


def normalize_domain(domain: str) -> str:
    """Normalize a domain name by stripping whitespace, trailing dots, and lowercasing."""
    cleaned = domain.strip().lower().rstrip(".")
    if not cleaned or len(cleaned) > 253 or not DOMAIN_REGEX.match(cleaned):
        raise ValueError(
            "Invalid domain name. Enter a valid domain such as 'example.com' or 'sub.example.com'."
        )
    if cleaned.startswith("*."):
        raise ValueError("Hosted zone domain name cannot be a wildcard domain.")
    return cleaned


def normalize_hostname(host: str, field_name: str = "Hostname") -> str:
    """Validate and normalize a DNS target hostname."""
    cleaned = host.strip().lower().rstrip(".")
    if not cleaned or len(cleaned) > 253:
        raise ValueError(f"{field_name} must be a valid domain or hostname.")
    # Disallow pure IP addresses where a hostname is required
    try:
        ipaddress.ip_address(cleaned)
        raise ValueError(f"{field_name} must be a domain/hostname, not an IP address.")
    except ValueError as exc:
        if "not an IP address" in str(exc):
            raise
    if not DOMAIN_REGEX.match(cleaned) and not HOST_LABEL_REGEX.match(cleaned):
        raise ValueError(f"{field_name} '{host}' is not a valid hostname.")
    return cleaned


def normalize_record_name(raw_name: str, zone_domain: str) -> str:
    """Normalize a DNS record name relative to its hosted zone domain."""
    cleaned = (raw_name or "").strip().lower().rstrip(".")
    zone = zone_domain.strip().lower().rstrip(".")
    if cleaned in ("", "@"):
        return zone
    if cleaned == zone or cleaned.endswith(f".{zone}"):
        candidate = cleaned
    else:
        candidate = f"{cleaned}.{zone}"

    if len(candidate) > 253 or not HOST_LABEL_REGEX.match(candidate):
        raise ValueError(
            f"Invalid record name '{raw_name}'. Use alphanumeric labels, hyphens, underscores, or '*' wildcard."
        )
    return candidate


def _require_int(value: Any, field: str, min_val: int, max_val: int) -> int:
    if value is None or isinstance(value, bool):
        raise ValueError(f"{field} is required and must be an integer between {min_val} and {max_val}.")
    try:
        num = int(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field} must be an integer between {min_val} and {max_val}.")
    if num < min_val or num > max_val:
        raise ValueError(f"{field} must be between {min_val} and {max_val}.")
    return num


def validate_record_payload(record_type: str, data: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and normalize type-specific DNS record fields into a structured dict."""
    rtype = record_type.strip().upper()
    if rtype not in SUPPORTED_RECORD_TYPES:
        raise ValueError(f"Unsupported record type '{record_type}'. Must be one of {SUPPORTED_RECORD_TYPES}.")

    if not isinstance(data, dict):
        raise ValueError("structured_value must be a JSON object.")

    if rtype == "A":
        raw_ip = str(data.get("ipv4", "")).strip()
        try:
            ip = ipaddress.IPv4Address(raw_ip)
        except ValueError:
            raise ValueError("IPv4 Address must be a valid IPv4 address (e.g., 192.0.2.44).")
        return {"ipv4": str(ip)}

    if rtype == "AAAA":
        raw_ip = str(data.get("ipv6", "")).strip()
        try:
            ip = ipaddress.IPv6Address(raw_ip)
        except ValueError:
            raise ValueError("IPv6 Address must be a valid IPv6 address (e.g., 2001:db8::1).")
        return {"ipv6": ip.compressed}

    if rtype == "CNAME":
        target = normalize_hostname(str(data.get("target_domain", "")), "Target domain")
        return {"target_domain": target}

    if rtype == "TXT":
        text_val = str(data.get("text_value", "")).strip()
        if not text_val:
            raise ValueError("Text value cannot be empty.")
        if len(text_val) > 4096:
            raise ValueError("Text value cannot exceed 4096 characters.")
        return {"text_value": text_val}

    if rtype == "MX":
        priority = _require_int(data.get("priority"), "Priority", 0, 65535)
        mail_server = normalize_hostname(str(data.get("mail_server", "")), "Mail server")
        return {"priority": priority, "mail_server": mail_server}

    if rtype == "NS":
        ns = normalize_hostname(str(data.get("name_server", "")), "Name server")
        return {"name_server": ns}

    if rtype == "PTR":
        target = normalize_hostname(str(data.get("target_domain", "")), "Target domain")
        return {"target_domain": target}

    if rtype == "SRV":
        service = str(data.get("service", "")).strip().lower()
        protocol = str(data.get("protocol", "")).strip().lower()
        if not service:
            raise ValueError("Service is required (e.g., _sip).")
        if not service.startswith("_"):
            service = f"_{service}"
        if not re.match(r"^_[a-z0-9-]+$", service):
            raise ValueError("Service must start with '_' and contain only letters, numbers, or hyphens (e.g., _sip).")

        if not protocol:
            raise ValueError("Protocol is required (e.g., _tcp or _udp).")
        if not protocol.startswith("_"):
            protocol = f"_{protocol}"
        if protocol not in ("_tcp", "_udp", "_tls", "_sctp") and not re.match(r"^_[a-z0-9-]+$", protocol):
            raise ValueError("Protocol must be valid (e.g., _tcp, _udp, _tls).")

        priority = _require_int(data.get("priority"), "Priority", 0, 65535)
        weight = _require_int(data.get("weight"), "Weight", 0, 65535)
        port = _require_int(data.get("port"), "Port", 1, 65535)
        target = normalize_hostname(str(data.get("target", "")), "Target")
        return {
            "service": service,
            "protocol": protocol,
            "priority": priority,
            "weight": weight,
            "port": port,
            "target": target,
        }

    if rtype == "CAA":
        flags = _require_int(data.get("flags", 0), "Flags", 0, 255)
        tag = str(data.get("tag", "")).strip().lower()
        if tag not in SUPPORTED_CAA_TAGS:
            raise ValueError(f"CAA tag must be one of: {', '.join(SUPPORTED_CAA_TAGS)}.")
        value = str(data.get("value", "")).strip()
        if not value:
            raise ValueError("CAA value is required (e.g., letsencrypt.org).")
        if len(value) > 512:
            raise ValueError("CAA value cannot exceed 512 characters.")
        return {"flags": flags, "tag": tag, "value": value}

    raise ValueError(f"Unsupported record type '{record_type}'.")


def format_record_display(record_type: str, data: Dict[str, Any]) -> str:
    """Format structured DNS record JSON into a human-readable AWS Route53 display string."""
    rtype = record_type.upper()
    if rtype == "A":
        return str(data.get("ipv4", ""))
    if rtype == "AAAA":
        return str(data.get("ipv6", ""))
    if rtype == "CNAME":
        return str(data.get("target_domain", ""))
    if rtype == "TXT":
        val = str(data.get("text_value", ""))
        return f'"{val}"' if not (val.startswith('"') and val.endswith('"')) else val
    if rtype == "MX":
        return f"{data.get('priority', 10)} {data.get('mail_server', '')}"
    if rtype == "NS":
        return str(data.get("name_server", ""))
    if rtype == "PTR":
        return str(data.get("target_domain", ""))
    if rtype == "SRV":
        return (
            f"{data.get('priority', 0)} {data.get('weight', 0)} "
            f"{data.get('port', 0)} {data.get('target', '')}"
        )
    if rtype == "CAA":
        return f"{data.get('flags', 0)} {data.get('tag', 'issue')} \"{data.get('value', '')}\""
    return str(data)
