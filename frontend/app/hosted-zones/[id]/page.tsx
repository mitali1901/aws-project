"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  RefreshCw,
  Search,
  Settings,
  X,
} from "lucide-react";
import { AwsConsoleShell } from "@/components/layout/AwsConsoleShell";
import { AwsButton } from "@/components/ui/AwsButton";
import { InfoBadge } from "@/components/ui/InfoBadge";
import { ConfirmDeleteModal } from "@/components/modals/ConfirmDeleteModal";
import { EditHostedZoneModal } from "@/components/hosted-zones/EditHostedZoneModal";
import { DynamicRecordFormModal } from "@/components/records/DynamicRecordFormModal";
import { BindImportModal } from "@/components/modals/BindImportModal";
import { TestRecordModal } from "@/components/modals/TestRecordModal";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { extractApiError, hostedZonesApi, recordsApi } from "@/services/api";
import {
  ALL_RECORD_TYPES,
  ALL_ROUTING_POLICIES,
  DNSRecord,
  HostedZone,
} from "@/types/route53";
import { downloadBlob, formatAwsDate } from "@/utils/formatters";

export default function HostedZoneDetailPage() {
  const params = useParams<{ id: string }>();
  const zoneId = params?.id || "";
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { addToast } = useToast();

  const [zone, setZone] = useState<HostedZone | null>(null);
  const [zoneLoading, setZoneLoading] = useState(true);
  const [zoneError, setZoneError] = useState<string | null>(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<"records" | "dnssec" | "tags">("records");

  // Records state
  const [records, setRecords] = useState<DNSRecord[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [compactRows, setCompactRows] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [routingFilter, setRoutingFilter] = useState("all");
  const [recordsLoading, setRecordsLoading] = useState(true);

  const [selectedRecordIds, setSelectedRecordIds] = useState<number[]>([]);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [copiedId, setCopiedId] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Modals
  const [editZoneOpen, setEditZoneOpen] = useState(false);
  const [deleteZoneOpen, setDeleteZoneOpen] = useState(false);
  const [deletingZone, setDeletingZone] = useState(false);
  const [testRecordOpen, setTestRecordOpen] = useState(false);

  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DNSRecord | null>(null);
  const [deleteRecordTargets, setDeleteRecordTargets] = useState<DNSRecord[]>([]);
  const [deletingRecords, setDeletingRecords] = useState(false);
  const [bindImportOpen, setBindImportOpen] = useState(false);

  const settingsRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (settingsRef.current && !settingsRef.current.contains(target)) {
        setSettingsOpen(false);
      }
      if (exportRef.current && !exportRef.current.contains(target)) {
        setExportOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchZone = useCallback(async () => {
    if (!isAuthenticated || !zoneId) return;
    setZoneLoading(true);
    setZoneError(null);
    try {
      const data = await hostedZonesApi.get(zoneId);
      setZone(data);
    } catch (err) {
      setZoneError(extractApiError(err, "Hosted zone not found."));
    } finally {
      setZoneLoading(false);
    }
  }, [isAuthenticated, zoneId]);

  const fetchRecords = useCallback(async () => {
    if (!isAuthenticated || !zoneId) return;
    setRecordsLoading(true);
    try {
      const res = await recordsApi.list(zoneId, {
        search: debouncedSearch || undefined,
        record_type: typeFilter === "ALL" ? undefined : typeFilter,
        routing_policy: routingFilter === "all" ? undefined : routingFilter,
        page,
        page_size: pageSize,
      });
      setRecords(res.items);
      setTotalRecords(res.total);
      setTotalPages(res.total_pages);
      setSelectedRecordIds((prev) =>
        prev.filter((id) => res.items.some((r) => r.id === id))
      );
    } catch (err) {
      addToast({
        variant: "error",
        title: "Error loading DNS records",
        description: extractApiError(err),
      });
    } finally {
      setRecordsLoading(false);
    }
  }, [
    isAuthenticated,
    zoneId,
    debouncedSearch,
    typeFilter,
    routingFilter,
    page,
    pageSize,
    addToast,
  ]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      fetchZone();
      fetchRecords();
    }
  }, [authLoading, isAuthenticated, fetchZone, fetchRecords]);

  const refreshAll = async () => {
    await Promise.all([fetchZone(), fetchRecords()]);
  };

  const toggleSelectAll = () => {
    if (selectedRecordIds.length === records.length && records.length > 0) {
      setSelectedRecordIds([]);
    } else {
      setSelectedRecordIds(records.map((r) => r.id));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedRecordIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setInspectorOpen(true);
  };

  const selectedRecords = records.filter((r) => selectedRecordIds.includes(r.id));

  const handleConfirmDeleteRecords = async () => {
    if (deleteRecordTargets.length === 0) return;
    setDeletingRecords(true);
    try {
      if (deleteRecordTargets.length === 1) {
        await recordsApi.remove(deleteRecordTargets[0].id);
        addToast({
          variant: "success",
          title: "DNS record deleted",
          description: `Deleted ${deleteRecordTargets[0].record_type} record for ${deleteRecordTargets[0].record_name}.`,
        });
      } else {
        await recordsApi.bulkRemove(
          zoneId,
          deleteRecordTargets.map((r) => r.id)
        );
        addToast({
          variant: "success",
          title: "DNS records deleted",
          description: `Deleted ${deleteRecordTargets.length} records.`,
        });
      }
      setDeleteRecordTargets([]);
      setSelectedRecordIds([]);
      await refreshAll();
    } catch (err) {
      addToast({
        variant: "error",
        title: "Failed to delete record(s)",
        description: extractApiError(err),
      });
    } finally {
      setDeletingRecords(false);
    }
  };

  const handleConfirmDeleteZone = async () => {
    if (!zone) return;
    setDeletingZone(true);
    try {
      await hostedZonesApi.remove(zone.id);
      addToast({
        variant: "success",
        title: "Hosted zone deleted",
        description: `Hosted zone "${zone.domain_name}" and its DNS records were removed.`,
      });
      router.push("/hosted-zones");
    } catch (err) {
      addToast({
        variant: "error",
        title: "Failed to delete hosted zone",
        description: extractApiError(err),
      });
    } finally {
      setDeletingZone(false);
    }
  };

  const handleExport = async (format: "json" | "bind") => {
    if (!zone) return;
    setExportOpen(false);
    try {
      const { blob, filename } = await hostedZonesApi.exportZone(zone.id, format);
      downloadBlob(blob, filename);
      addToast({
        variant: "success",
        title: `Exported ${format.toUpperCase()}`,
        description: `Downloaded ${filename}`,
      });
    } catch (err) {
      addToast({
        variant: "error",
        title: "Export failed",
        description: extractApiError(err),
      });
    }
  };

  const copyZoneId = () => {
    if (!zone) return;
    navigator.clipboard?.writeText(zone.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  if (zoneLoading && !zone) {
    return (
      <AwsConsoleShell
        breadcrumbs={[
          { label: "Route 53", href: "/hosted-zones" },
          { label: "Hosted zones", href: "/hosted-zones" },
          { label: zoneId },
        ]}
      >
        <div className="mt-10 flex items-center justify-center text-xs text-[#545b64]">
          <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-[#ec7211] border-t-transparent" />
          Loading hosted zone details...
        </div>
      </AwsConsoleShell>
    );
  }

  if (zoneError || !zone) {
    return (
      <AwsConsoleShell
        breadcrumbs={[
          { label: "Route 53", href: "/hosted-zones" },
          { label: "Hosted zones", href: "/hosted-zones" },
          { label: "Not found" },
        ]}
      >
        <div className="mt-4 rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] p-6 text-center shadow-awsCard">
          <p className="text-base font-bold text-[#16191f] dark:text-white">
            Hosted zone unavailable
          </p>
          <p className="mt-1 text-xs text-[#545b64] dark:text-[#8d99a8]">
            {zoneError || "The requested hosted zone could not be found."}
          </p>
          <div className="mt-4">
            <Link href="/hosted-zones">
              <AwsButton variant="primary" size="sm">
                Back to Hosted zones
              </AwsButton>
            </Link>
          </div>
        </div>
      </AwsConsoleShell>
    );
  }

  const rowPad = compactRows ? "py-2" : "py-3";

  return (
    <AwsConsoleShell
      breadcrumbs={[
        { label: "Route 53", href: "/hosted-zones" },
        { label: "Hosted zones", href: "/hosted-zones" },
        { label: zone.domain_name },
      ]}
    >
      <div className="mt-2 space-y-3">
        {/* Top Domain Heading + Badge + Action Bar (matches reference screenshot) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${
                zone.zone_type === "Public" ? "bg-[#0073bb]" : "bg-[#545b64]"
              }`}
            >
              {zone.zone_type}
            </span>
            <h1 className="text-[22px] font-bold text-[#16191f] dark:text-white leading-tight">
              {zone.domain_name}
            </h1>
            <InfoBadge
              title="Hosted zone"
              description="Manage authoritative DNS records and hosted zone settings."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AwsButton
              variant="secondary"
              size="sm"
              onClick={() => setDeleteZoneOpen(true)}
            >
              Delete zone
            </AwsButton>
            <AwsButton
              variant="secondary"
              size="sm"
              onClick={() => setTestRecordOpen(true)}
            >
              Test record
            </AwsButton>
            <AwsButton
              variant="secondary"
              size="sm"
              onClick={() => router.push("/coming-soon?section=query-logging")}
            >
              Configure query logging
            </AwsButton>
            <div ref={exportRef} className="relative">
              <AwsButton
                variant="secondary"
                size="sm"
                onClick={() => setExportOpen((v) => !v)}
                icon={<Download className="h-3.5 w-3.5" />}
              >
                Export
              </AwsButton>
              {exportOpen && (
                <div className="absolute left-0 top-8 z-30 w-44 rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] py-1 shadow-awsDropdown text-xs">
                  <button
                    type="button"
                    onClick={() => handleExport("json")}
                    className="block w-full px-3 py-1.5 text-left hover:bg-[#f2f3f3] dark:hover:bg-[#233245]"
                  >
                    Export as JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport("bind")}
                    className="block w-full px-3 py-1.5 text-left hover:bg-[#f2f3f3] dark:hover:bg-[#233245]"
                  >
                    Export as BIND zone
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Hosted Zone Details Bar (matches screenshot) */}
        <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsCard">
          <div className="flex items-center justify-between px-4 py-2.5">
            <button
              type="button"
              onClick={() => setDetailsExpanded((v) => !v)}
              className="flex items-center gap-1.5 text-sm font-bold text-[#16191f] dark:text-white"
            >
              {detailsExpanded ? (
                <ChevronDown className="h-4 w-4 text-[#545b64]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#545b64]" />
              )}
              <span>Hosted zone details</span>
            </button>

            <AwsButton
              variant="secondary"
              size="sm"
              onClick={() => setEditZoneOpen(true)}
            >
              Edit hosted zone
            </AwsButton>
          </div>

          {detailsExpanded && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#eaeded] dark:border-[#354150] px-4 py-3.5 text-xs">
              <div>
                <div className="text-[#545b64] dark:text-[#8d99a8]">Hosted zone name</div>
                <div className="mt-1 font-semibold text-[#16191f] dark:text-white">
                  {zone.domain_name}
                </div>
              </div>
              <div>
                <div className="text-[#545b64] dark:text-[#8d99a8]">Hosted zone ID</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-[#16191f] dark:text-white">
                  <span>{zone.id}</span>
                  <button
                    type="button"
                    onClick={copyZoneId}
                    className="rounded-[2px] p-0.5 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245]"
                    title="Copy ID"
                  >
                    {copiedId ? (
                      <Check className="h-3 w-3 text-[#1d8102]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <div className="text-[#545b64] dark:text-[#8d99a8]">Created by</div>
                <div className="mt-1 font-semibold text-[#16191f] dark:text-white">
                  {zone.created_by || "admin"}
                </div>
              </div>
              <div>
                <div className="text-[#545b64] dark:text-[#8d99a8]">Created date</div>
                <div className="mt-1 text-[#16191f] dark:text-white">
                  {formatAwsDate(zone.created_at)}
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <div className="text-[#545b64] dark:text-[#8d99a8]">Description</div>
                <div className="mt-1 text-[#16191f] dark:text-[#d1d5db]">
                  {zone.description || "-"}
                </div>
              </div>
              {zone.zone_type === "Private" && (
                <div>
                  <div className="text-[#545b64] dark:text-[#8d99a8]">Associated VPC</div>
                  <div className="mt-1 font-mono text-[#16191f] dark:text-white">
                    {zone.vpc_id
                      ? `${zone.vpc_id} (${zone.vpc_region || "us-east-1"})`
                      : "None specified"}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Route 53 Tabs (orange active underline matching screenshot) */}
        <div className="border-b border-[#d5dbdb] dark:border-[#354150] flex items-center gap-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("records")}
            className={`border-b-2 pb-2 transition-colors ${
              activeTab === "records"
                ? "border-[#ec7211] text-[#ec7211]"
                : "border-transparent text-[#545b64] hover:text-[#16191f] dark:hover:text-white"
            }`}
          >
            Records ({zone.record_count})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("dnssec")}
            className={`border-b-2 pb-2 transition-colors ${
              activeTab === "dnssec"
                ? "border-[#ec7211] text-[#ec7211]"
                : "border-transparent text-[#545b64] hover:text-[#16191f] dark:hover:text-white"
            }`}
          >
            DNSSEC signing
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tags")}
            className={`border-b-2 pb-2 transition-colors ${
              activeTab === "tags"
                ? "border-[#ec7211] text-[#ec7211]"
                : "border-transparent text-[#545b64] hover:text-[#16191f] dark:hover:text-white"
            }`}
          >
            Hosted zone tags (0)
          </button>
        </div>

        {activeTab === "dnssec" ? (
          <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] p-5 shadow-awsCard text-xs space-y-2">
            <h2 className="text-sm font-bold text-[#16191f] dark:text-white">
              DNSSEC signing status: Not enabled
            </h2>
            <p className="text-[#545b64] dark:text-[#b6c0cd]">
              DNSSEC signing is mocked in this Route 53 clone environment.
            </p>
          </div>
        ) : activeTab === "tags" ? (
          <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] p-5 shadow-awsCard text-xs space-y-3">
            <h2 className="text-sm font-bold text-[#16191f] dark:text-white">
              Hosted zone metadata &amp; tags
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="text-[#545b64] dark:text-[#8d99a8]">Caller reference</span>
                <p className="mt-0.5 font-mono text-[#16191f] dark:text-white">
                  {zone.caller_reference}
                </p>
              </div>
              <div>
                <span className="text-[#545b64] dark:text-[#8d99a8]">Last updated</span>
                <p className="mt-0.5 text-[#16191f] dark:text-white">
                  {formatAwsDate(zone.updated_at)}
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Split Panel: Records Table + Right Inspector Panel (matching screenshot) */
          <div className="flex flex-col xl:flex-row gap-3 items-stretch">
            {/* Left Main Records Panel */}
            <div className="flex-1 min-w-0 rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsCard">
              {/* Header & Action Buttons */}
              <div className="px-4 pt-3.5 pb-3 border-b border-[#eaeded] dark:border-[#354150] space-y-2.5">
                <div>
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-base font-bold text-[#16191f] dark:text-white">
                      Records{" "}
                      <span className="font-normal text-[#545b64] dark:text-[#8d99a8]">
                        ({totalRecords})
                      </span>
                    </h2>
                    <InfoBadge
                      title="Records"
                      description="Manage A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, and CAA records stored in SQLite for this hosted zone."
                    />
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                    Automatic mode is the current search behavior optimized for best
                    filter results.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AwsButton
                    variant="secondary"
                    size="sm"
                    onClick={refreshAll}
                    title="Refresh records"
                    aria-label="Refresh records"
                    icon={<RefreshCw className="h-3.5 w-3.5" />}
                  />
                  <AwsButton
                    variant="secondary"
                    size="sm"
                    disabled={selectedRecords.length === 0}
                    onClick={() => setDeleteRecordTargets(selectedRecords)}
                  >
                    Delete record{selectedRecords.length > 1 ? `s (${selectedRecords.length})` : ""}
                  </AwsButton>
                  <AwsButton
                    variant="secondary"
                    size="sm"
                    disabled={selectedRecords.length !== 1}
                    onClick={() => {
                      if (selectedRecords.length === 1) {
                        setEditingRecord(selectedRecords[0]);
                        setRecordModalOpen(true);
                      }
                    }}
                  >
                    Edit record
                  </AwsButton>
                  <AwsButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setBindImportOpen(true)}
                  >
                    Import zone file
                  </AwsButton>
                  <AwsButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setEditingRecord(null);
                      setRecordModalOpen(true);
                    }}
                  >
                    Create record
                  </AwsButton>

                  {!inspectorOpen && (
                    <button
                      type="button"
                      onClick={() => setInspectorOpen(true)}
                      className="ml-auto text-xs font-semibold text-[#0073bb] hover:underline hidden xl:inline"
                    >
                      Show details pane
                    </button>
                  )}
                </div>
              </div>

              {/* Search Bar + Pagination + Gear Row */}
              <div className="px-4 py-2.5 border-b border-[#eaeded] dark:border-[#354150] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[220px] max-w-lg">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#545b64]" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Filter records by property or value"
                      aria-label="Search DNS records"
                      className="h-7 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] pl-8 pr-3 text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#545b64] dark:text-[#b6c0cd]">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous page"
                      className="rounded-[2px] p-1 hover:bg-[#eaeded] dark:hover:bg-[#233245] disabled:opacity-40 disabled:pointer-events-none"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="px-1 font-bold text-[#16191f] dark:text-white">
                      {page}
                    </span>
                    <span className="text-[#545b64] dark:text-[#8d99a8]">
                      / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next page"
                      className="rounded-[2px] p-1 hover:bg-[#eaeded] dark:hover:bg-[#233245] disabled:opacity-40 disabled:pointer-events-none"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>

                    <div className="h-4 w-px bg-[#d5dbdb] dark:bg-[#354150] mx-1" />

                    <div ref={settingsRef} className="relative">
                      <button
                        type="button"
                        onClick={() => setSettingsOpen((v) => !v)}
                        aria-label="Records table preferences"
                        className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245] dark:text-gray-300"
                      >
                        <Settings className="h-4 w-4" />
                      </button>
                      {settingsOpen && (
                        <div className="absolute right-0 top-7 z-30 w-52 rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] p-3 shadow-awsDropdown text-xs space-y-3">
                          <p className="font-bold text-[#16191f] dark:text-white">
                            Preferences
                          </p>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#545b64] dark:text-[#b6c0cd]">
                              Records per page
                            </label>
                            <select
                              value={pageSize}
                              onChange={(e) => {
                                setPageSize(Number(e.target.value));
                                setPage(1);
                              }}
                              className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-2 py-1 text-xs"
                            >
                              <option value={10}>10 records</option>
                              <option value={25}>25 records</option>
                              <option value={50}>50 records</option>
                            </select>
                          </div>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={compactRows}
                              onChange={(e) => setCompactRows(e.target.checked)}
                              className="accent-[#0073bb]"
                            />
                            <span>Compact rows</span>
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Filter Pills Row: Type & Routing policy (matches screenshot) */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by record type"
                    className="h-7 rounded-[2px] border border-[#d5dbdb] dark:border-[#4b5868] bg-[#fafafa] dark:bg-[#0f1b2a] px-2.5 text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                  >
                    <option value="ALL">Type: All</option>
                    {ALL_RECORD_TYPES.map((rt) => (
                      <option key={rt} value={rt}>
                        Type: {rt}
                      </option>
                    ))}
                  </select>

                  <select
                    value={routingFilter}
                    onChange={(e) => {
                      setRoutingFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by routing policy"
                    className="h-7 rounded-[2px] border border-[#d5dbdb] dark:border-[#4b5868] bg-[#fafafa] dark:bg-[#0f1b2a] px-2.5 text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                  >
                    <option value="all">Routing policy: All</option>
                    {ALL_ROUTING_POLICIES.map((pol) => (
                      <option key={pol} value={pol}>
                        Routing policy: {pol}
                      </option>
                    ))}
                  </select>

                  {(searchInput || typeFilter !== "ALL" || routingFilter !== "all") && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setTypeFilter("ALL");
                        setRoutingFilter("all");
                        setPage(1);
                      }}
                      className="text-xs font-semibold text-[#0073bb] hover:underline"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>

              {/* Records Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#d5dbdb] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] text-[#545b64] dark:text-[#b6c0cd]">
                      <th className="w-10 px-4 py-2 border-r border-[#eaeded] dark:border-[#2b3644]">
                        <input
                          type="checkbox"
                          checked={
                            records.length > 0 &&
                            selectedRecordIds.length === records.length
                          }
                          onChange={toggleSelectAll}
                          aria-label="Select all records"
                          className="h-3.5 w-3.5 accent-[#0073bb]"
                        />
                      </th>
                      <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                        Record name
                      </th>
                      <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                        Type
                      </th>
                      <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                        Routing policy
                      </th>
                      <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                        Value/Route traffic to
                      </th>
                      <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                        TTL (seconds)
                      </th>
                      <th className="px-4 py-2 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaeded] dark:divide-[#2b3644]">
                    {recordsLoading ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center">
                          <div className="inline-flex items-center gap-2 text-xs text-[#545b64]">
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#ec7211] border-t-transparent" />
                            <span>Loading DNS records...</span>
                          </div>
                        </td>
                      </tr>
                    ) : records.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-10 text-center">
                          <div className="mx-auto max-w-md space-y-2">
                            <p className="text-sm font-bold text-[#16191f] dark:text-white">
                              No matching DNS records
                            </p>
                            <p className="text-xs text-[#545b64] dark:text-[#8d99a8]">
                              {debouncedSearch ||
                              typeFilter !== "ALL" ||
                              routingFilter !== "all"
                                ? "No records matched your search query or filters."
                                : "Create your first DNS record in this hosted zone."}
                            </p>
                            <div className="pt-1 flex justify-center gap-2">
                              <AwsButton
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setEditingRecord(null);
                                  setRecordModalOpen(true);
                                }}
                              >
                                Create record
                              </AwsButton>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      records.map((rec) => {
                        const isSelected = selectedRecordIds.includes(rec.id);
                        return (
                          <tr
                            key={rec.id}
                            className={`transition-colors ${
                              isSelected
                                ? "bg-[#f1faff] dark:bg-[#1f3144]"
                                : "hover:bg-[#fafafa] dark:hover:bg-[#202d3d]"
                            }`}
                          >
                            <td className={`px-4 ${rowPad}`}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelectOne(rec.id)}
                                aria-label={`Select ${rec.record_name}`}
                                className="h-3.5 w-3.5 accent-[#0073bb]"
                              />
                            </td>
                            <td className={`px-3 ${rowPad} font-semibold text-[#16191f] dark:text-white`}>
                              {rec.record_name}
                            </td>
                            <td className={`px-3 ${rowPad} font-mono text-[#16191f] dark:text-white`}>
                              {rec.record_type}
                            </td>
                            <td className={`px-3 ${rowPad} text-[#545b64] dark:text-[#b6c0cd]`}>
                              {rec.routing_policy}
                            </td>
                            <td className={`px-3 ${rowPad} font-mono text-[11px] text-[#16191f] dark:text-[#e5e7eb] max-w-xs break-all`}>
                              {rec.display_value}
                            </td>
                            <td className={`px-3 ${rowPad} font-mono text-[#545b64] dark:text-[#b6c0cd]`}>
                              {rec.ttl}
                            </td>
                            <td className={`px-4 ${rowPad} text-right whitespace-nowrap`}>
                              <div className="inline-flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingRecord(rec);
                                    setRecordModalOpen(true);
                                  }}
                                  className="font-semibold text-[#0073bb] dark:text-[#539fe5] hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteRecordTargets([rec])}
                                  className="font-semibold text-[#d13212] hover:underline"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Split Record Inspector Panel (matches screenshot's "0 records selected" pane) */}
            {inspectorOpen && (
              <aside className="hidden xl:flex w-[320px] shrink-0 flex-col rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsCard">
                <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] px-4 py-3">
                  <span className="text-sm font-bold text-[#16191f] dark:text-white">
                    {selectedRecords.length === 0
                      ? "0 records selected"
                      : selectedRecords.length === 1
                      ? "Record details"
                      : `${selectedRecords.length} records selected`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(false)}
                    aria-label="Close details pane"
                    className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 p-4 text-xs">
                  {selectedRecords.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-center text-[#545b64] dark:text-[#8d99a8] px-4">
                      Select a record in the table to inspect its properties, structured
                      JSON value, TTL, and routing policy.
                    </div>
                  ) : selectedRecords.length === 1 ? (
                    (() => {
                      const rec = selectedRecords[0];
                      return (
                        <div className="space-y-3.5">
                          <div>
                            <div className="text-[#545b64] dark:text-[#8d99a8]">
                              Record name
                            </div>
                            <div className="mt-0.5 font-bold text-[#16191f] dark:text-white break-all">
                              {rec.record_name}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <div className="text-[#545b64] dark:text-[#8d99a8]">
                                Record type
                              </div>
                              <div className="mt-0.5 font-mono font-bold">
                                {rec.record_type}
                              </div>
                            </div>
                            <div>
                              <div className="text-[#545b64] dark:text-[#8d99a8]">
                                TTL (seconds)
                              </div>
                              <div className="mt-0.5 font-mono">{rec.ttl}</div>
                            </div>
                          </div>
                          <div>
                            <div className="text-[#545b64] dark:text-[#8d99a8]">
                              Routing policy
                            </div>
                            <div className="mt-0.5">{rec.routing_policy}</div>
                          </div>
                          <div>
                            <div className="text-[#545b64] dark:text-[#8d99a8]">
                              Value / Route traffic to
                            </div>
                            <div className="mt-1 rounded-[2px] border border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#0f1b2a] p-2 font-mono text-[11px] break-all">
                              {rec.display_value}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#545b64] dark:text-[#8d99a8]">
                              Structured JSON payload
                            </div>
                            <pre className="mt-1 overflow-x-auto rounded-[2px] border border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#0f1b2a] p-2 font-mono text-[11px]">
                              {JSON.stringify(rec.structured_value, null, 2)}
                            </pre>
                          </div>
                          <div className="pt-2 flex items-center gap-2 border-t border-[#eaeded] dark:border-[#354150]">
                            <AwsButton
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setEditingRecord(rec);
                                setRecordModalOpen(true);
                              }}
                            >
                              Edit record
                            </AwsButton>
                            <AwsButton
                              variant="danger"
                              size="sm"
                              onClick={() => setDeleteRecordTargets([rec])}
                            >
                              Delete
                            </AwsButton>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-3">
                      <div className="max-h-64 overflow-y-auto divide-y divide-[#eaeded] dark:divide-[#354150] border border-[#eaeded] dark:border-[#354150] rounded-[2px]">
                        {selectedRecords.map((r) => (
                          <div key={r.id} className="px-2.5 py-2">
                            <div className="font-semibold text-[#16191f] dark:text-white">
                              {r.record_name}
                            </div>
                            <div className="font-mono text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                              {r.record_type} • {r.display_value}
                            </div>
                          </div>
                        ))}
                      </div>
                      <AwsButton
                        variant="danger"
                        size="sm"
                        className="w-full"
                        onClick={() => setDeleteRecordTargets(selectedRecords)}
                      >
                        Delete {selectedRecords.length} selected records
                      </AwsButton>
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Dynamic Record Drawer */}
      <DynamicRecordFormModal
        open={recordModalOpen}
        zoneId={zone.id}
        zoneDomain={zone.domain_name}
        editingRecord={editingRecord}
        onClose={() => {
          setRecordModalOpen(false);
          setEditingRecord(null);
        }}
        onSuccess={refreshAll}
      />

      {/* Test Record Modal */}
      <TestRecordModal
        open={testRecordOpen}
        zoneId={zone.id}
        zoneDomain={zone.domain_name}
        onClose={() => setTestRecordOpen(false)}
      />

      {/* Edit Hosted Zone Modal */}
      <EditHostedZoneModal
        open={editZoneOpen}
        zone={zone}
        onClose={() => setEditZoneOpen(false)}
        onSuccess={refreshAll}
      />

      {/* Import BIND Modal */}
      <BindImportModal
        open={bindImportOpen}
        zoneId={zone.id}
        zoneDomain={zone.domain_name}
        onClose={() => setBindImportOpen(false)}
        onSuccess={refreshAll}
      />

      {/* Delete Record(s) Confirmation Modal */}
      <ConfirmDeleteModal
        open={deleteRecordTargets.length > 0}
        title={
          deleteRecordTargets.length > 1
            ? `Delete ${deleteRecordTargets.length} DNS records`
            : "Delete DNS record"
        }
        description="Are you sure you want to delete the selected DNS record(s) from this hosted zone?"
        itemNames={deleteRecordTargets.map(
          (r) => `${r.record_name}  [${r.record_type}]  ->  ${r.display_value}`
        )}
        loading={deletingRecords}
        onConfirm={handleConfirmDeleteRecords}
        onCancel={() => setDeleteRecordTargets([])}
      />

      {/* Delete Hosted Zone Confirmation Modal */}
      <ConfirmDeleteModal
        open={deleteZoneOpen}
        title="Delete hosted zone"
        description="Are you sure you want to delete this hosted zone? All DNS records inside it will be permanently deleted."
        itemNames={[`${zone.domain_name} (${zone.id})`]}
        warningText="This action permanently deletes the hosted zone and all associated DNS records."
        requireConfirmWord="delete"
        loading={deletingZone}
        onConfirm={handleConfirmDeleteZone}
        onCancel={() => setDeleteZoneOpen(false)}
      />
    </AwsConsoleShell>
  );
}
