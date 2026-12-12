"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { AwsButton } from "@/components/ui/AwsButton";

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  itemNames: string[];
  requireConfirmWord?: string;
  warningText?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  itemNames,
  requireConfirmWord,
  warningText,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (open) {
      setTyped("");
    }
  }, [open]);

  useEscapeKey(open && !loading, onCancel);

  if (!open) return null;

  const canConfirm =
    !requireConfirmWord ||
    typed.trim().toLowerCase() === requireConfirmWord.toLowerCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-lg rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsDropdown">
        <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] px-5 py-3">
          <h2
            id="delete-modal-title"
            className="text-base font-bold text-[#16191f] dark:text-white"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close modal"
            className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 px-5 py-4 text-xs text-[#16191f] dark:text-[#d1d5db]">
          <p>{description}</p>

          {itemNames.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded-[2px] border border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#0f1b2a] px-3 py-2 font-mono text-[11px] text-[#16191f] dark:text-white">
              {itemNames.map((name, idx) => (
                <div key={idx} className="py-0.5">
                  {name}
                </div>
              ))}
            </div>
          )}

          {warningText && (
            <div className="flex items-start gap-2.5 rounded-[2px] border border-[#d13212] bg-[#fdf3f3] dark:bg-[#2a1215] p-3 text-xs text-[#842029] dark:text-[#fca5a5]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d13212]" />
              <span>{warningText}</span>
            </div>
          )}

          {requireConfirmWord && (
            <div>
              <label
                htmlFor="confirm-delete-input"
                className="block text-xs font-bold text-[#16191f] dark:text-white"
              >
                To confirm deletion, type{" "}
                <span className="font-mono text-[#d13212]">{requireConfirmWord}</span>{" "}
                in the field.
              </label>
              <input
                id="confirm-delete-input"
                type="text"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={requireConfirmWord}
                className="mt-1.5 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                autoFocus
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#eaeded] dark:border-[#354150] px-5 py-3">
          <AwsButton variant="ghost" onClick={onCancel} disabled={loading}>
            Cancel
          </AwsButton>
          <AwsButton
            variant="danger"
            onClick={onConfirm}
            loading={loading}
            disabled={!canConfirm}
          >
            Delete
          </AwsButton>
        </div>
      </div>
    </div>
  );
}
