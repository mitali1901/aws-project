"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

interface ToastContextValue {
  addToast: (toast: Omit<ToastItem, "id">) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; icon: React.ReactNode }
> = {
  success: {
    container: "bg-[#037f0c] border-[#037f0c] text-white",
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />,
  },
  error: {
    container: "bg-[#d91515] border-[#d91515] text-white",
    icon: <AlertCircle className="h-4 w-4 shrink-0 text-white" />,
  },
  warning: {
    container: "bg-[#8d6605] border-[#8d6605] text-white",
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-white" />,
  },
  info: {
    container: "bg-[#0972d3] border-[#0972d3] text-white",
    icon: <Info className="h-4 w-4 shrink-0 text-white" />,
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        removeToast(id);
      }, 5000);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-14 right-4 z-50 flex w-full max-w-md flex-col gap-2 pointer-events-none"
        >
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant];
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 shadow-awsDropdown ${style.container}`}
              >
                <div className="mt-0.5">{style.icon}</div>
                <div className="min-w-0 flex-1 text-xs leading-relaxed">
                  <p className="font-semibold">{toast.title}</p>
                  {toast.description && (
                    <p className="mt-0.5 text-white/90 break-words">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="rounded p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside a ToastProvider.");
  }
  return ctx;
}
