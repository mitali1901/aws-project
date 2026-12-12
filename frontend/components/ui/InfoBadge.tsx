"use client";

import React, { useState, useRef, useEffect } from "react";

interface InfoBadgeProps {
  title: string;
  description: string;
}

export function InfoBadge({ title, description }: InfoBadgeProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-[11px] font-bold text-[#0073bb] dark:text-[#539fe5] hover:underline focus:outline-none"
        aria-label={`Info: ${title}`}
      >
        Info
      </button>
      {open && (
        <div className="absolute left-0 top-5 z-40 w-72 rounded-[2px] border border-[#aab7b8] dark:border-[#354150] bg-white dark:bg-[#192534] p-3 text-xs text-[#16191f] dark:text-[#e5e7eb] shadow-awsDropdown">
          <p className="font-bold text-[#16191f] dark:text-white">{title}</p>
          <p className="mt-1 leading-relaxed text-[#545b64] dark:text-[#b6c0cd]">
            {description}
          </p>
        </div>
      )}
    </div>
  );
}
