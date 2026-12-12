import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/hooks/useAuth";
import { ToastProvider } from "@/hooks/useToast";
import { ThemeProvider } from "@/hooks/useTheme";

export const metadata: Metadata = {
  title: "AWS Route 53 Management Console Clone",
  description:
    "Full-stack AWS Route 53 console clone for managing Hosted Zones and DNS Records.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[#f2f3f3] text-[#000716] dark:bg-[#0f1b2a] dark:text-[#e5e7eb]">
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
