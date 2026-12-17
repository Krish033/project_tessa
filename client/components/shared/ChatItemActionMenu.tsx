"use client";

import React, { useState, useRef, useEffect } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MoreHorizontalIcon,
  PinIcon,
  PencilEdit02Icon,
  Folder01Icon,
  Delete02Icon,
  ChevronRightIcon,
} from "@hugeicons/core-free-icons";
import { ProjectItem } from "@/lib/api";

interface ChatItemActionMenuProps {
  chatId: string;
  chatTitle: string;
  isPinned: boolean;
  currentProjectId?: string | null;
  projects: ProjectItem[];
  onPinToggle: (chatId: string, currentPinned: boolean) => void;
  onRename: (chatId: string, currentTitle: string) => void;
  onAddToProject: (chatId: string, projectId: string | null) => void;
  onDelete: (chatId: string, title: string) => void;
}

export default function ChatItemActionMenu({
  chatId,
  chatTitle,
  isPinned,
  currentProjectId,
  projects,
  onPinToggle,
  onRename,
  onAddToProject,
  onDelete,
}: ChatItemActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isProjectSubmenuOpen, setIsProjectSubmenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Compute position relative to viewport when opened
  const handleOpenMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isOpen) {
      setIsOpen(false);
      setIsProjectSubmenuOpen(false);
      return;
    }

    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      // Position menu to the right of the button, or slightly below if tight
      const top = Math.min(rect.top - 10, window.innerHeight - 240);
      const left = rect.right + 6;
      setMenuPosition({ top: Math.max(10, top), left });
    }
    setIsOpen(true);
    setIsProjectSubmenuOpen(false);
  };

  // Close on outside click or escape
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
        setIsProjectSubmenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setIsProjectSubmenuOpen(false);
      } else if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        onPinToggle(chatId, isPinned);
        setIsOpen(false);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        onRename(chatId, chatTitle);
        setIsOpen(false);
      } else if (e.key === "d" || e.key === "D") {
        e.preventDefault();
        onDelete(chatId, chatTitle);
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, chatId, isPinned, chatTitle, onPinToggle, onRename, onDelete]);

  return (
    <>
      {/* Three dots button - visible on parent row hover or when open */}
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpenMenu}
        title="More actions"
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
          className="w-[190px] bg-[#242424] text-[#ececec] rounded-2xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.85)] border border-[#353535] animate-in fade-in zoom-in-95 duration-100 font-mono text-[13px] select-none"
        >
          {/* Pin */}
          <button
            type="button"
            onClick={() => {
              onPinToggle(chatId, isPinned);
              setIsOpen(false);
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#323232] text-left transition-colors cursor-pointer group"
          >
            <span className="text-[#ececec] group-hover:text-white">
              {isPinned ? "Unpin" : "Pin"}
            </span>
            <span className="text-[#777777] text-[12px] font-mono group-hover:text-[#a0a0a0]">
              P
            </span>
          </button>

          {/* Rename */}
          <button
            type="button"
            onClick={() => {
              onRename(chatId, chatTitle);
              setIsOpen(false);
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#323232] text-left transition-colors cursor-pointer group"
          >
            <span className="text-[#ececec] group-hover:text-white">Rename</span>
            <span className="text-[#777777] text-[12px] font-mono group-hover:text-[#a0a0a0]">
              R
            </span>
          </button>

          {/* Add to project (with flyout submenu) */}
          <div
            className="relative"
            onMouseEnter={() => setIsProjectSubmenuOpen(true)}
            onMouseLeave={() => setIsProjectSubmenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setIsProjectSubmenuOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#323232] text-left transition-colors cursor-pointer group"
            >
              <span className="text-[#ececec] group-hover:text-white truncate pr-1">
                {currentProjectId ? "Move to project" : "Add to project"}
              </span>
              <HugeiconsIcon
                icon={ChevronRightIcon}
                size={14}
                strokeWidth={2}
                className="text-[#777777] group-hover:text-white shrink-0"
              />
            </button>

            {/* Submenu of projects */}
            {isProjectSubmenuOpen && (
              <div
                style={{
                  position: "absolute",
                  left: "100%",
                  top: "-6px",
                  marginLeft: "4px",
                }}
                className="w-[200px] max-h-[260px] overflow-y-auto bg-[#262626] text-[#ececec] rounded-2xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.9)] border border-[#383838] animate-in fade-in zoom-in-95 duration-100 z-50 font-mono text-[12.5px]"
              >
                {/* Remove from project option if already in a project */}
                {currentProjectId && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddToProject(chatId, null);
                      setIsOpen(false);
                      setIsProjectSubmenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#343434] text-left text-[#f87171] transition-colors cursor-pointer mb-1 border-b border-[#333333]"
                  >
                    <span>Remove from project</span>
                  </button>
                )}

                {projects.length === 0 ? (
                  <div className="px-3 py-2 text-[11.5px] text-[#777777]">
                    No projects available
                  </div>
                ) : (
                  projects.map((proj) => {
                    const isCurrent = proj.id === currentProjectId;
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          onAddToProject(chatId, proj.id);
                          setIsOpen(false);
                          setIsProjectSubmenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? "bg-[#333333] text-white font-medium"
                            : "hover:bg-[#343434] text-[#d6d6d6] hover:text-white"
                        }`}
                      >
                        <span className="truncate">{proj.name}</span>
                        {isCurrent && (
                          <span className="text-[10px] text-[#60a5fa] shrink-0 ml-1">
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Move to group placeholder */}
          <button
            type="button"
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#323232] text-left transition-colors cursor-pointer group text-[#888888] hover:text-[#cccccc]"
          >
            <span>Move to group</span>
            <HugeiconsIcon
              icon={ChevronRightIcon}
              size={14}
              strokeWidth={2}
              className="text-[#666666] group-hover:text-[#a0a0a0] shrink-0"
            />
          </button>

          {/* Divider */}
          <div className="h-[1px] bg-[#333333] my-1 mx-1" />

          {/* Delete */}
          <button
            type="button"
            onClick={() => {
              onDelete(chatId, chatTitle);
              setIsOpen(false);
            }}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#322323] text-left transition-colors cursor-pointer group"
          >
            <span className="text-[#f87171] group-hover:text-[#ff5555]">
              Delete
            </span>
            <span className="text-[#a05050] text-[12px] font-mono group-hover:text-[#f87171]">
              D
            </span>
          </button>
        </div>
      )}
    </>
  );
}
