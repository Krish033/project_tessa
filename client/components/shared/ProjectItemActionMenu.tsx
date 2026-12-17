"use client";

import React, { useState, useRef, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";

interface ProjectItemActionMenuProps {
  projectId: string;
  projectName: string;
  projectDescription?: string | null;
  isPinned: boolean;
  isArchived: boolean;
  onPinToggle: (projectId: string, currentPinned: boolean) => void;
  onEditDetails: (projectId: string, name: string, description?: string | null) => void;
  onArchiveToggle: (projectId: string, currentArchived: boolean) => void;
  onDelete: (projectId: string, name: string) => void;
}

export default function ProjectItemActionMenu({
  projectId,
  projectName,
  projectDescription,
  isPinned,
  isArchived,
  onPinToggle,
  onEditDetails,
  onArchiveToggle,
  onDelete,
}: ProjectItemActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleOpenMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isOpen) {
      setIsOpen(false);
      return;
    }

    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const top = Math.min(rect.top - 10, window.innerHeight - 200);
      const left = rect.right + 6;
      setMenuPosition({ top: Math.max(10, top), left });
    }
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      {/* Three dots button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpenMenu}
        title="Project options"
        className={`p-1 rounded-md text-[#999999] hover:text-white hover:bg-[#343434] transition-all cursor-pointer shrink-0 z-10 ${
          isOpen ? "opacity-100 bg-[#343434] text-white" : "opacity-0 group-hover:opacity-100"
        }`}
      >
        <HugeiconsIcon icon={MoreHorizontalIcon} size={15} strokeWidth={2} />
      </button>

      {/* Floating Menu Portal */}
      {isOpen && (
        <div
          ref={menuRef}
          style={{
            position: "fixed",
            top: `${menuPosition.top}px`,
            left: `${menuPosition.left}px`,
            zIndex: 9999,
          }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="w-[170px] bg-[#242424] text-[#ececec] rounded-2xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.85)] border border-[#353535] animate-in fade-in zoom-in-95 duration-100 font-mono text-[13.5px] select-none"
        >
          {/* Unpin / Pin */}
          <button
            type="button"
            onClick={() => {
              onPinToggle(projectId, isPinned);
              setIsOpen(false);
            }}
            className="w-full flex items-center px-3 py-2 rounded-xl hover:bg-[#323232] text-left transition-colors cursor-pointer text-[#ececec] hover:text-white font-medium"
          >
            {isPinned ? "Unpin" : "Pin"}
          </button>

          {/* Edit details */}
          <button
            type="button"
            onClick={() => {
              onEditDetails(projectId, projectName, projectDescription);
              setIsOpen(false);
            }}
            className="w-full flex items-center px-3 py-2 rounded-xl hover:bg-[#323232] text-left transition-colors cursor-pointer text-[#ececec] hover:text-white font-medium"
          >
            Edit details
          </button>

          {/* Archive / Unarchive */}
          <button
            type="button"
            onClick={() => {
              onArchiveToggle(projectId, isArchived);
              setIsOpen(false);
            }}
            className="w-full flex items-center px-3 py-2 rounded-xl hover:bg-[#323232] text-left transition-colors cursor-pointer text-[#ececec] hover:text-white font-medium"
          >
            {isArchived ? "Unarchive" : "Archive"}
          </button>

          {/* Divider */}
          <div className="h-[1px] bg-[#333333] my-1 mx-1" />

          {/* Delete */}
          <button
            type="button"
            onClick={() => {
              onDelete(projectId, projectName);
              setIsOpen(false);
            }}
            className="w-full flex items-center px-3 py-2 rounded-xl hover:bg-[#322323] text-left transition-colors cursor-pointer text-[#f87171] hover:text-[#ff5555] font-medium"
          >
            Delete
          </button>
        </div>
      )}
    </>
  );
}
