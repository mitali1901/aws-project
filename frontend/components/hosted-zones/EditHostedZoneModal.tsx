"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { AWS_REGIONS, HostedZone } from "@/types/route53";
import { HostedZoneFormValues, hostedZoneSchema } from "@/utils/recordSchemas";
import { extractApiError, hostedZonesApi } from "@/services/api";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useToast } from "@/hooks/useToast";
import { AwsButton } from "@/components/ui/AwsButton";

interface EditHostedZoneModalProps {
  open: boolean;
  zone: HostedZone | null;
  onClose: () => void;
  onSuccess: (updated: HostedZone) => void;
}

export function EditHostedZoneModal({
  open,
  zone,
  onClose,
  onSuccess,
}: EditHostedZoneModalProps) {
  const { addToast } = useToast();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<HostedZoneFormValues>({
    resolver: zodResolver(hostedZoneSchema),
    defaultValues: {
      domain_name: "",
      description: "",
      zone_type: "Public",
      vpc_id: "",
      vpc_region: "us-east-1",
    },
  });

  useEffect(() => {
    if (zone && open) {
      reset({
        domain_name: zone.domain_name,
        description: zone.description || "",
        zone_type: zone.zone_type,
        vpc_id: zone.vpc_id || "",
        vpc_region: zone.vpc_region || "us-east-1",
      });
    }
  }, [zone, open, reset]);

  const zoneType = watch("zone_type");

  useEscapeKey(open && !isSubmitting, onClose);

  if (!open || !zone) return null;

  const onSubmit = async (values: HostedZoneFormValues) => {
    try {
      const updated = await hostedZonesApi.update(zone.id, {
        domain_name: values.domain_name,
        description: values.description || "",
        zone_type: values.zone_type,
        vpc_id: values.zone_type === "Private" ? values.vpc_id || null : null,
        vpc_region:
          values.zone_type === "Private" ? values.vpc_region || "us-east-1" : null,
      });
      addToast({
        variant: "success",
        title: "Hosted zone updated",
        description: `Saved changes for ${updated.domain_name}.`,
      });
      onSuccess(updated);
      onClose();
    } catch (error) {
      addToast({
        variant: "error",
        title: "Failed to update hosted zone",
        description: extractApiError(error),
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-zone-title"
    >
      <div className="w-full max-w-xl rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsDropdown">
        <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] px-5 py-3">
          <div>
            <h2
              id="edit-zone-title"
              className="text-base font-bold text-[#16191f] dark:text-white"
            >
              Edit hosted zone
            </h2>
            <p className="text-[11px] font-mono text-[#545b64] dark:text-[#8d99a8]">
              {zone.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#eaeded] dark:hover:bg-[#233245]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 px-5 py-4">
          <div>
            <label className="block text-xs font-bold text-[#16191f] dark:text-white">
              Domain name
            </label>
            <input
              type="text"
              {...register("domain_name")}
              className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
            />
            {errors.domain_name && (
              <p className="mt-1 text-xs text-[#d13212]">
                {errors.domain_name.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#16191f] dark:text-white">
              Description - <span className="font-normal italic">optional</span>
            </label>
            <textarea
              rows={2}
              {...register("description")}
              placeholder="Add an optional description for this hosted zone"
              className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-[#d13212]">
                {errors.description.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#16191f] dark:text-white mb-1.5">
              Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["Public", "Private"] as const).map((typeOption) => (
                <label
                  key={typeOption}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-[2px] border p-3 text-xs ${
                    zoneType === typeOption
                      ? "border-[#0073bb] bg-[#f1faff] dark:bg-[#1f3144]"
                      : "border-[#d5dbdb] dark:border-[#354150]"
                  }`}
                >
                  <input
                    type="radio"
                    value={typeOption}
                    {...register("zone_type")}
                    className="mt-0.5 accent-[#0073bb]"
                  />
                  <div>
                    <div className="font-bold text-[#16191f] dark:text-white">
                      {typeOption} hosted zone
                    </div>
                    <div className="mt-0.5 text-[#545b64] dark:text-[#b6c0cd]">
                      {typeOption === "Public"
                        ? "Routes traffic on the internet"
                        : "Routes traffic inside an Amazon VPC"}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {zoneType === "Private" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[2px] border border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#0f1b2a] p-3">
              <div>
                <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                  VPC Region
                </label>
                <select
                  {...register("vpc_region")}
                  className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#192534] px-2.5 py-1.5 text-xs text-[#16191f] dark:text-white"
                >
                  {AWS_REGIONS.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                  VPC ID
                </label>
                <input
                  type="text"
                  {...register("vpc_id")}
                  placeholder="vpc-0a1b2c3d4e5f67890"
                  className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#192534] px-2.5 py-1.5 text-xs font-mono text-[#16191f] dark:text-white"
                />
                {errors.vpc_id && (
                  <p className="mt-1 text-xs text-[#d13212]">
                    {errors.vpc_id.message}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#eaeded] dark:border-[#354150] pt-3">
            <AwsButton variant="ghost" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </AwsButton>
            <AwsButton type="submit" variant="primary" loading={isSubmitting}>
              Save changes
            </AwsButton>
          </div>
        </form>
      </div>
    </div>
  );
}
