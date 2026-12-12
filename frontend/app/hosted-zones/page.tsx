"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  RefreshCw,
  Search,
  Settings,
} from "lucide-react";
import { AwsConsoleShell } from "@/components/layout/AwsConsoleShell";
import { AwsButton } from "@/components/ui/AwsButton";
import { InfoBadge } from "@/components/ui/InfoBadge";
import { ConfirmDeleteModal } from "@/components/modals/ConfirmDeleteModal";
import { EditHostedZoneModal } from "@/components/hosted-zones/EditHostedZoneModal";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { extractApiError, hostedZonesApi } from "@/services/api";
import { HostedZone } from "@/types/route53";
import { downloadBlob } from "@/utils/formatters";

export default function HostedZonesPage() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { addToast } = useToast();
  const router = useRouter();

  const [zones, setZones] = useState<HostedZone[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [compactRows, setCompactRows] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [zoneTypeFilter, setZoneTypeFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copiedZoneId, setCopiedZoneId] = useState<string | null>(null);

  // Modals & popovers
  const [editingZone, setEditingZone] = useState<HostedZone | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<HostedZone[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const exportRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (exportRef.current && !exportRef.current.contains(target)) {
        setExportOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(target)) {
        setSettingsOpen(false);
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

  const fetchZones = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await hostedZonesApi.list({
        search: debouncedSearch || undefined,
        zone_type: zoneTypeFilter === "all" ? undefined : zoneTypeFilter,
        page,
        page_size: pageSize,
        sort_by: "created_at",
        sort_order: "desc",
      });
      setZones(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
      setSelectedIds((prev) =>
        prev.filter((id) => res.items.some((z) => z.id === id))
      );
    } catch (err) {
      const msg = extractApiError(err, "Failed to load hosted zones.");
      setErrorMsg(msg);
      addToast({
        variant: "error",
        title: "Error loading hosted zones",
        description: msg,
      });
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, debouncedSearch, zoneTypeFilter, page, pageSize, addToast]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      fetchZones();
    }
  }, [authLoading, isAuthenticated, fetchZones]);

  const toggleSelectAll = () => {
    if (selectedIds.length === zones.length && zones.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(zones.map((z) => z.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedZones = zones.filter((z) => selectedIds.includes(z.id));

  const handleConfirmDelete = async () => {
    if (deleteTargets.length === 0) return;
    setDeleting(true);
    try {
      if (deleteTargets.length === 1) {
        await hostedZonesApi.remove(deleteTargets[0].id);
        addToast({
          variant: "success",
          title: "Hosted zone deleted",
          description: `Deleted ${deleteTargets[0].domain_name} and all associated DNS records.`,
        });
      } else {
        await hostedZonesApi.bulkRemove(deleteTargets.map((z) => z.id));
        addToast({
          variant: "success",
          title: "Hosted zones deleted",
          description: `Deleted ${deleteTargets.length} hosted zones.`,
        });
      }
      setDeleteTargets([]);
      setSelectedIds([]);
      await fetchZones();
    } catch (err) {
      addToast({
        variant: "error",
        title: "Failed to delete hosted zone(s)",
        description: extractApiError(err),
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleExportSelected = async (format: "json" | "bind") => {
    setExportOpen(false);
    if (selectedZones.length !== 1) return;
    try {
      const { blob, filename } = await hostedZonesApi.exportZone(
        selectedZones[0].id,
        format
      );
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

  const handleCopyId = (id: string) => {
    navigator.clipboard?.writeText(id);
    setCopiedZoneId(id);
    setTimeout(() => setCopiedZoneId(null), 1500);
  };

  const rowPad = compactRows ? "py-2" : "py-3";

  return (
    <AwsConsoleShell
      breadcrumbs={[
        { label: "Route 53", href: "/hosted-zones" },
        { label: "Hosted zones" },
      ]}
    >
      <div className="mt-2 space-y-3">
        {/* Main AWS Panel */}
        <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsCard">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeded] dark:border-[#354150] px-5 py-3.5">
            <div className="flex items-baseline gap-2">
              <h1 className="text-[19px] font-bold text-[#16191f] dark:text-white">
                Hosted zones{" "}
                <span className="font-normal text-[#545b64] dark:text-[#8d99a8]">
                  ({total})
                </span>
              </h1>
              <InfoBadge
                title="Hosted zones"
                description="A hosted zone is a container for records, and records contain information about how you want to route traffic for a specific domain, such as example.com, and its subdomains."
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <AwsButton
                variant="secondary"
                size="sm"
                onClick={fetchZones}
                title="Refresh hosted zones"
                aria-label="Refresh hosted zones"
                icon={<RefreshCw className="h-3.5 w-3.5" />}
              />

              <AwsButton
                variant="secondary"
                size="sm"
                disabled={selectedZones.length !== 1}
                onClick={() => {
                  if (selectedZones.length === 1) {
                    router.push(`/hosted-zones/${selectedZones[0].id}`);
                  }
                }}
              >
                View details
              </AwsButton>

              <AwsButton
                variant="secondary"
                size="sm"
                disabled={selectedZones.length !== 1}
                onClick={() => {
                  if (selectedZones.length === 1) {
                    setEditingZone(selectedZones[0]);
                  }
                }}
              >
                Edit
              </AwsButton>

              <div ref={exportRef} className="relative">
                <AwsButton
                  variant="secondary"
                  size="sm"
                  disabled={selectedZones.length !== 1}
                  onClick={() => setExportOpen((v) => !v)}
                  icon={<Download className="h-3.5 w-3.5" />}
                >
                  Export
                </AwsButton>
                {exportOpen && selectedZones.length === 1 && (
                  <div className="absolute right-0 top-8 z-30 w-44 rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] py-1 shadow-awsDropdown text-xs">
                    <button
                      type="button"
                      onClick={() => handleExportSelected("json")}
                      className="block w-full px-3 py-1.5 text-left hover:bg-[#f2f3f3] dark:hover:bg-[#233245]"
                    >
                      Export as JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportSelected("bind")}
                      className="block w-full px-3 py-1.5 text-left hover:bg-[#f2f3f3] dark:hover:bg-[#233245]"
                    >
                      Export as BIND zone
                    </button>
                  </div>
                )}
              </div>

              <AwsButton
                variant="secondary"
                size="sm"
                disabled={selectedZones.length === 0}
                onClick={() => setDeleteTargets(selectedZones)}
              >
                Delete{selectedZones.length > 1 ? ` (${selectedZones.length})` : ""}
              </AwsButton>

              <AwsButton
                variant="primary"
                size="sm"
                onClick={() => router.push("/hosted-zones/create")}
              >
                Create hosted zone
              </AwsButton>
            </div>
          </div>

          {/* Search, Type Filter, Pagination & Table Settings Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeded] dark:border-[#354150] px-5 py-2.5">
            <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[240px]">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#545b64]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Find hosted zones by domain name"
                  aria-label="Search hosted zones"
                  className="h-7 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] pl-8 pr-3 text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                />
              </div>

              <select
                value={zoneTypeFilter}
                onChange={(e) => {
                  setZoneTypeFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by hosted zone type"
                className="h-7 rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-2 text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
              >
                <option value="all">Type: All</option>
                <option value="Public">Type: Public</option>
                <option value="Private">Type: Private</option>
              </select>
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
              <span className="text-[#545b64] dark:text-[#8d99a8]">/ {totalPages}</span>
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

              {/* Table Settings Gear */}
              <div ref={settingsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  aria-label="Table preferences"
                  title="Preferences"
                  className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245] dark:text-gray-300"
                >
                  <Settings className="h-4 w-4" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 top-7 z-30 w-56 rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] p-3 shadow-awsDropdown text-xs space-y-3">
                    <p className="font-bold text-[#16191f] dark:text-white">
                      Table preferences
                    </p>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#545b64] dark:text-[#b6c0cd]">
                        Page size
                      </label>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-2 py-1 text-xs"
                      >
                        <option value={10}>10 hosted zones</option>
                        <option value={25}>25 hosted zones</option>
                        <option value={50}>50 hosted zones</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={compactRows}
                        onChange={(e) => setCompactRows(e.target.checked)}
                        className="accent-[#0073bb]"
                      />
                      <span>Compact row density</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Error State */}
          {errorMsg && (
            <div className="m-4 rounded-[2px] border border-[#d13212] bg-[#fdf3f3] dark:bg-[#2a1215] p-3 text-xs text-[#842029] dark:text-[#fca5a5] flex items-center justify-between">
              <span>{errorMsg}</span>
              <AwsButton variant="secondary" size="sm" onClick={fetchZones}>
                Retry
              </AwsButton>
            </div>
          )}

          {/* Hosted Zones Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d5dbdb] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] text-[#545b64] dark:text-[#b6c0cd]">
                  <th className="w-10 px-4 py-2 border-r border-[#eaeded] dark:border-[#2b3644]">
                    <input
                      type="checkbox"
                      checked={zones.length > 0 && selectedIds.length === zones.length}
                      onChange={toggleSelectAll}
                      aria-label="Select all hosted zones"
                      className="h-3.5 w-3.5 accent-[#0073bb]"
                    />
                  </th>
                  <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                    Domain name
                  </th>
                  <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                    Type
                  </th>
                  <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                    Created by
                  </th>
                  <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                    Record count
                  </th>
                  <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                    Description
                  </th>
                  <th className="px-3 py-2 font-bold border-r border-[#eaeded] dark:border-[#2b3644]">
                    Hosted zone ID
                  </th>
                  <th className="px-4 py-2 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaeded] dark:divide-[#2b3644]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center">
                      <div className="inline-flex items-center gap-2 text-xs text-[#545b64]">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#ec7211] border-t-transparent" />
                        <span>Loading hosted zones...</span>
                      </div>
                    </td>
                  </tr>
                ) : zones.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center">
                      <div className="mx-auto max-w-md space-y-2">
                        <p className="text-sm font-bold text-[#16191f] dark:text-white">
                          No hosted zones
                        </p>
                        <p className="text-xs text-[#545b64] dark:text-[#8d99a8]">
                          {debouncedSearch || zoneTypeFilter !== "all"
                            ? "No hosted zones matched your search or type filter."
                            : "No hosted zones have been created yet."}
                        </p>
                        <div className="pt-1 flex justify-center gap-2">
                          {(debouncedSearch || zoneTypeFilter !== "all") && (
                            <AwsButton
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setSearchInput("");
                                setZoneTypeFilter("all");
                              }}
                            >
                              Clear filters
                            </AwsButton>
                          )}
                          <AwsButton
                            variant="primary"
                            size="sm"
                            onClick={() => router.push("/hosted-zones/create")}
                          >
                            Create hosted zone
                          </AwsButton>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  zones.map((zone) => {
                    const isSelected = selectedIds.includes(zone.id);
                    return (
                      <tr
                        key={zone.id}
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
                            onChange={() => toggleSelectOne(zone.id)}
                            aria-label={`Select ${zone.domain_name}`}
                            className="h-3.5 w-3.5 accent-[#0073bb]"
                          />
                        </td>
                        <td className={`px-3 ${rowPad} font-semibold`}>
                          <Link
                            href={`/hosted-zones/${zone.id}`}
                            className="text-[#0073bb] dark:text-[#539fe5] hover:underline"
                          >
                            {zone.domain_name}
                          </Link>
                        </td>
                        <td className={`px-3 ${rowPad} text-[#16191f] dark:text-[#e5e7eb]`}>
                          {zone.zone_type}
                        </td>
                        <td className={`px-3 ${rowPad} text-[#545b64] dark:text-[#b6c0cd]`}>
                          {zone.created_by || "admin"}
                        </td>
                        <td className={`px-3 ${rowPad} font-mono text-[#16191f] dark:text-white`}>
                          {zone.record_count}
                        </td>
                        <td className={`px-3 ${rowPad} max-w-[260px] truncate text-[#545b64] dark:text-[#b6c0cd]`}>
                          {zone.description || "-"}
                        </td>
                        <td className={`px-3 ${rowPad} font-mono text-[11px] text-[#545b64] dark:text-[#b6c0cd]`}>
                          <div className="inline-flex items-center gap-1.5">
                            <span>{zone.id}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyId(zone.id)}
                              title="Copy Hosted Zone ID"
                              className="rounded-[2px] p-0.5 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245]"
                            >
                              {copiedZoneId === zone.id ? (
                                <Check className="h-3 w-3 text-[#1d8102]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className={`px-4 ${rowPad} text-right whitespace-nowrap`}>
                          <div className="inline-flex items-center gap-2.5">
                            <Link
                              href={`/hosted-zones/${zone.id}`}
                              className="font-semibold text-[#0073bb] dark:text-[#539fe5] hover:underline"
                            >
                              View details
                            </Link>
                            <button
                              type="button"
                              onClick={() => setEditingZone(zone)}
                              className="font-semibold text-[#0073bb] dark:text-[#539fe5] hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargets([zone])}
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
      </div>

      {/* Edit Hosted Zone Modal */}
      <EditHostedZoneModal
        open={Boolean(editingZone)}
        zone={editingZone}
        onClose={() => setEditingZone(null)}
        onSuccess={() => fetchZones()}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        open={deleteTargets.length > 0}
        title={
          deleteTargets.length > 1
            ? `Delete ${deleteTargets.length} hosted zones`
            : "Delete hosted zone"
        }
        description="Are you sure you want to delete the following hosted zone(s)? This action cannot be undone."
        itemNames={deleteTargets.map((z) => `${z.domain_name} (${z.id})`)}
        warningText="Deleting a hosted zone permanently removes all associated DNS records stored in SQLite."
        requireConfirmWord="delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargets([])}
      />
    </AwsConsoleShell>
  );
}
