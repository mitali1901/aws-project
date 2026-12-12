export type HostedZoneType = "Public" | "Private";

export type DNSRecordType =
  | "A"
  | "AAAA"
  | "CNAME"
  | "TXT"
  | "MX"
  | "NS"
  | "PTR"
  | "SRV"
  | "CAA";

export const ALL_RECORD_TYPES: DNSRecordType[] = [
  "A",
  "AAAA",
  "CNAME",
  "TXT",
  "MX",
  "NS",
  "PTR",
  "SRV",
  "CAA",
];

export type RoutingPolicy =
  | "Simple"
  | "Weighted"
  | "Latency"
  | "Failover"
  | "Geolocation"
  | "Multivalue answer";

export const ALL_ROUTING_POLICIES: RoutingPolicy[] = [
  "Simple",
  "Weighted",
  "Latency",
  "Failover",
  "Geolocation",
  "Multivalue answer",
];

export const AWS_REGIONS = [
  "us-east-1",
  "us-east-2",
  "us-west-1",
  "us-west-2",
  "eu-west-1",
  "eu-central-1",
  "ap-south-1",
  "ap-southeast-1",
  "ap-northeast-1",
];

export interface User {
  id: number;
  username: string;
  email: string;
  full_name: string;
  account_id: string;
  iam_role: string;
  created_at: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: User;
}

export interface HostedZone {
  id: string;
  domain_name: string;
  description: string;
  zone_type: HostedZoneType;
  vpc_id?: string | null;
  vpc_region?: string | null;
  caller_reference: string;
  created_by: string;
  record_count: number;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface StructuredValueMap {
  // A
  ipv4?: string;
  // AAAA
  ipv6?: string;
  // CNAME & PTR
  target_domain?: string;
  // TXT
  text_value?: string;
  // MX
  priority?: number;
  mail_server?: string;
  // NS
  name_server?: string;
  // SRV
  service?: string;
  protocol?: string;
  weight?: number;
  port?: number;
  target?: string;
  // CAA
  flags?: number;
  tag?: "issue" | "issuewild" | "iodef";
  value?: string;
}

export interface DNSRecord {
  id: number;
  hosted_zone_id: string;
  record_name: string;
  record_type: DNSRecordType;
  structured_value: StructuredValueMap;
  display_value: string;
  ttl: number;
  routing_policy: RoutingPolicy;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface DNSRecordCreatePayload {
  record_name: string;
  record_type: DNSRecordType;
  structured_value: StructuredValueMap;
  ttl: number;
  routing_policy: RoutingPolicy;
}

export interface BindImportResponse {
  imported_count: number;
  skipped_lines: string[];
  records: DNSRecord[];
}

export interface TestRecordResponse {
  query_name: string;
  record_type: DNSRecordType;
  response_code: string;
  protocol: string;
  matched_records: DNSRecord[];
}
