"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Grid,
  HelpCircle,
  Keyboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Route,
  Search,
  Server,
  Shield,
  Sun,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useTheme } from "@/hooks/useTheme";
import { useToast } from "@/hooks/useToast";
import { API_BASE_URL } from "@/services/api";
import { formatAccountId } from "@/utils/formatters";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface AwsConsoleShellProps {
  breadcrumbs: BreadcrumbItem[];
  activeSection?: string;
  children: React.ReactNode;
}

interface NavItem {
  label: string;
  href: string;
  matchKey: string;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

const TOP_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/coming-soon?section=dashboard", matchKey: "dashboard" },
  { label: "Hosted zones", href: "/hosted-zones", matchKey: "hosted-zones" },
  { label: "Health checks", href: "/coming-soon?section=health-checks", matchKey: "health-checks" },
];

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    id: "ip-routing",
    title: "IP-based routing",
    items: [
      {
        label: "CIDR collections",
        href: "/coming-soon?section=cidr-collections",
        matchKey: "cidr-collections",
      },
    ],
  },
  {
    id: "traffic-flow",
    title: "Traffic flow",
    items: [
      {
        label: "Traffic policies",
        href: "/coming-soon?section=traffic-policies",
        matchKey: "traffic-policies",
      },
      {
        label: "Policy records",
        href: "/coming-soon?section=policy-records",
        matchKey: "policy-records",
      },
    ],
  },
  {
    id: "domains",
    title: "Domains",
    items: [
      {
        label: "Registered domains",
        href: "/coming-soon?section=registered-domains",
        matchKey: "registered-domains",
      },
      {
        label: "Pending requests",
        href: "/coming-soon?section=pending-requests",
        matchKey: "pending-requests",
      },
    ],
  },
  {
    id: "resolver",
    title: "Resolver",
    items: [
      { label: "VPCs", href: "/coming-soon?section=vpcs", matchKey: "vpcs" },
      {
        label: "Inbound endpoints",
        href: "/coming-soon?section=inbound-endpoints",
        matchKey: "inbound-endpoints",
      },
      {
        label: "Outbound endpoints",
        href: "/coming-soon?section=outbound-endpoints",
        matchKey: "outbound-endpoints",
      },
      { label: "Rules", href: "/coming-soon?section=rules", matchKey: "rules" },
      {
        label: "Query logging",
        href: "/coming-soon?section=query-logging",
        matchKey: "query-logging",
      },
      {
        label: "Profiles",
        href: "/coming-soon?section=profiles",
        matchKey: "profiles",
      },
    ],
  },
  {
    id: "dns-firewall",
    title: "DNS Firewall",
    items: [
      {
        label: "Rule groups",
        href: "/coming-soon?section=rule-groups",
        matchKey: "rule-groups",
      },
      {
        label: "Domain lists",
        href: "/coming-soon?section=domain-lists",
        matchKey: "domain-lists",
      },
    ],
  },
];

const QUICK_SEARCH_ROUTES = [
  { label: "Hosted zones", sub: "Route 53 • DNS management", href: "/hosted-zones" },
  { label: "Create hosted zone", sub: "Route 53 • Action", href: "/hosted-zones/create" },
  { label: "Dashboard", sub: "Route 53 • Overview", href: "/coming-soon?section=dashboard" },
  { label: "Health checks", sub: "Route 53 • Availability", href: "/coming-soon?section=health-checks" },
  { label: "CIDR collections", sub: "Route 53 • IP-based routing", href: "/coming-soon?section=cidr-collections" },
  { label: "Traffic policies", sub: "Route 53 • Traffic flow", href: "/coming-soon?section=traffic-policies" },
  { label: "Policy records", sub: "Route 53 • Traffic flow", href: "/coming-soon?section=policy-records" },
  { label: "Registered domains", sub: "Route 53 • Domains", href: "/coming-soon?section=registered-domains" },
  { label: "Pending requests", sub: "Route 53 • Domains", href: "/coming-soon?section=pending-requests" },
  { label: "VPCs", sub: "Route 53 • Resolver", href: "/coming-soon?section=vpcs" },
  { label: "Inbound endpoints", sub: "Route 53 • Resolver", href: "/coming-soon?section=inbound-endpoints" },
  { label: "Outbound endpoints", sub: "Route 53 • Resolver", href: "/coming-soon?section=outbound-endpoints" },
  { label: "Rules", sub: "Route 53 • Resolver", href: "/coming-soon?section=rules" },
  { label: "Query logging", sub: "Route 53 • Resolver", href: "/coming-soon?section=query-logging" },
  { label: "Profiles", sub: "Route 53 • Resolver", href: "/coming-soon?section=profiles" },
  { label: "Rule groups", sub: "Route 53 • DNS Firewall", href: "/coming-soon?section=rule-groups" },
  { label: "Domain lists", sub: "Route 53 • DNS Firewall", href: "/coming-soon?section=domain-lists" },
];

export function AwsConsoleShell({
  breadcrumbs,
  activeSection = "",
  children,
}: AwsConsoleShellProps) {
  const { user, loading, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const { addToast } = useToast();
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    "ip-routing": true,
    "traffic-flow": true,
    domains: true,
    resolver: true,
    "dns-firewall": true,
  });

  const [servicesOpen, setServicesOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const servicesRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const supportRef = useRef<HTMLDivElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        router.push("/hosted-zones/create");
      } else if (
        e.key === "?" &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (servicesRef.current && !servicesRef.current.contains(target)) {
        setServicesOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (supportRef.current && !supportRef.current.contains(target)) {
        setSupportOpen(false);
      }
      if (regionRef.current && !regionRef.current.contains(target)) {
        setRegionOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const filteredQuickRoutes = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return QUICK_SEARCH_ROUTES;
    return QUICK_SEARCH_ROUTES.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)
    );
  }, [globalQuery]);

  const anyOverlayOpen =
    shortcutsOpen ||
    mobileMenuOpen ||
    servicesOpen ||
    notificationsOpen ||
    supportOpen ||
    regionOpen ||
    accountOpen ||
    searchFocused;

  useEscapeKey(anyOverlayOpen, () => {
    setShortcutsOpen(false);
    setMobileMenuOpen(false);
    setServicesOpen(false);
    setNotificationsOpen(false);
    setSupportOpen(false);
    setRegionOpen(false);
    setAccountOpen(false);
    setSearchFocused(false);
  });

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f2f3f3] dark:bg-[#0f1b2a]">
        <div className="flex flex-col items-center gap-3 text-xs text-[#545b64] dark:text-[#d1d5db]">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#ec7211] border-t-transparent" />
          <span>Loading AWS Management Console...</span>
        </div>
      </div>
    );
  }

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isNavActive = (matchKey: string) => {
    if (matchKey === "hosted-zones") {
      return pathname?.startsWith("/hosted-zones");
    }
    return pathname?.startsWith("/coming-soon") && activeSection === matchKey;
  };

  const copyAccountId = () => {
    navigator.clipboard?.writeText(user.account_id);
    setCopiedId(true);
    addToast({
      variant: "info",
      title: "Account ID copied",
      description: formatAccountId(user.account_id),
    });
    setTimeout(() => setCopiedId(false), 1500);
  };

  const renderSidebarLinks = (closeMobile = false) => (
    <nav className="flex-1 overflow-y-auto py-2 text-[13px]">
      <div className="space-y-0.5">
        {TOP_NAV_ITEMS.map((item) => {
          const active = isNavActive(item.matchKey);
          return (
            <Link
              key={item.matchKey}
              href={item.href}
              onClick={() => closeMobile && setMobileMenuOpen(false)}
              className={`block px-5 py-1.5 transition-colors ${
                active
                  ? "font-bold text-[#ec7211]"
                  : "text-[#16191f] dark:text-[#d1d5db] hover:text-[#ec7211]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {SIDEBAR_GROUPS.map((group) => {
        const isOpen = expandedGroups[group.id] ?? true;
        return (
          <div
            key={group.id}
            className="mt-2 border-t border-[#eaeded] dark:border-[#2b3644] pt-2"
          >
            <button
              type="button"
              onClick={() => toggleGroup(group.id)}
              className="flex w-full items-center gap-1.5 px-3 py-1 text-left text-[13px] font-bold text-[#16191f] dark:text-white hover:text-[#ec7211]"
            >
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#545b64]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#545b64]" />
              )}
              <span>{group.title}</span>
            </button>
            {isOpen && (
              <div className="mt-0.5 space-y-0.5">
                {group.items.map((item) => {
                  const active = isNavActive(item.matchKey);
                  return (
                    <Link
                      key={item.matchKey}
                      href={item.href}
                      onClick={() => closeMobile && setMobileMenuOpen(false)}
                      className={`block pl-8 pr-4 py-1 text-[13px] transition-colors ${
                        active
                          ? "font-bold text-[#ec7211]"
                          : "text-[#16191f] dark:text-[#d1d5db] hover:text-[#ec7211]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f3f3] dark:bg-[#0f1b2a] text-[#16191f] dark:text-[#e5e7eb]">
      {/* AWS Top Navigation Bar (#232f3e) */}
      <header className="sticky top-0 z-40 flex h-10 w-full items-center justify-between bg-[#232f3e] px-3 text-white border-b border-[#161e29]">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex lg:hidden items-center justify-center rounded-[2px] p-1 text-gray-200 hover:bg-[#314054]"
            aria-label="Toggle navigation"
          >
            <Menu className="h-4 w-4" />
          </button>

          {/* Official AWS Smile Logo */}
          <Link
            href="/hosted-zones"
            className="flex items-center px-1.5 py-0.5 rounded-[2px] hover:bg-[#314054]"
            title="AWS Management Console - Route 53"
          >
            <svg
              width="34"
              height="20"
              viewBox="0 0 42 25"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="AWS Logo"
            >
              <text
                x="1"
                y="14"
                fill="#FFFFFF"
                fontFamily="Arial, sans-serif"
                fontWeight="800"
                fontSize="13.5"
                letterSpacing="-0.5"
              >
                aws
              </text>
              <path
                d="M5 18.5C12.5 23.5 24.5 23.5 34.5 18.2"
                stroke="#FF9900"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M31.5 16.8L35.7 17.8L34.3 21.8"
                stroke="#FF9900"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>

          {/* Services Waffle Dropdown */}
          <div ref={servicesRef} className="relative">
            <button
              type="button"
              onClick={() => setServicesOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[2px] px-2 py-1 text-xs font-semibold text-white hover:bg-[#314054]"
            >
              <Grid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Services</span>
            </button>

            {servicesOpen && (
              <div className="absolute left-0 top-9 z-50 w-72 rounded-[2px] border border-[#3a4758] bg-[#232f3e] p-2 shadow-awsDropdown text-xs">
                <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Networking &amp; Content Delivery
                </p>
                <Link
                  href="/hosted-zones"
                  onClick={() => setServicesOpen(false)}
                  className="mt-1 flex items-center gap-2.5 rounded-[2px] px-2 py-2 bg-[#314054] text-white"
                >
                  <Route className="h-4 w-4 text-[#ec7211]" />
                  <div>
                    <div className="font-bold">Route 53</div>
                    <div className="text-[11px] text-gray-300">
                      Scalable DNS and Domain Name Registration
                    </div>
                  </div>
                </Link>
                <div className="my-1.5 border-t border-[#3a4758]" />
                <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Mocked Console Dependencies
                </p>
                {[
                  { name: "VPC", desc: "Isolated Cloud Resources", icon: Network },
                  { name: "EC2", desc: "Virtual Servers in the Cloud", icon: Server },
                  { name: "IAM", desc: "Access Management (Mocked)", icon: Shield },
                ].map((svc) => (
                  <button
                    key={svc.name}
                    type="button"
                    onClick={() => {
                      setServicesOpen(false);
                      addToast({
                        variant: "info",
                        title: `AWS ${svc.name} is mocked`,
                        description:
                          "This application focuses on AWS Route 53 Hosted Zones and DNS Records.",
                      });
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[2px] px-2 py-1.5 text-left text-gray-200 hover:bg-[#314054]"
                  >
                    <svc.icon className="h-3.5 w-3.5 text-gray-400" />
                    <div>
                      <div className="font-semibold">{svc.name}</div>
                      <div className="text-[11px] text-gray-400">{svc.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Center Global Search Bar */}
          <div ref={searchBoxRef} className="relative ml-2 hidden sm:block flex-1 max-w-xl">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-gray-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search for services, features, blogs, docs, and more"
                className="h-7 w-full rounded-[2px] bg-[#161e29] border border-[#5f6b7a] pl-8 pr-16 text-xs text-white placeholder-gray-400 focus:border-[#ec7211] focus:outline-none"
              />
              <span className="pointer-events-none absolute right-2 text-[11px] text-gray-400">
                [Alt+S]
              </span>
            </div>

            {searchFocused && (
              <div className="absolute left-0 top-8 z-50 max-h-72 overflow-y-auto w-full rounded-[2px] border border-[#3a4758] bg-[#232f3e] py-1 shadow-awsDropdown">
                {filteredQuickRoutes.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-gray-400">
                    No matching Route 53 destinations.
                  </div>
                ) : (
                  filteredQuickRoutes.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        setGlobalQuery("");
                        router.push(item.href);
                      }}
                      className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#314054]"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-gray-400">{item.sub}</div>
                      </div>
                      <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Header Utilities */}
        <div className="flex items-center gap-1 text-xs shrink-0">
          {/* Notification Bell */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen((v) => !v)}
              className="relative inline-flex items-center justify-center rounded-[2px] p-1.5 text-gray-200 hover:bg-[#314054]"
              aria-label="Notifications"
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#ec7211]" />
            </button>
            {notificationsOpen && (
              <div className="absolute right-0 top-9 z-50 w-72 rounded-[2px] border border-[#3a4758] bg-[#232f3e] p-3 shadow-awsDropdown text-xs">
                <p className="font-bold text-white border-b border-[#3a4758] pb-2">
                  Notifications &amp; Service Health
                </p>
                <div className="mt-2 space-y-2 text-[11px] text-gray-300">
                  <div className="flex items-start gap-2">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#2ea043]" />
                    <div>
                      <p className="font-semibold text-white">
                        Route 53 Console Operational
                      </p>
                      <p className="text-gray-400">
                        SQLite persistence and FastAPI endpoints healthy.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Support / Help Dropdown */}
          <div ref={supportRef} className="relative">
            <button
              type="button"
              onClick={() => setSupportOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-[2px] p-1.5 text-gray-200 hover:bg-[#314054]"
              aria-label="Support and help"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            {supportOpen && (
              <div className="absolute right-0 top-9 z-50 w-56 rounded-[2px] border border-[#3a4758] bg-[#232f3e] py-1 shadow-awsDropdown text-xs text-gray-200">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Support &amp; Resources
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSupportOpen(false);
                    setShortcutsOpen(true);
                  }}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[#314054]"
                >
                  <span>Keyboard shortcuts</span>
                  <span className="font-mono text-[10px] text-gray-400">?</span>
                </button>
                <a
                  href={`${API_BASE_URL}/docs`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setSupportOpen(false)}
                  className="flex items-center justify-between px-3 py-1.5 hover:bg-[#314054]"
                >
                  <span>FastAPI Swagger Docs</span>
                  <ExternalLink className="h-3 w-3 text-gray-400" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSupportOpen(false);
                    addToast({
                      variant: "info",
                      title: "Route 53 Support Center",
                      description:
                        "Manage Hosted Zones and all 9 DNS record types with SQLite persistence.",
                    });
                  }}
                  className="block w-full px-3 py-1.5 text-left hover:bg-[#314054]"
                >
                  About Route 53 Clone
                </button>
              </div>
            )}
          </div>

          {/* Global Region Selector */}
          <div ref={regionRef} className="relative">
            <button
              type="button"
              onClick={() => setRegionOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-[2px] px-2 py-1 text-xs font-medium text-white hover:bg-[#314054]"
            >
              <span>Global</span>
              <ChevronDown className="h-3 w-3 opacity-80" />
            </button>
            {regionOpen && (
              <div className="absolute right-0 top-9 z-50 w-64 rounded-[2px] border border-[#3a4758] bg-[#232f3e] p-3 shadow-awsDropdown text-xs text-gray-200">
                <p className="font-bold text-white">Route 53 does not require region selection</p>
                <p className="mt-1 text-[11px] leading-relaxed text-gray-300">
                  Route 53 is a global DNS service. Private hosted zones support regional
                  Amazon VPC associations.
                </p>
              </div>
            )}
          </div>

          {/* Account / Profile Dropdown */}
          <div ref={accountRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[2px] px-2 py-1 text-xs font-medium text-white hover:bg-[#314054]"
            >
              <span className="max-w-[130px] truncate font-semibold">
                {user.username}
              </span>
              <span className="hidden md:inline text-gray-300">
                @ {formatAccountId(user.account_id)}
              </span>
              <ChevronDown className="h-3 w-3 opacity-80" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 top-9 z-50 w-72 rounded-[2px] border border-[#3a4758] bg-[#232f3e] p-3 shadow-awsDropdown text-xs text-gray-200">
                <div className="flex items-center justify-between border-b border-[#3a4758] pb-2">
                  <div>
                    <p className="text-[11px] text-gray-400">Account ID</p>
                    <p className="font-mono font-bold text-white">
                      {formatAccountId(user.account_id)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={copyAccountId}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#5f6b7a] px-2 py-1 text-[11px] hover:bg-[#314054]"
                  >
                    {copiedId ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Copy
                  </button>
                </div>

                <div className="py-2.5 space-y-1 border-b border-[#3a4758]">
                  <p className="font-bold text-white">{user.full_name}</p>
                  <p className="text-[11px] text-gray-300">{user.email}</p>
                  <p className="inline-block rounded-[2px] bg-[#161e29] px-1.5 py-0.5 text-[10px] font-mono text-[#539fe5]">
                    IAM Role: {user.iam_role}
                  </p>
                </div>

                <div className="pt-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className="inline-flex items-center gap-1 text-[11px] text-gray-200 hover:text-white hover:underline"
                  >
                    {darkMode ? (
                      <>
                        <Sun className="h-3 w-3 text-[#ec7211]" /> Light mode
                      </>
                    ) : (
                      <>
                        <Moon className="h-3 w-3" /> Dark mode
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      logout();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#ec7211] px-3 py-1 text-xs font-bold text-white hover:bg-[#eb5f07]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Console Body: White Sidebar + Light Gray Main Workspace */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop White Vertical Sidebar */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 border-r border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] transition-all duration-150 ${
            sidebarOpen ? "w-[228px]" : "w-10"
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] px-4 py-3">
            {sidebarOpen && (
              <Link
                href="/hosted-zones"
                className="font-bold text-[17px] text-[#16191f] dark:text-white tracking-tight"
              >
                Route 53
              </Link>
            )}
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#f2f3f3] dark:hover:bg-[#233245] dark:text-gray-300"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>

          {sidebarOpen && renderSidebarLinks(false)}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 flex w-64 flex-col bg-white dark:bg-[#192534] border-r border-[#d5dbdb] dark:border-[#354150]">
              <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] px-4 py-3">
                <span className="font-bold text-[17px] text-[#16191f] dark:text-white">
                  Route 53
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-[2px] p-1 text-[#545b64]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderSidebarLinks(true)}
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* Breadcrumbs */}
          <div className="bg-[#f2f3f3] dark:bg-[#0f1b2a] px-5 pt-3 pb-1">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={idx}>
                    {idx > 0 && (
                      <ChevronRight className="h-3.5 w-3.5 text-[#545b64] dark:text-[#8d99a8]" />
                    )}
                    {crumb.href && !isLast ? (
                      <Link
                        href={crumb.href}
                        className="font-medium text-[#0073bb] dark:text-[#539fe5] hover:underline"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="font-semibold text-[#545b64] dark:text-[#d1d5db]">
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          {/* Page Content */}
          <main className="flex-1 px-5 pb-6 pt-1">{children}</main>
        </div>
      </div>

      {/* AWS Bottom Dark Console Footer */}
      <footer className="flex h-7 w-full items-center justify-between bg-[#232f3e] px-4 text-[11px] text-gray-300 border-t border-[#161e29]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() =>
              addToast({
                variant: "info",
                title: "Console Feedback",
                description: "AWS Route 53 Clone — FastAPI + SQLite persistent backend.",
              })
            }
            className="hover:text-white"
          >
            Feedback
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="hidden sm:inline hover:text-white"
          >
            Unified Settings ({darkMode ? "Dark" : "Light"} Theme)
          </button>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden md:inline text-gray-400">
            © 2026 AWS Route 53 Clone
          </span>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="inline-flex items-center gap-1 hover:text-white"
          >
            <Keyboard className="h-3 w-3" />
            <span>Shortcuts (?)</span>
          </button>
        </div>
      </footer>

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] shadow-awsDropdown">
            <div className="flex items-center justify-between border-b border-[#eaeded] dark:border-[#354150] px-5 py-3">
              <h3 className="text-sm font-bold text-[#16191f] dark:text-white">
                Console Keyboard Shortcuts
              </h3>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="rounded-[2px] p-1 text-[#545b64] hover:bg-[#f2f3f3] dark:hover:bg-[#233245]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="divide-y divide-[#eaeded] dark:divide-[#354150] px-5 py-2 text-xs">
              {[
                { key: "Alt + S", desc: "Focus top global search bar" },
                { key: "Alt + N", desc: "Open Create hosted zone" },
                { key: "?", desc: "Toggle keyboard shortcuts" },
                { key: "Esc", desc: "Close open dialogs or side panels" },
              ].map((row) => (
                <div key={row.key} className="flex items-center justify-between py-2.5">
                  <span className="text-[#545b64] dark:text-[#d1d5db]">{row.desc}</span>
                  <kbd className="rounded-[2px] border border-[#d5dbdb] dark:border-[#4b5868] bg-[#f2f3f3] dark:bg-[#0f1b2a] px-2 py-0.5 font-mono text-[11px] font-semibold">
                    {row.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
