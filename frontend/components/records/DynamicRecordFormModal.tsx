"use client";

import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import {
  ALL_RECORD_TYPES,
  ALL_ROUTING_POLICIES,
  DNSRecord,
  DNSRecordType,
} from "@/types/route53";
import {
  RecordFormValues,
  buildStructuredValue,
  recordFormSchema,
} from "@/utils/recordSchemas";
import { extractApiError, recordsApi } from "@/services/api";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useToast } from "@/hooks/useToast";
import { AwsButton } from "@/components/ui/AwsButton";

interface DynamicRecordFormModalProps {
  open: boolean;
  zoneId: string;
  zoneDomain: string;
  editingRecord: DNSRecord | null;
  onClose: () => void;
  onSuccess: () => void;
}

const TTL_PRESETS = [
  { label: "1m (60)", value: 60 },
  { label: "5m (300)", value: 300 },
  { label: "1h (3600)", value: 3600 },
  { label: "1d (86400)", value: 86400 },
];

const RECORD_TYPE_HELP: Record<DNSRecordType, string> = {
  A: "Routes traffic to an IPv4 address and some AWS resources.",
  AAAA: "Routes traffic to an IPv6 address and some AWS resources.",
  CNAME: "Routes traffic to another domain name and to some AWS resources.",
  TXT: "Verifies domain ownership, SPF/DKIM email policies, or arbitrary text.",
  MX: "Specifies mail servers and priority for email routing.",
  NS: "Identifies the authoritative name servers for the hosted zone or subdomain.",
  PTR: "Maps an IP address to a canonical hostname (reverse DNS lookup).",
  SRV: "Specifies service location (priority, weight, port, target hostname).",
  CAA: "Specifies which Certificate Authorities (CAs) may issue certificates.",
};

function stripZoneSuffix(fullRecordName: string, zoneDomain: string): string {
  const cleanName = fullRecordName.toLowerCase().replace(/\.$/, "");
  const cleanZone = zoneDomain.toLowerCase().replace(/\.$/, "");
  if (cleanName === cleanZone) return "";
  if (cleanName.endsWith(`.${cleanZone}`)) {
    return cleanName.slice(0, -(cleanZone.length + 1));
  }
  return cleanName;
}

export function DynamicRecordFormModal({
  open,
  zoneId,
  zoneDomain,
  editingRecord,
  onClose,
  onSuccess,
}: DynamicRecordFormModalProps) {
  const { addToast } = useToast();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RecordFormValues>({
    resolver: zodResolver(recordFormSchema),
    defaultValues: {
      record_name: "",
      record_type: "A",
      ttl: 300,
      routing_policy: "Simple",
      ipv4: "",
      ipv6: "",
      target_domain: "",
      text_value: "",
      priority: 10,
      mail_server: "",
      name_server: "",
      service: "_sip",
      protocol: "_tcp",
      weight: 60,
      port: 5060,
      target: "",
      flags: 0,
      tag: "issue",
      value: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingRecord) {
      const sv = editingRecord.structured_value || {};
      let strippedName = stripZoneSuffix(editingRecord.record_name, zoneDomain);
      if (editingRecord.record_type === "SRV" && sv.service && sv.protocol) {
        const srvPrefix = `${sv.service}.${sv.protocol}`.toLowerCase();
        if (strippedName === srvPrefix) {
          strippedName = "";
        } else if (strippedName.startsWith(`${srvPrefix}.`)) {
          strippedName = strippedName.slice(srvPrefix.length + 1);
        }
      }
      reset({
        record_name: strippedName,
        record_type: editingRecord.record_type,
        ttl: editingRecord.ttl,
        routing_policy: editingRecord.routing_policy,
        ipv4: sv.ipv4 || "",
        ipv6: sv.ipv6 || "",
        target_domain: sv.target_domain || "",
        text_value: sv.text_value || "",
        priority: sv.priority ?? 10,
        mail_server: sv.mail_server || "",
        name_server: sv.name_server || "",
        service: sv.service || "_sip",
        protocol: sv.protocol || "_tcp",
        weight: sv.weight ?? 60,
        port: sv.port ?? 5060,
        target: sv.target || "",
        flags: sv.flags ?? 0,
        tag: sv.tag || "issue",
        value: sv.value || "",
      });
    } else {
      reset({
        record_name: "",
        record_type: "A",
        ttl: 300,
        routing_policy: "Simple",
        ipv4: "",
        ipv6: "",
        target_domain: "",
        text_value: "",
        priority: 10,
        mail_server: "",
        name_server: "",
        service: "_sip",
        protocol: "_tcp",
        weight: 60,
        port: 5060,
        target: "",
        flags: 0,
        tag: "issue",
        value: "",
      });
    }
  }, [open, editingRecord, zoneDomain, reset]);

  const recordType = watch("record_type");
  const recordName = watch("record_name") || "";
  const srvService = watch("service") || "_sip";
  const srvProtocol = watch("protocol") || "_tcp";

  const fqdnPreview = useMemo(() => {
    const clean = recordName.trim().replace(/\.$/, "");
    if (recordType === "SRV") {
      const svc = srvService.startsWith("_") ? srvService : `_${srvService}`;
      const proto = srvProtocol.startsWith("_") ? srvProtocol : `_${srvProtocol}`;
      const prefix = `${svc}.${proto}`;
      if (!clean || clean === "@") return `${prefix}.${zoneDomain}`;
      if (clean.startsWith(prefix)) return `${clean}.${zoneDomain}`;
      return `${prefix}.${clean}.${zoneDomain}`;
    }
    if (!clean || clean === "@") return zoneDomain;
    if (clean === zoneDomain || clean.endsWith(`.${zoneDomain}`)) return clean;
    return `${clean}.${zoneDomain}`;
  }, [recordName, recordType, srvService, srvProtocol, zoneDomain]);

  useEscapeKey(open && !isSubmitting, onClose);

  if (!open) return null;

  const onSubmit = async (values: RecordFormValues) => {
    const payload = {
      record_name: values.record_name || "",
      record_type: values.record_type,
      structured_value: buildStructuredValue(values),
      ttl: Number(values.ttl),
      routing_policy: values.routing_policy,
    };

    try {
      if (editingRecord) {
        await recordsApi.update(editingRecord.id, payload);
        addToast({
          variant: "success",
          title: "Record updated",
          description: `Updated ${values.record_type} record for ${fqdnPreview}.`,
        });
      } else {
        await recordsApi.create(zoneId, payload);
        addToast({
          variant: "success",
          title: "Record created",
          description: `Created ${values.record_type} record for ${fqdnPreview}.`,
        });
      }
      onSuccess();
      onClose();
    } catch (error) {
      addToast({
        variant: "error",
        title: editingRecord ? "Failed to update record" : "Failed to create record",
        description: extractApiError(error),
      });
    }
  };

  const inputClass =
    "mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm font-mono text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-drawer-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white dark:bg-[#192534] border-l border-[#d5dbdb] dark:border-[#354150] shadow-awsDropdown">
        <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] px-6 py-3.5">
          <div>
            <h2
              id="record-drawer-title"
              className="text-base font-bold text-[#16191f] dark:text-white"
            >
              {editingRecord ? "Edit record" : "Create record"}
            </h2>
            <p className="text-xs text-[#545b64] dark:text-[#8d99a8]">
              Hosted zone: <span className="font-semibold">{zoneDomain}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-1 flex-col overflow-y-auto"
        >
          <div className="flex-1 space-y-4 px-6 py-5">
            <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                  Record name
                </label>
                <p className="mt-0.5 text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                  Leave blank to create a record at the zone apex ({zoneDomain}), or enter
                  a subdomain (e.g., <span className="font-mono">www</span>).
                </p>
                <div className="mt-1.5 flex items-stretch">
                  <input
                    type="text"
                    {...register("record_name")}
                    placeholder={
                      recordType === "SRV"
                        ? "optional subdomain (e.g., voice)"
                        : "subdomain (leave blank for apex)"
                    }
                    className="flex-1 rounded-l-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                  />
                  <span className="inline-flex items-center rounded-r-[2px] border border-l-0 border-[#aab7b8] dark:border-[#4b5868] bg-[#fafafa] dark:bg-[#0f141a] px-3 text-xs font-mono text-[#545b64] dark:text-[#b6c0cd]">
                    .{zoneDomain}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                  Resolved FQDN:{" "}
                  <span className="font-mono font-bold text-[#0073bb] dark:text-[#539fe5]">
                    {fqdnPreview}
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                  Record type
                </label>
                <select
                  {...register("record_type")}
                  className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                >
                  {ALL_RECORD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                  {RECORD_TYPE_HELP[recordType]}
                </p>
              </div>
            </div>

            <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] p-4 space-y-4">
              <div className="border-b border-[#eaeded] dark:border-[#354150] pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#545b64] dark:text-[#b6c0cd]">
                  Value / Route traffic to ({recordType})
                </h3>
              </div>

              {recordType === "A" && (
                <div>
                  <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                    IPv4 address
                  </label>
                  <input
                    type="text"
                    {...register("ipv4")}
                    placeholder="192.0.2.44"
                    className={inputClass}
                  />
                  {errors.ipv4 && (
                    <p className="mt-1 text-xs text-[#d13212]">{errors.ipv4.message}</p>
                  )}
                </div>
              )}

              {recordType === "AAAA" && (
                <div>
                  <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                    IPv6 address
                  </label>
                  <input
                    type="text"
                    {...register("ipv6")}
                    placeholder="2001:0db8:85a3::8a2e:0370:7334"
                    className={inputClass}
                  />
                  {errors.ipv6 && (
                    <p className="mt-1 text-xs text-[#d13212]">{errors.ipv6.message}</p>
                  )}
                </div>
              )}

              {(recordType === "CNAME" || recordType === "PTR") && (
                <div>
                  <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                    Target domain
                  </label>
                  <input
                    type="text"
                    {...register("target_domain")}
                    placeholder={
                      recordType === "CNAME"
                        ? "d111111abcdef8.cloudfront.net"
                        : "host.example.com"
                    }
                    className={inputClass}
                  />
                  {errors.target_domain && (
                    <p className="mt-1 text-xs text-[#d13212]">
                      {errors.target_domain.message}
                    </p>
                  )}
                </div>
              )}

              {recordType === "TXT" && (
                <div>
                  <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                    Text value
                  </label>
                  <textarea
                    rows={3}
                    {...register("text_value")}
                    placeholder="v=spf1 include:amazonses.com ~all"
                    className={inputClass}
                  />
                  {errors.text_value && (
                    <p className="mt-1 text-xs text-[#d13212]">
                      {errors.text_value.message}
                    </p>
                  )}
                </div>
              )}

              {recordType === "MX" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                      Priority
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={65535}
                      {...register("priority")}
                      className={inputClass}
                    />
                    {errors.priority && (
                      <p className="mt-1 text-xs text-[#d13212]">
                        {errors.priority.message}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                      Mail server
                    </label>
                    <input
                      type="text"
                      {...register("mail_server")}
                      placeholder="inbound-smtp.us-east-1.amazonaws.com"
                      className={inputClass}
                    />
                    {errors.mail_server && (
                      <p className="mt-1 text-xs text-[#d13212]">
                        {errors.mail_server.message}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {recordType === "NS" && (
                <div>
                  <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                    Name server
                  </label>
                  <input
                    type="text"
                    {...register("name_server")}
                    placeholder="ns-1024.awsdns-00.org"
                    className={inputClass}
                  />
                  {errors.name_server && (
                    <p className="mt-1 text-xs text-[#d13212]">
                      {errors.name_server.message}
                    </p>
                  )}
                </div>
              )}

              {recordType === "SRV" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                        Service
                      </label>
                      <input
                        type="text"
                        {...register("service")}
                        placeholder="_sip"
                        className={inputClass}
                      />
                      {errors.service && (
                        <p className="mt-1 text-xs text-[#d13212]">
                          {errors.service.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                        Protocol
                      </label>
                      <input
                        type="text"
                        {...register("protocol")}
                        placeholder="_tcp"
                        className={inputClass}
                      />
                      {errors.protocol && (
                        <p className="mt-1 text-xs text-[#d13212]">
                          {errors.protocol.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                        Priority
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={65535}
                        {...register("priority")}
                        className={inputClass}
                      />
                      {errors.priority && (
                        <p className="mt-1 text-xs text-[#d13212]">
                          {errors.priority.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                        Weight
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={65535}
                        {...register("weight")}
                        className={inputClass}
                      />
                      {errors.weight && (
                        <p className="mt-1 text-xs text-[#d13212]">
                          {errors.weight.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                        Port
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={65535}
                        {...register("port")}
                        className={inputClass}
                      />
                      {errors.port && (
                        <p className="mt-1 text-xs text-[#d13212]">
                          {errors.port.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                      Target
                    </label>
                    <input
                      type="text"
                      {...register("target")}
                      placeholder={`sipserver.${zoneDomain}`}
                      className={inputClass}
                    />
                    {errors.target && (
                      <p className="mt-1 text-xs text-[#d13212]">
                        {errors.target.message}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {recordType === "CAA" && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                      Flags
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={255}
                      {...register("flags")}
                      className={inputClass}
                    />
                    {errors.flags && (
                      <p className="mt-1 text-xs text-[#d13212]">{errors.flags.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                      Tag
                    </label>
                    <select
                      {...register("tag")}
                      className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-2.5 py-1.5 text-sm font-mono text-[#16191f] dark:text-white"
                    >
                      <option value="issue">issue</option>
                      <option value="issuewild">issuewild</option>
                      <option value="iodef">iodef</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                      Value
                    </label>
                    <input
                      type="text"
                      {...register("value")}
                      placeholder="amazon.com"
                      className={inputClass}
                    />
                    {errors.value && (
                      <p className="mt-1 text-xs text-[#d13212]">{errors.value.message}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                  TTL (seconds)
                </label>
                <input
                  type="number"
                  min={0}
                  {...register("ttl")}
                  className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm font-mono text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TTL_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setValue("ttl", preset.value)}
                      className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-[#fafafa] dark:bg-[#0f1b2a] px-2 py-0.5 text-[11px] text-[#545b64] dark:text-[#b6c0cd] hover:border-[#0073bb] hover:text-[#0073bb]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                {errors.ttl && (
                  <p className="mt-1 text-xs text-[#d13212]">{errors.ttl.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                  Routing policy
                </label>
                <select
                  {...register("routing_policy")}
                  className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                >
                  {ALL_ROUTING_POLICIES.map((policy) => (
                    <option key={policy} value={policy}>
                      {policy}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                  Determines how Route 53 responds to DNS queries.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] px-6 py-3">
            <AwsButton variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </AwsButton>
            <AwsButton type="submit" variant="primary" loading={isSubmitting}>
              {editingRecord ? "Save changes" : "Create records"}
            </AwsButton>
          </div>
        </form>
      </div>
    </div>
  );
}
