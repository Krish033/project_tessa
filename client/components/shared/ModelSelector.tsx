"use client";

import React, { useState, useRef, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, CheckmarkBadge01Icon } from "@hugeicons/core-free-icons";
import { useLLMs } from "@/lib/hooks";

interface ModelSelectorProps {
  selectedModelName?: string;
  onSelect?: (modelName: string) => void;
}

export default function ModelSelector({
  selectedModelName,
  onSelect,
}: ModelSelectorProps) {
  const { data: llms = [], isLoading } = useLLMs();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Default to first configured LLM, or fallback
  const currentModel =
    llms.find((m) => m.name === selectedModelName || m.model_name === selectedModelName) ||
    llms.find((m) => m.is_default) ||
    llms[0];

  const displayName = currentModel?.name || selectedModelName || "Sonnet 3.5";
  const displaySub = currentModel ? currentModel.provider : "Medium";

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[#282828] hover:text-white transition-colors text-[12px] cursor-pointer"
        title="Select Model"
      >
        <span className="font-medium text-[#cccccc] truncate max-w-[130px]">
          {displayName}
        </span>
        <span className="text-[#777777] text-[11px] capitalize">{displaySub}</span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={11}
          strokeWidth={2.5}
          className={`text-[#777777] transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 bottom-full mb-1.5 w-60 bg-[#1e1e1e] border border-[#333333] rounded-xl shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 font-mono text-[12px]">
          <div className="px-3 py-1.5 text-[11px] font-semibold text-[#888888] uppercase tracking-wider border-b border-[#2a2a2a]">
            Models
          </div>
          {isLoading ? (
            <div className="px-3 py-3 text-center text-[#777777]">Loading models...</div>
          ) : llms.length === 0 ? (
            <div className="px-3 py-3 text-[#888888] text-center">
              No models configured. Add in Settings &gt; LLMs.
            </div>
          ) : (
            llms.map((llm) => {
              const isSelected =
                (currentModel && currentModel.id === llm.id) ||
                selectedModelName === llm.name;
              return (
                <button
                  key={llm.id}
                  type="button"
                  onClick={() => {
                    onSelect?.(llm.name);
                    setIsOpen(false);
                  }}
                  className={`w-full px-3 py-2 flex items-center justify-between text-left hover:bg-[#2c2c2c] transition-colors cursor-pointer ${
                    isSelected ? "text-white bg-[#252525]" : "text-[#d0d0d0]"
                  }`}
                >
                  <div className="truncate pr-2">
                    <div className="font-medium text-[#f0f0f0] truncate">{llm.name}</div>
                    <div className="text-[10.5px] text-[#7a7a7a] truncate">
                      {llm.model_name} • {llm.provider}
                    </div>
                  </div>
                  {isSelected && (
                    <HugeiconsIcon
                      icon={CheckmarkBadge01Icon}
                      size={14}
                      className="text-[#3b82f6] shrink-0"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
