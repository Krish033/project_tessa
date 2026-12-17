"use client";

import React, { useState, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";

interface RenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (newTitle: string) => void;
  currentTitle: string;
  title?: string;
  isLoading?: boolean;
}

export default function RenameModal({
  isOpen,
  onClose,
  onSave,
  currentTitle,
  title = "Rename Chat",
  isLoading = false,
}: RenameModalProps) {
  const [val, setVal] = useState(currentTitle);

  useEffect(() => {
    setVal(currentTitle);
  }, [currentTitle, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!val.trim()) return;
    onSave(val.trim());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px] animate-in fade-in duration-150 select-none font-mono"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[460px] bg-[#222222] text-[#ececec] rounded-2xl p-6 shadow-[0_24px_60px_rgba(0,0,0,0.9)] border border-[#353535] flex flex-col space-y-4 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-1">
          <h3 className="text-[16px] font-semibold text-white tracking-tight">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#888888] hover:text-white rounded-lg hover:bg-[#2d2d2d] transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[#b0b0b0]">
              Title
            </label>
            <input
              type="text"
              autoFocus
              value={val}
              onChange={(e) => setVal(e.target.value)}
              className="w-full bg-[#181818] border border-[#383838] focus:border-[#60a5fa] rounded-xl px-3.5 py-2.5 text-[14px] text-white outline-none font-mono transition-colors"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl text-[12.5px] text-[#b0b0b0] hover:text-white hover:bg-[#2e2e2e] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || !val.trim()}
              className="px-4 py-2 rounded-xl bg-white hover:bg-[#eaeaea] text-black text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {isLoading ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
