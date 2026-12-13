"use client";

import React, { useState } from "react";
import { Upload, X } from "lucide-react";
import { extractApiError, recordsApi } from "@/services/api";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useToast } from "@/hooks/useToast";
import { AwsButton } from "@/components/ui/AwsButton";

interface BindImportModalProps {
  open: boolean;
  zoneId: string;
  zoneDomain: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function BindImportModal({
  open,
  zoneId,
  zoneDomain,
  onClose,
  onSuccess,
}: BindImportModalProps) {
  const { addToast } = useToast();
  const [content, setContent] = useState(
    `$ORIGIN ${zoneDomain}.\n$TTL 300\napp 300 IN A 198.51.100.10\nstatus 300 IN CNAME status-page.example.net.\n@ 3600 IN TXT "v=spf1 -all"`
  );
  const [loading, setLoading] = useState(false);

  useEscapeKey(open && !loading, onClose);

  if (!open) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setContent(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!content.trim()) return;
    setLoading(true);
    try {
      const res = await recordsApi.importBind(zoneId, content);
      addToast({
        variant: res.imported_count > 0 ? "success" : "warning",
        title: `Imported ${res.imported_count} DNS record(s)`,
        description:
          res.skipped_lines.length > 0
            ? `${res.skipped_lines.length} line(s) were skipped.`
            : `All valid records added to ${zoneDomain}.`,
      });
      onSuccess();
      onClose();
    } catch (error) {
      addToast({
        variant: "error",
        title: "Zone file import failed",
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
              Import zone file
            </h2>
            <p className="text-xs text-[#545b64] dark:text-[#8d99a8]">
              Paste standard BIND zone file records or upload a .zone file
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

        <div className="space-y-3 px-5 py-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#16191f] dark:text-white">
              Zone file contents
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#545b64] dark:border-[#687078] bg-white dark:bg-[#0f1b2a] px-3 py-1 text-xs font-bold text-[#16191f] dark:text-white hover:bg-[#fafafa]">
              <Upload className="h-3.5 w-3.5" />
              Upload .zone file
              <input
                type="file"
                accept=".zone,.txt,.db"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <textarea
            rows={8}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] p-3 font-mono text-xs text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#eaeded] dark:border-[#354150] px-5 py-3">
          <AwsButton variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </AwsButton>
          <AwsButton
            variant="primary"
            onClick={handleImport}
            loading={loading}
            disabled={!content.trim()}
          >
            Import
          </AwsButton>
        </div>
      </div>
    </div>
  );
}
