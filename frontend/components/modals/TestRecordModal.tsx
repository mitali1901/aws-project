"use client";

import React, { useState } from "react";
import { Play, X } from "lucide-react";
import {
  ALL_RECORD_TYPES,
  DNSRecordType,
  TestRecordResponse,
} from "@/types/route53";
import { extractApiError, recordsApi } from "@/services/api";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useToast } from "@/hooks/useToast";
import { AwsButton } from "@/components/ui/AwsButton";

interface TestRecordModalProps {
  open: boolean;
  zoneId: string;
  zoneDomain: string;
  onClose: () => void;
}

export function TestRecordModal({
  open,
  zoneId,
  zoneDomain,
  onClose,
}: TestRecordModalProps) {
  const { addToast } = useToast();
  const [recordName, setRecordName] = useState("");
  const [recordType, setRecordType] = useState<DNSRecordType>("A");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TestRecordResponse | null>(null);

  useEscapeKey(open && !loading, onClose);

  if (!open) return null;

  const handleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await recordsApi.testRecord(zoneId, recordName, recordType);
      setResult(res);
    } catch (error) {
      addToast({
        variant: "error",
        title: "DNS test failed",
        description: extractApiError(error),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsDropdown">
        <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] px-5 py-3">
          <div>
            <h2 className="text-base font-bold text-[#16191f] dark:text-white">
              Test record
            </h2>
            <p className="text-xs text-[#545b64] dark:text-[#8d99a8]">
              Check how Route 53 responds to DNS queries for {zoneDomain}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleTest} className="space-y-4 px-5 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                Record name
              </label>
              <div className="mt-1 flex items-stretch">
                <input
                  type="text"
                  value={recordName}
                  onChange={(e) => setRecordName(e.target.value)}
                  placeholder="www (blank for apex)"
                  className="flex-1 rounded-l-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-2.5 py-1.5 text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                />
                <span className="inline-flex items-center rounded-r-[2px] border border-l-0 border-[#aab7b8] dark:border-[#4b5868] bg-[#fafafa] dark:bg-[#0f141a] px-2.5 text-xs font-mono text-[#545b64] dark:text-[#b6c0cd]">
                  .{zoneDomain}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                Record type
              </label>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value as DNSRecordType)}
                className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-2.5 py-1.5 text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
              >
                {ALL_RECORD_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <AwsButton
              type="submit"
              variant="primary"
              size="sm"
              loading={loading}
              icon={<Play className="h-3 w-3" />}
            >
              Get response
            </AwsButton>
          </div>

          {result && (
            <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-[#fafafa] dark:bg-[#0f1b2a] p-3.5 text-xs space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                    Response code
                  </span>
                  <p className="font-mono font-bold text-[#16191f] dark:text-white">
                    {result.response_code}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                    Query name
                  </span>
                  <p className="font-mono text-[#16191f] dark:text-white break-all">
                    {result.query_name}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                    Protocol
                  </span>
                  <p className="text-[#16191f] dark:text-white">UDP</p>
                </div>
              </div>

              <div className="border-t border-[#eaeded] dark:border-[#354150] pt-2">
                <span className="text-[11px] font-bold text-[#545b64] dark:text-[#8d99a8]">
                  Response returned by Route 53
                </span>
                {result.matched_records.length === 0 ? (
                  <p className="mt-1 font-mono text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                    No matching {result.record_type} records found in SQLite for{" "}
                    {result.query_name}.
                  </p>
                ) : (
                  <div className="mt-1 space-y-1 font-mono text-[11px] text-[#16191f] dark:text-white">
                    {result.matched_records.map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-[2px] border border-[#eaeded] dark:border-[#354150] bg-white dark:bg-[#192534] px-2.5 py-1.5"
                      >
                        {rec.record_name} {rec.ttl} IN {rec.record_type}{" "}
                        {rec.display_value}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </form>

        <div className="flex justify-end border-t border-[#eaeded] dark:border-[#354150] px-5 py-3">
          <AwsButton variant="secondary" size="sm" onClick={onClose}>
            Close
          </AwsButton>
        </div>
      </div>
    </div>
  );
}
