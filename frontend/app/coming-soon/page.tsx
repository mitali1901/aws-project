"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  Clock,
  Globe,
  Layers,
  LayoutDashboard,
  Network,
  Route,
  Shield,
  Sliders,
} from "lucide-react";
import { AwsConsoleShell } from "@/components/layout/AwsConsoleShell";
import { AwsButton } from "@/components/ui/AwsButton";

const SECTION_META: Record<
  string,
  {
    title: string;
    group?: string;
    subtitle: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Route 53 service overview and DNS metrics",
    description:
      "Monitor hosted zones, health check status, query volume, and domain registrations from a unified AWS Route 53 summary view.",
    icon: LayoutDashboard,
  },
  "health-checks": {
    title: "Health checks",
    subtitle: "Endpoint availability monitoring",
    description:
      "Configure HTTP, HTTPS, and TCP health checkers from global AWS locations to automate DNS failover.",
    icon: Activity,
  },
  "cidr-collections": {
    title: "CIDR collections",
    group: "IP-based routing",
    subtitle: "Manage CIDR blocks for IP-based DNS routing",
    description:
      "Group IPv4 and IPv6 CIDR ranges into collections to route end-user DNS queries based on client IP address locations.",
    icon: Network,
  },
  "traffic-policies": {
    title: "Traffic policies",
    group: "Traffic flow",
    subtitle: "Visual DNS traffic flow editor",
    description:
      "Design complex routing trees combining weighted, latency-based, failover, and geolocation endpoints across regions.",
    icon: Layers,
  },
  "policy-records": {
    title: "Policy records",
    group: "Traffic flow",
    subtitle: "DNS records associated with traffic policies",
    description:
      "View and manage active traffic policy instances linked to your Route 53 hosted zones.",
    icon: Layers,
  },
  "registered-domains": {
    title: "Registered domains",
    group: "Domains",
    subtitle: "Domain registration and WHOIS management",
    description:
      "Register new domain names, manage auto-renewal, update name servers, and configure DNSSEC keys.",
    icon: Globe,
  },
  "pending-requests": {
    title: "Pending requests",
    group: "Domains",
    subtitle: "In-progress domain registrations and transfers",
    description:
      "Track status updates for domain registration, transfer-in, and contact verification operations.",
    icon: Globe,
  },
  vpcs: {
    title: "VPCs",
    group: "Resolver",
    subtitle: "Amazon VPC DNS resolution settings",
    description:
      "Inspect VPCs configured for Route 53 Resolver DNS query handling and DNSSEC validation.",
    icon: Network,
  },
  "inbound-endpoints": {
    title: "Inbound endpoints",
    group: "Resolver",
    subtitle: "Forward DNS queries from on-premises networks into VPCs",
    description:
      "Create and monitor ENI-backed inbound Resolver endpoints for hybrid DNS resolution.",
    icon: Network,
  },
  "outbound-endpoints": {
    title: "Outbound endpoints",
    group: "Resolver",
    subtitle: "Forward DNS queries from VPCs to on-premises DNS servers",
    description:
      "Configure outbound Resolver endpoints used by conditional forwarding rules.",
    icon: Network,
  },
  rules: {
    title: "Rules",
    group: "Resolver",
    subtitle: "Conditional DNS forwarding rules",
    description:
      "Specify domain names and target IP addresses for queries forwarded through outbound Resolver endpoints.",
    icon: Network,
  },
  "query-logging": {
    title: "Query logging",
    group: "Resolver",
    subtitle: "Route 53 Resolver query logging configurations",
    description:
      "Log DNS queries originating inside VPCs to Amazon CloudWatch Logs, Amazon S3, or Kinesis Data Firehose.",
    icon: Network,
  },
  profiles: {
    title: "Profiles",
    group: "Resolver",
    subtitle: "Shared VPC DNS configuration profiles",
    description:
      "Standardize DNS Firewall rule groups, Resolver rules, and private hosted zone associations across multiple VPCs.",
    icon: Sliders,
  },
  "rule-groups": {
    title: "Rule groups",
    group: "DNS Firewall",
    subtitle: "Route 53 Resolver DNS Firewall rule groups",
    description:
      "Filter and regulate outbound DNS traffic from your VPCs by allowing or blocking queries against managed domain lists.",
    icon: Shield,
  },
  "domain-lists": {
    title: "Domain lists",
    group: "DNS Firewall",
    subtitle: "Custom and AWS-managed domain lists",
    description:
      "Define reusable lists of domain names referenced by DNS Firewall rule groups.",
    icon: Shield,
  },
};

function ComingSoonContent() {
  const searchParams = useSearchParams();
  const sectionKey = searchParams.get("section") || "dashboard";
  const meta = SECTION_META[sectionKey] || SECTION_META.dashboard;
  const Icon = meta.icon;

  const breadcrumbs = [
    { label: "Route 53", href: "/hosted-zones" },
    ...(meta.group ? [{ label: meta.group }] : []),
    { label: meta.title },
  ];

  return (
    <AwsConsoleShell activeSection={sectionKey} breadcrumbs={breadcrumbs}>
      <div className="mt-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#16191f] dark:text-white">
              {meta.title}
            </h1>
            <p className="mt-0.5 text-xs text-[#545b64] dark:text-[#b6c0cd]">
              {meta.subtitle}
            </p>
          </div>
          <Link href="/hosted-zones">
            <AwsButton variant="primary" icon={<Route className="h-3.5 w-3.5" />}>
              Go to Hosted zones
            </AwsButton>
          </Link>
        </div>

        <div className="rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] p-8 shadow-awsCard">
          <div className="mx-auto max-w-xl text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[2px] border border-[#eaeded] bg-[#fafafa] dark:bg-[#0f1b2a] text-[#ec7211]">
              <Icon className="h-5 w-5" />
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#0073bb]/40 bg-[#f1faff] dark:bg-[#162536] px-2.5 py-0.5 text-[11px] font-bold text-[#0073bb] dark:text-[#539fe5]">
              <Clock className="h-3 w-3" />
              Coming Soon
            </span>

            <h2 className="text-base font-bold text-[#16191f] dark:text-white">
              {meta.title} is a placeholder section
            </h2>

            <p className="text-xs leading-relaxed text-[#545b64] dark:text-[#b6c0cd]">
              {meta.description}
            </p>

            <div className="pt-2 flex items-center justify-center gap-2.5">
              <Link href="/hosted-zones">
                <AwsButton variant="secondary" size="sm">
                  View Hosted zones
                </AwsButton>
              </Link>
              <Link href="/hosted-zones/create">
                <AwsButton variant="primary" size="sm">
                  Create hosted zone
                </AwsButton>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AwsConsoleShell>
  );
}

export default function ComingSoonPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f2f3f3] dark:bg-[#0f1b2a] text-xs">
          Loading section...
        </div>
      }
    >
      <ComingSoonContent />
    </Suspense>
  );
}
