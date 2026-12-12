import { z } from "zod";
import { DNSRecordType, RoutingPolicy, StructuredValueMap } from "@/types/route53";

const domainRegex =
  /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}\.?$/;

const hostnameRegex =
  /^(?:\*\.)?(?:[a-zA-Z0-9_](?:[a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?)(?:\.[a-zA-Z0-9_](?:[a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?)*\.?$/;

const ipv4Regex =
  /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

const ipv6Regex =
  /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|::1)$/;

const vpcIdRegex = /^vpc-[a-f0-9]{8,17}$/i;

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username or email is required."),
  password: z.string().min(1, "Password is required."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const hostedZoneSchema = z
  .object({
    domain_name: z
      .string()
      .trim()
      .min(3, "Domain name is required.")
      .max(253, "Domain name cannot exceed 253 characters.")
      .refine((val) => domainRegex.test(val.replace(/\.$/, "")), {
        message: "Enter a valid domain name (e.g., example.com).",
      }),
    description: z
      .string()
      .max(500, "Description cannot exceed 500 characters.")
      .optional()
      .default(""),
    zone_type: z.enum(["Public", "Private"]),
    vpc_id: z.string().optional().default(""),
    vpc_region: z.string().optional().default("us-east-1"),
  })
  .superRefine((data, ctx) => {
    if (data.zone_type === "Private" && data.vpc_id && data.vpc_id.trim() !== "") {
      if (!vpcIdRegex.test(data.vpc_id.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["vpc_id"],
          message: "VPC ID must match AWS format (e.g., vpc-0a1b2c3d4e5f67890).",
        });
      }
    }
  });

export type HostedZoneFormValues = z.infer<typeof hostedZoneSchema>;

export interface RecordFormValues {
  record_name: string;
  record_type: DNSRecordType;
  ttl: number;
  routing_policy: RoutingPolicy;
  ipv4?: string;
  ipv6?: string;
  target_domain?: string;
  text_value?: string;
  priority?: number;
  mail_server?: string;
  name_server?: string;
  service?: string;
  protocol?: string;
  weight?: number;
  port?: number;
  target?: string;
  flags?: number;
  tag?: "issue" | "issuewild" | "iodef";
  value?: string;
}

export const recordFormSchema = z
  .object({
    record_name: z.string().trim().max(253).optional().default(""),
    record_type: z.enum([
      "A",
      "AAAA",
      "CNAME",
      "TXT",
      "MX",
      "NS",
      "PTR",
      "SRV",
      "CAA",
    ]),
    ttl: z.coerce
      .number({ invalid_type_error: "TTL must be a number." })
      .int("TTL must be an integer.")
      .min(0, "TTL must be 0 or greater.")
      .max(2147483647, "TTL is too large."),
    routing_policy: z.enum([
      "Simple",
      "Weighted",
      "Latency",
      "Failover",
      "Geolocation",
      "Multivalue answer",
    ]),
    ipv4: z.string().optional().default(""),
    ipv6: z.string().optional().default(""),
    target_domain: z.string().optional().default(""),
    text_value: z.string().optional().default(""),
    priority: z.coerce.number().optional(),
    mail_server: z.string().optional().default(""),
    name_server: z.string().optional().default(""),
    service: z.string().optional().default(""),
    protocol: z.string().optional().default("_tcp"),
    weight: z.coerce.number().optional(),
    port: z.coerce.number().optional(),
    target: z.string().optional().default(""),
    flags: z.coerce.number().optional(),
    tag: z.enum(["issue", "issuewild", "iodef"]).optional().default("issue"),
    value: z.string().optional().default(""),
  })
  .superRefine((data, ctx) => {
    const rtype = data.record_type;

    if (rtype === "A") {
      if (!ipv4Regex.test((data.ipv4 || "").trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ipv4"],
          message: "Enter a valid IPv4 address (e.g., 192.0.2.44).",
        });
      }
    } else if (rtype === "AAAA") {
      if (!ipv6Regex.test((data.ipv6 || "").trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ipv6"],
          message: "Enter a valid IPv6 address (e.g., 2001:db8::1).",
        });
      }
    } else if (rtype === "CNAME" || rtype === "PTR") {
      const target = (data.target_domain || "").trim();
      if (!target || !hostnameRegex.test(target) || ipv4Regex.test(target)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["target_domain"],
          message: "Enter a valid target domain hostname (e.g., cdn.example.com).",
        });
      }
    } else if (rtype === "TXT") {
      if (!(data.text_value || "").trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["text_value"],
          message: "Text value cannot be empty.",
        });
      }
    } else if (rtype === "MX") {
      if (
        data.priority === undefined ||
        Number.isNaN(data.priority) ||
        data.priority < 0 ||
        data.priority > 65535
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["priority"],
          message: "Priority must be between 0 and 65535.",
        });
      }
      const mail = (data.mail_server || "").trim();
      if (!mail || !hostnameRegex.test(mail) || ipv4Regex.test(mail)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mail_server"],
          message: "Enter a valid mail server hostname (e.g., mail.example.com).",
        });
      }
    } else if (rtype === "NS") {
      const ns = (data.name_server || "").trim();
      if (!ns || !hostnameRegex.test(ns) || ipv4Regex.test(ns)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["name_server"],
          message: "Enter a valid name server hostname (e.g., ns-1024.awsdns-00.org).",
        });
      }
    } else if (rtype === "SRV") {
      const svc = (data.service || "").trim();
      if (!svc || !/^_?[a-zA-Z0-9-]+$/.test(svc)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["service"],
          message: "Enter a valid service name (e.g., _sip).",
        });
      }
      const proto = (data.protocol || "").trim();
      if (!proto || !/^_?[a-zA-Z0-9-]+$/.test(proto)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["protocol"],
          message: "Enter a valid protocol (e.g., _tcp or _udp).",
        });
      }
      if (
        data.priority === undefined ||
        Number.isNaN(data.priority) ||
        data.priority < 0 ||
        data.priority > 65535
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["priority"],
          message: "Priority must be between 0 and 65535.",
        });
      }
      if (
        data.weight === undefined ||
        Number.isNaN(data.weight) ||
        data.weight < 0 ||
        data.weight > 65535
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["weight"],
          message: "Weight must be between 0 and 65535.",
        });
      }
      if (
        data.port === undefined ||
        Number.isNaN(data.port) ||
        data.port < 1 ||
        data.port > 65535
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["port"],
          message: "Port must be between 1 and 65535.",
        });
      }
      const tgt = (data.target || "").trim();
      if (!tgt || !hostnameRegex.test(tgt) || ipv4Regex.test(tgt)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["target"],
          message: "Enter a valid target hostname (e.g., sipserver.example.com).",
        });
      }
    } else if (rtype === "CAA") {
      if (
        data.flags === undefined ||
        Number.isNaN(data.flags) ||
        data.flags < 0 ||
        data.flags > 255
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["flags"],
          message: "Flags must be an integer between 0 and 255.",
        });
      }
      if (!(data.value || "").trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["value"],
          message: "CAA value is required (e.g., letsencrypt.org).",
        });
      }
    }
  });

export function buildStructuredValue(values: RecordFormValues): StructuredValueMap {
  switch (values.record_type) {
    case "A":
      return { ipv4: (values.ipv4 || "").trim() };
    case "AAAA":
      return { ipv6: (values.ipv6 || "").trim() };
    case "CNAME":
      return { target_domain: (values.target_domain || "").trim() };
    case "TXT":
      return { text_value: (values.text_value || "").trim() };
    case "MX":
      return {
        priority: Number(values.priority ?? 10),
        mail_server: (values.mail_server || "").trim(),
      };
    case "NS":
      return { name_server: (values.name_server || "").trim() };
    case "PTR":
      return { target_domain: (values.target_domain || "").trim() };
    case "SRV":
      return {
        service: (values.service || "").trim(),
        protocol: (values.protocol || "_tcp").trim(),
        priority: Number(values.priority ?? 10),
        weight: Number(values.weight ?? 60),
        port: Number(values.port ?? 443),
        target: (values.target || "").trim(),
      };
    case "CAA":
      return {
        flags: Number(values.flags ?? 0),
        tag: values.tag || "issue",
        value: (values.value || "").trim(),
      };
  }
}
