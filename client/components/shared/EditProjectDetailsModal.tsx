"use client";

import React, { useState, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";

interface EditProjectDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { name: string; description: string }) => void;
  initialName: string;
  initialDescription?: string | null;
  isLoading?: boolean;
}

export default function EditProjectDetailsModal({
  isOpen,
  onClose,
  onSave,
  initialName,
  initialDescription,
  isLoading = false,
}: EditProjectDetailsModalProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription || "");

  useEffect(() => {
    setName(initialName);
    setDescription(initialDescription || "");
  }, [initialName, initialDescription, isOpen]);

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
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      description: description.trim(),
    });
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
      <div className="relative w-full max-w-[500px] bg-[#222222] text-[#ececec] rounded-2xl p-6 shadow-[0_24px_60px_rgba(0,0,0,0.9)] border border-[#353535] flex flex-col space-y-4 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-1">
          <h3 className="text-[16px] font-semibold text-white tracking-tight">
            Edit details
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
          {/* Name Field */}
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#cccccc]">
              Name
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Project name"
              className="w-full bg-[#1b1b1b] border border-[#383838] focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6] rounded-xl px-3.5 py-2.5 text-[14px] text-white outline-none font-mono transition-colors"
            />
          </div>

          {/* Description Field */}
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#cccccc]">
              Description
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add project description..."
              className="w-full bg-[#2a2a2a] border border-[#383838] focus:border-[#3b82f6] focus:ring-1 focus:ring-[#3b82f6] rounded-xl px-3.5 py-2.5 text-[14px] text-white outline-none font-mono resize-none transition-colors"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl text-[13px] text-[#b0b0b0] hover:text-white hover:bg-[#2e2e2e] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || !name.trim()}
              className="px-4 py-2 rounded-xl bg-white hover:bg-[#eaeaea] text-black text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {isLoading ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
