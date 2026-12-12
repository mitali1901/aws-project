"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { extractApiError } from "@/services/api";
import { LoginFormValues, loginSchema } from "@/utils/recordSchemas";
import { AwsButton } from "@/components/ui/AwsButton";

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    try {
      await login(values.username, values.password);
      addToast({
        variant: "success",
        title: "Signed in to AWS Route 53",
        description: "Session verified by FastAPI backend.",
      });
    } catch (error) {
      const msg = extractApiError(error, "Invalid credentials.");
      setAuthError(msg);
      addToast({
        variant: "error",
        title: "Authentication failed",
        description: msg,
      });
    }
  };

  const fillDemoCredentials = () => {
    setValue("username", "admin");
    setValue("password", "Route53@Demo2026");
    setAuthError(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f3f3] dark:bg-[#0f1b2a] text-[#16191f] dark:text-[#e5e7eb]">
      {/* AWS Top Bar (#232f3e) */}
      <header className="flex h-10 items-center justify-between bg-[#232f3e] px-5 text-white border-b border-[#161e29]">
        <div className="flex items-center gap-3">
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
          <span className="text-xs font-semibold text-gray-200">
            Management Console • Route 53
          </span>
        </div>
        <span className="text-[11px] text-gray-300">Global DNS Administration</span>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="grid w-full max-w-4xl grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* Left Sign-in Panel */}
          <div className="md:col-span-7 rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] p-6 shadow-awsCard">
            <div className="border-b border-[#eaeded] dark:border-[#354150] pb-4">
              <h1 className="text-xl font-bold text-[#16191f] dark:text-white">
                Sign in as IAM user
              </h1>
              <p className="mt-1 text-xs text-[#545b64] dark:text-[#8d99a8]">
                Account ID: <span className="font-mono font-semibold">4829-1038-4712</span>{" "}
                (Mocked IAM)
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="mt-4 rounded-[2px] border border-[#d13212] bg-[#fdf3f3] dark:bg-[#2a1215] px-3 py-2 text-xs text-[#842029] dark:text-[#fca5a5]"
              >
                <span className="font-bold">There was an error: </span>
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-bold text-[#16191f] dark:text-white"
                >
                  IAM user name or email
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="admin or admin@route53.local"
                  {...register("username")}
                  className="mt-1 w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                />
                {errors.username && (
                  <p className="mt-1 text-xs text-[#d13212]">
                    {errors.username.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-[#16191f] dark:text-white"
                >
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter IAM password"
                    {...register("password")}
                    className="w-full rounded-[2px] border border-[#aab7b8] dark:border-[#4b5868] bg-white dark:bg-[#0f1b2a] px-3 py-1.5 pr-9 text-sm text-[#16191f] dark:text-white focus:border-[#0073bb] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-2 text-[#545b64] hover:text-[#16191f] dark:hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-[#d13212]">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="pt-1">
                <AwsButton
                  type="submit"
                  variant="primary"
                  loading={isSubmitting}
                  className="w-full py-2 text-sm"
                  icon={<Lock className="h-3.5 w-3.5" />}
                >
                  Sign in
                </AwsButton>
              </div>
            </form>

            {/* Demo Credentials Helper */}
            <div className="mt-5 rounded-[2px] border border-[#0073bb]/40 bg-[#f1faff] dark:bg-[#162536] p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[#0073bb] dark:text-[#539fe5]">
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Evaluation Demo Credentials</span>
                </div>
                <AwsButton
                  variant="secondary"
                  size="sm"
                  onClick={fillDemoCredentials}
                >
                  Auto-fill
                </AwsButton>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] text-[#16191f] dark:text-[#d1d5db]">
                <div>
                  <span className="text-[#545b64] dark:text-[#8d99a8]">User:</span>{" "}
                  admin
                </div>
                <div>
                  <span className="text-[#545b64] dark:text-[#8d99a8]">Pass:</span>{" "}
                  Route53@Demo2026
                </div>
              </div>
            </div>
          </div>

          {/* Right Info Box */}
          <div className="md:col-span-5 rounded-[2px] border border-[#d5dbdb] dark:border-[#354150] bg-white dark:bg-[#192534] p-5 shadow-awsCard">
            <div className="flex items-center gap-2 text-sm font-bold text-[#16191f] dark:text-white border-b border-[#eaeded] dark:border-[#354150] pb-3">
              <ShieldCheck className="h-4 w-4 text-[#ec7211]" />
              <span>Amazon Route 53 Console</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#545b64] dark:text-[#b6c0cd]">
              Manage public and private hosted zones and configure DNS resource records
              across all 9 supported types (A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA).
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-[#545b64] dark:text-[#b6c0cd]">
              <li>• FastAPI session verification persisted in SQLite</li>
              <li>• Complete Hosted Zones &amp; DNS Records CRUD</li>
              <li>• Real backend search, filtering, pagination &amp; BIND import/export</li>
            </ul>
          </div>
        </div>
      </main>

      <footer className="flex h-7 w-full items-center justify-between bg-[#232f3e] px-5 text-[11px] text-gray-300 border-t border-[#161e29]">
        <span>AWS Route 53 Clone</span>
        <span>© 2026 AWS Route 53 Management Console Clone</span>
      </footer>
    </div>
  );
}
