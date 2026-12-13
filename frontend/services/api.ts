import axios, { AxiosError } from "axios";
import {
  BindImportResponse,
  DNSRecord,
  DNSRecordCreatePayload,
  HostedZone,
  LoginResponse,
  PaginatedResponse,
  TestRecordResponse,
  User,
} from "@/types/route53";

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "");
export const API_BASE_URL = rawApiUrl
  ? /^https?:\/\//i.test(rawApiUrl)
    ? rawApiUrl
    : `https://${rawApiUrl}`
  : "http://localhost:8000";

const TOKEN_KEY = "route53_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(error: unknown, fallback = "An unexpected error occurred."): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string | Array<{ msg?: string }> }>;
    const detail = axiosErr.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((d) => d.msg || "Validation error").join("; ");
    }
    if (axiosErr.message) {
      return axiosErr.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export const authApi = {
  async login(username: string, password: string): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>("/api/auth/login", {
      username,
      password,
    });
    return data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post("/api/auth/logout");
    } finally {
      clearStoredToken();
    }
  },

  async me(): Promise<User> {
    const { data } = await apiClient.get<User>("/api/auth/me");
    return data;
  },
};

export interface HostedZonePayload {
  domain_name: string;
  description?: string;
  zone_type: "Public" | "Private";
  vpc_id?: string | null;
  vpc_region?: string | null;
}

export const hostedZonesApi = {
  async list(params: {
    search?: string;
    zone_type?: string;
    page?: number;
    page_size?: number;
    sort_by?: string;
    sort_order?: string;
  }): Promise<PaginatedResponse<HostedZone>> {
    const { data } = await apiClient.get<PaginatedResponse<HostedZone>>(
      "/api/hosted-zones",
      { params }
    );
    return data;
  },

  async get(id: string): Promise<HostedZone> {
    const { data } = await apiClient.get<HostedZone>(`/api/hosted-zones/${id}`);
    return data;
  },

  async create(payload: HostedZonePayload): Promise<HostedZone> {
    const { data } = await apiClient.post<HostedZone>("/api/hosted-zones", payload);
    return data;
  },

  async update(id: string, payload: Partial<HostedZonePayload>): Promise<HostedZone> {
    const { data } = await apiClient.put<HostedZone>(
      `/api/hosted-zones/${id}`,
      payload
    );
    return data;
  },

  async remove(id: string): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(
      `/api/hosted-zones/${id}`
    );
    return data;
  },

  async bulkRemove(zoneIds: string[]): Promise<{ deleted_count: number }> {
    const { data } = await apiClient.post<{ deleted_count: number }>(
      "/api/hosted-zones/bulk-delete",
      { zone_ids: zoneIds }
    );
    return data;
  },

  async exportZone(id: string, format: "json" | "bind"): Promise<{ blob: Blob; filename: string }> {
    const response = await apiClient.get(`/api/hosted-zones/${id}/export`, {
      params: { format },
      responseType: "blob",
    });
    const disposition = response.headers["content-disposition"] as string | undefined;
    const match = disposition?.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `${id}.${format === "bind" ? "zone" : "json"}`;
    return { blob: response.data as Blob, filename };
  },
};

export const recordsApi = {
  async list(
    zoneId: string,
    params: {
      search?: string;
      record_type?: string;
      routing_policy?: string;
      page?: number;
      page_size?: number;
    }
  ): Promise<PaginatedResponse<DNSRecord>> {
    const { data } = await apiClient.get<PaginatedResponse<DNSRecord>>(
      `/api/hosted-zones/${zoneId}/records`,
      { params }
    );
    return data;
  },

  async get(id: number): Promise<DNSRecord> {
    const { data } = await apiClient.get<DNSRecord>(`/api/records/${id}`);
    return data;
  },

  async create(zoneId: string, payload: DNSRecordCreatePayload): Promise<DNSRecord> {
    const { data } = await apiClient.post<DNSRecord>(
      `/api/hosted-zones/${zoneId}/records`,
      payload
    );
    return data;
  },

  async update(
    id: number,
    payload: Partial<DNSRecordCreatePayload>
  ): Promise<DNSRecord> {
    const { data } = await apiClient.put<DNSRecord>(`/api/records/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.delete<{ message: string }>(`/api/records/${id}`);
    return data;
  },

  async bulkRemove(zoneId: string, recordIds: number[]): Promise<{ deleted_count: number }> {
    const { data } = await apiClient.post<{ deleted_count: number }>(
      `/api/hosted-zones/${zoneId}/records/bulk-delete`,
      { record_ids: recordIds }
    );
    return data;
  },

  async importBind(zoneId: string, content: string): Promise<BindImportResponse> {
    const { data } = await apiClient.post<BindImportResponse>(
      `/api/hosted-zones/${zoneId}/import-bind`,
      { content }
    );
    return data;
  },

  async testRecord(
    zoneId: string,
    recordName: string,
    recordType: string
  ): Promise<TestRecordResponse> {
    const { data } = await apiClient.post<TestRecordResponse>(
      `/api/hosted-zones/${zoneId}/test-record`,
      { record_name: recordName, record_type: recordType }
    );
    return data;
  },
};
