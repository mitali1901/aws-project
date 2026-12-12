"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AwsConsoleShell } from "@/components/layout/AwsConsoleShell";
import { AwsButton } from "@/components/ui/AwsButton";
import { InfoBadge } from "@/components/ui/InfoBadge";
import { useToast } from "@/hooks/useToast";
import { extractApiError, hostedZonesApi } from "@/services/api";
import { AWS_REGIONS } from "@/types/route53";
import { HostedZoneFormValues, hostedZoneSchema } from "@/utils/recordSchemas";

export default function CreateHostedZonePage() {
  const router = useRouter();
  const { addToast } = useToast();

  const {
    register,
    handleSubmit,
    watch,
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

  const zoneType = watch("zone_type");

  const onSubmit = async (values: HostedZoneFormValues) => {
    try {
      const created = await hostedZonesApi.create({
        domain_name: values.domain_name,
        description: values.description || "",
        zone_type: values.zone_type,
        vpc_id: values.zone_type === "Private" ? values.vpc_id || null : null,
        vpc_region:
          values.zone_type === "Private" ? values.vpc_region || "us-east-1" : null,
      });

      addToast({
        variant: "success",
        title: `Hosted zone "${created.domain_name}" created`,
        description: `Hosted Zone ID: ${created.id}`,
      });
      router.push(`/hosted-zones/${created.id}`);
    } catch (error) {
      addToast({
        variant: "error",
        title: "Failed to create hosted zone",
        description: extractApiError(error),
      });
    }
  };

  return (
    <AwsConsoleShell
      breadcrumbs={[
        { label: "Route 53", href: "/hosted-zones" },
        { label: "Hosted zones", href: "/hosted-zones" },
        { label: "Create hosted zone" },
      ]}
    >
      <div className="mt-2 max-w-4xl space-y-4">
        {/* Page Heading */}
        <div>
          <div className="flex items-baseline gap-2">
            <h1 className="text-[20px] font-bold text-[#16191f] dark:text-white">
              Create hosted zone
            </h1>
            <InfoBadge
              title="Create hosted zone"
              description="A hosted zone contains records that specify how Route 53 routes traffic for a domain and its subdomains."
            />
          </div>
          <p className="mt-0.5 text-xs text-[#545b64] dark:text-[#b6c0cd]">
            A hosted zone is a container for records, and records contain information
            about how you want to route traffic for a specific domain.
          </p>
        </div>

        {/* Form Card */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsCard">
            <div className="border-b border-[#eaeded] dark:border-[#354150] bg-[#fafafa] dark:bg-[#161e29] px-5 py-3">
              <h2 className="text-sm font-bold text-[#16191f] dark:text-white">
                Hosted zone configuration
              </h2>
            </div>

            <div className="space-y-5 px-5 py-4">
              {/* Domain name */}
              <div className="max-w-lg">
                <label
                  htmlFor="domain_name"
                  className="block text-xs font-bold text-[#16191f] dark:text-white"
                >
                  Domain name
                </label>
                <p className="mt-0.5 text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                  Enter the domain name (for example,{" "}
                  <span className="font-mono">example.com</span>) or subdomain that you
                  want to route traffic for.
                </p>
                <input
                  id="domain_name"
                  type="text"
                  placeholder="example.com"
                  {...register("domain_name")}
                  className="mt-1.5 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                />
                {errors.domain_name && (
                  <p className="mt-1 text-xs text-[#d13212]">
                    {errors.domain_name.message}
                  </p>
                )}
              </div>

              {/* Description */}
              <div className="max-w-lg">
                <label
                  htmlFor="description"
                  className="block text-xs font-bold text-[#16191f] dark:text-white"
                >
                  Description -{" "}
                  <span className="font-normal italic text-[#545b64]">optional</span>
                </label>
                <p className="mt-0.5 text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                  Enter an optional comment or description for this hosted zone.
                </p>
                <textarea
                  id="description"
                  rows={3}
                  placeholder="Production web services hosted zone"
                  {...register("description")}
                  className="mt-1.5 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                />
                {errors.description && (
                  <p className="mt-1 text-xs text-[#d13212]">
                    {errors.description.message}
                  </p>
                )}
              </div>

              {/* Type Radio Cards */}
              <div>
                <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                  Type
                </label>
                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-[2px] border p-3 transition-colors ${
                      zoneType === "Public"
                        ? "border-[#0073bb] bg-[#f1faff] dark:bg-[#1f3144]"
                        : "border-[#d5dbdb] dark:border-[#354150] hover:bg-[#fafafa] dark:hover:bg-[#202d3d]"
                    }`}
                  >
                    <input
                      type="radio"
                      value="Public"
                      {...register("zone_type")}
                      className="mt-0.5 accent-[#0073bb]"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-[#16191f] dark:text-white">
                        Public hosted zone
                      </div>
                      <p className="mt-1 leading-relaxed text-[#545b64] dark:text-[#b6c0cd]">
                        A public hosted zone determines how traffic is routed on the
                        internet.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-[2px] border p-3 transition-colors ${
                      zoneType === "Private"
                        ? "border-[#0073bb] bg-[#f1faff] dark:bg-[#1f3144]"
                        : "border-[#d5dbdb] dark:border-[#354150] hover:bg-[#fafafa] dark:hover:bg-[#202d3d]"
                    }`}
                  >
                    <input
                      type="radio"
                      value="Private"
                      {...register("zone_type")}
                      className="mt-0.5 accent-[#0073bb]"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-[#16191f] dark:text-white">
                        Private hosted zone
                      </div>
                      <p className="mt-1 leading-relaxed text-[#545b64] dark:text-[#b6c0cd]">
                        A private hosted zone determines how traffic is routed within
                        one or more Amazon VPCs.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Conditional VPC Configuration */}
              {zoneType === "Private" && (
                <div className="max-w-2xl rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-[#fafafa] dark:bg-[#0f1b2a] p-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-bold text-[#16191f] dark:text-white">
                      VPCs to associate with the hosted zone (optional)
                    </h3>
                    <p className="text-[11px] text-[#545b64] dark:text-[#8d99a8]">
                      Specify an Amazon VPC region and VPC ID for private DNS resolution.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#16191f] dark:text-white">
                        Region
                      </label>
                      <select
                        {...register("vpc_region")}
                        className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#192534] px-3 py-1.5 text-xs text-[#16191f] dark:text-white"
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
                        placeholder="vpc-0a1b2c3d4e5f67890"
                        {...register("vpc_id")}
                        className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#192534] px-3 py-1.5 text-xs font-mono text-[#16191f] dark:text-white"
                      />
                      {errors.vpc_id && (
                        <p className="mt-1 text-xs text-[#d13212]">
                          {errors.vpc_id.message}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Link href="/hosted-zones">
              <AwsButton variant="ghost" disabled={isSubmitting}>
                Cancel
              </AwsButton>
            </Link>
            <AwsButton type="submit" variant="primary" loading={isSubmitting}>
              Create hosted zone
            </AwsButton>
          </div>
        </form>
      </div>
    </AwsConsoleShell>
  );
}
