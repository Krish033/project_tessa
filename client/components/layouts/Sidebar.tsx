"use client";

import React, { useState } from "react";
import Image from "next/image";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  Search01Icon,
  Folder01Icon,
  ChevronDownIcon,
  SidebarLeft01Icon,
  ListFilterIcon,
  ArrowDown01Icon,
} from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import SearchModal from "@/components/shared/Modal";
import ProfileDropdown from "@/components/shared/ProfileDropdown";
import CreateProjectModal from "@/components/shared/CreateProjectModal";
import SettingsModal from "@/components/shared/SettingsModal";
import ChatItemActionMenu from "@/components/shared/ChatItemActionMenu";
import ProjectItemActionMenu from "@/components/shared/ProjectItemActionMenu";
import EditProjectDetailsModal from "@/components/shared/EditProjectDetailsModal";
import RenameModal from "@/components/shared/RenameModal";
import ConfirmModal from "@/components/shared/ConfirmModal";
import {
  useProjects,
  useChats,
  useCreateProject,
  useUpdateProject,
  useDeleteProject,
  useUpdateChat,
  useDeleteChat,
} from "@/lib/hooks";
import { ProjectItem, ChatItem } from "@/lib/api";

interface SidebarProps {
  initialProjects?: ProjectItem[];
  initialChats?: ChatItem[];
}

export default function Sidebar({ initialProjects, initialChats }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pinnedOpen, setPinnedOpen] = useState(true);
  const [projectsOpen, setProjectsOpen] = useState<Record<string, boolean>>({});
  const [chatsOpen, setChatsOpen] = useState(true);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState("account");

  // React Query fetching with initialData from server cache
  const { data: projects = [] } = useProjects(initialProjects);
  const { data: allChats = [] } = useChats(undefined, initialChats);
  const createProjectMutation = useCreateProject();
  const updateChatMutation = useUpdateChat();
  const deleteChatMutation = useDeleteChat();
  const updateProjectMutation = useUpdateProject();
  const deleteProjectMutation = useDeleteProject();

  // Modals state for Rename, Edit Project, and Confirm Deletions
  const [renameChatModal, setRenameChatModal] = useState<{
    isOpen: boolean;
    chatId: string;
    currentTitle: string;
  }>({ isOpen: false, chatId: "", currentTitle: "" });

  const [editProjectModal, setEditProjectModal] = useState<{
    isOpen: boolean;
    projectId: string;
    name: string;
    description: string;
  }>({ isOpen: false, projectId: "", name: "", description: "" });

  const [confirmDeleteChatModal, setConfirmDeleteChatModal] = useState<{
    isOpen: boolean;
    chatId: string;
    title: string;
  }>({ isOpen: false, chatId: "", title: "" });

  const [confirmDeleteProjectModal, setConfirmDeleteProjectModal] = useState<{
    isOpen: boolean;
    projectId: string;
    name: string;
  }>({ isOpen: false, projectId: "", name: "" });

  // Pinned projects & Active/Archived projects
  const pinnedProjects = projects.filter((p) => !!p.is_pinned && !p.is_archived);
  const regularProjects = projects.filter((p) => !p.is_pinned && !p.is_archived);

  // Pinned chats
  const pinnedChats = allChats.filter((c) => !!c.is_pinned);

  // Chats not belonging to any project (or top recent chats)
  const standaloneChats = allChats.filter((c) => !c.project_id);
  const displayChats = standaloneChats.length > 0 ? standaloneChats : allChats;

  const handlePinToggle = async (chatId: string, currentPinned: boolean) => {
    try {
      await updateChatMutation.mutateAsync({
        id: chatId,
        data: { is_pinned: !currentPinned },
      });
    } catch (err) {
      console.error("Failed to toggle pin", err);
    }
  };

  const handleOpenRenameChat = (chatId: string, currentTitle: string) => {
    setRenameChatModal({
      isOpen: true,
      chatId,
      currentTitle,
    });
  };

  const handleConfirmRenameChat = async (newTitle: string) => {
    if (!renameChatModal.chatId) return;
    try {
      await updateChatMutation.mutateAsync({
        id: renameChatModal.chatId,
        data: { title: newTitle },
      });
      setRenameChatModal({ isOpen: false, chatId: "", currentTitle: "" });
    } catch (err) {
      console.error("Failed to rename chat", err);
    }
  };

  const handleAddToProject = async (chatId: string, projectId: string | null) => {
    try {
      await updateChatMutation.mutateAsync({
        id: chatId,
        data: { project_id: projectId },
      });
    } catch (err) {
      console.error("Failed to move chat to project", err);
    }
  };

  const handleOpenDeleteChat = (chatId: string, title: string) => {
    setConfirmDeleteChatModal({
      isOpen: true,
      chatId,
      title,
    });
  };

  const handleConfirmDeleteChat = async () => {
    const { chatId } = confirmDeleteChatModal;
    if (!chatId) return;
    try {
      await deleteChatMutation.mutateAsync(chatId);
      setConfirmDeleteChatModal({ isOpen: false, chatId: "", title: "" });
      if (pathname === `/chats/${chatId}` || pathname.endsWith(chatId)) {
        router.push("/new");
      }
    } catch (err) {
      console.error("Failed to delete chat", err);
    }
  };

  // Project Actions
  const handleProjectPinToggle = async (projectId: string, currentPinned: boolean) => {
    try {
      await updateProjectMutation.mutateAsync({
        id: projectId,
        data: { is_pinned: !currentPinned },
      });
    } catch (err) {
      console.error("Failed to toggle project pin", err);
    }
  };

  const handleOpenEditProject = (
    projectId: string,
    name: string,
    description?: string | null
  ) => {
    setEditProjectModal({
      isOpen: true,
      projectId,
      name,
      description: description || "",
    });
  };

  const handleConfirmEditProject = async (data: { name: string; description: string }) => {
    if (!editProjectModal.projectId) return;
    try {
      await updateProjectMutation.mutateAsync({
        id: editProjectModal.projectId,
        data: {
          name: data.name,
          description: data.description,
        },
      });
      setEditProjectModal({ isOpen: false, projectId: "", name: "", description: "" });
    } catch (err) {
      console.error("Failed to update project", err);
    }
  };

  const handleProjectArchiveToggle = async (projectId: string, currentArchived: boolean) => {
    try {
      await updateProjectMutation.mutateAsync({
        id: projectId,
        data: { is_archived: !currentArchived },
      });
    } catch (err) {
      console.error("Failed to archive project", err);
    }
  };

  const handleOpenDeleteProject = (projectId: string, name: string) => {
    setConfirmDeleteProjectModal({
      isOpen: true,
      projectId,
      name,
    });
  };

  const handleConfirmDeleteProject = async () => {
    const { projectId } = confirmDeleteProjectModal;
    if (!projectId) return;
    try {
      await deleteProjectMutation.mutateAsync(projectId);
      setConfirmDeleteProjectModal({ isOpen: false, projectId: "", name: "" });
      if (pathname === `/projects/${projectId}` || pathname.includes(`/projects/${projectId}`)) {
        router.push("/projects");
      }
    } catch (err) {
      console.error("Failed to delete project", err);
    }
  };

  // Global keyboard shortcuts:
  // 1. Ctrl+Shift+K to open Search modal
  // 2. Ctrl+Shift+, to open Settings modal
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey) {
        if (e.key === "K" || e.key === "k") {
          e.preventDefault();
          setIsSearchOpen(true);
        } else if (e.key === "," || e.key === "<") {
          e.preventDefault();
          openSettings("account");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Listen to hash changes in URL (e.g. #settings/account)
  React.useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith("#settings")) {
        const parts = hash.replace("#settings", "").split("/").filter(Boolean);
        const tab = parts[0] || "account";
        setSettingsTab(tab);
        setIsSettingsOpen(true);
      } else {
        setIsSettingsOpen(false);
      }
    };

    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);

  const openSettings = (tab: string = "account") => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
    window.location.hash = `#settings/${tab}`;
  };

  const closeSettings = () => {
    setIsSettingsOpen(false);
    if (window.location.hash.startsWith("#settings")) {
      window.history.pushState(
        "",
        document.title,
        window.location.pathname + window.location.search
      );
    }
  };

  const handleSettingsTabChange = (tab: string) => {
    setSettingsTab(tab);
    window.location.hash = `#settings/${tab}`;
  };

  return (
    <>
      <aside className="w-75 px-3 h-screen flex flex-col bg-[#2a2929] text-white select-none border-r border-[#383838] font-mono text-[14px]">
        {/* Top Header / Logo */}
        <div className="pt-4 px-3 pb-1.5 flex items-center justify-between">
          <button
            type="button"
            className="flex items-center gap-2.5 py-1 rounded-xl hover:bg-[#222222] transition-colors text-white font-semibold text-[16px]"
          >
            <HugeiconsIcon icon={SidebarLeft01Icon} size={18} strokeWidth={2} />
            <span className="tracking-tight text-white">Tessa</span>
          </button>

          <button
            type="button"
            title="Collapse sidebar"
            className="p-1.5 text-white/70 hover:text-white hover:bg-[#222222] rounded-xl transition-colors"
          ></button>
        </div>

        {/* Primary Navigation List (Tight, clean spacing) */}
        <nav className="px-1 py-0.5 space-y-0.5">
          <Link
            type="button"
            href={"/new"}
            className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-xl transition-colors text-[14px] ${
              pathname === "/new" || pathname === "/"
                ? "bg-[#383737] text-white font-medium"
                : "text-white/80 hover:text-white hover:bg-[#222222]"
            }`}
          >
            <HugeiconsIcon
              icon={Add01Icon}
              size={14}
              strokeWidth={2.4}
              className="text-white"
            />
            <span className="text-white">New</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-white/80 hover:text-white hover:bg-[#222222] transition-colors text-[14px] cursor-pointer"
          >
            <HugeiconsIcon
              icon={Search01Icon}
              size={18}
              strokeWidth={2}
              className="text-white shrink-0"
            />
            <span className="text-white">Search</span>
          </button>

          <div className="relative group/projects">
            <Link
              href={"/projects"}
              type="button"
              className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl transition-colors text-[14px] ${
                pathname === "/projects"
                  ? "bg-[#383737] text-white font-medium"
                  : "text-white/80 hover:text-white hover:bg-[#222222]"
              }`}
            >
              <div className="flex items-center gap-3">
                <HugeiconsIcon
                  icon={Folder01Icon}
                  size={18}
                  strokeWidth={2}
                  className="text-white shrink-0"
                />
                <span className="text-white">Projects</span>
              </div>
            </Link>

            {/* Plus button appearing on hover */}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsCreateProjectOpen(true);
              }}
              title="Create a project"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-md text-[#999999] hover:text-white hover:bg-[#333333] opacity-0 group-hover/projects:opacity-100 transition-all cursor-pointer"
            >
              <HugeiconsIcon
                icon={Add01Icon}
                size={14}
                strokeWidth={2.4}
              />
            </button>
          </div>
        </nav>

        {/* Scrollable Recents / Pinned section */}
        <div className="flex-1 overflow-y-auto px-1 py-2 mt-2 space-y-3">
          {/* Pinned Section (if any pinned projects or chats exist) */}
          {(pinnedProjects.length > 0 || pinnedChats.length > 0) && (
            <div>
              <button
                type="button"
                onClick={() => setPinnedOpen(!pinnedOpen)}
                className="flex items-center gap-1.5 px-2 py-0.5 text-[13px] font-semibold text-white/80 hover:text-white transition-colors"
              >
                <span>Pinned</span>
                <HugeiconsIcon
                  icon={ChevronDownIcon}
                  size={14}
                  strokeWidth={2}
                  className={`transition-transform duration-200 ${
                    pinnedOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
              </button>

              {pinnedOpen && (
                <div className="mt-0.5 space-y-1">
                  {/* Pinned Projects */}
                  {pinnedProjects.map((project) => {
                    const isFolderOpen = projectsOpen[`pinned-${project.id}`] ?? true;
                    const isProjectActive =
                      pathname === `/projects/${project.id}` ||
                      pathname.startsWith(`/projects/${project.id}/`);
                    const projectChats = project.chats || [];

                    return (
                      <div key={`pinned-proj-${project.id}`} className="space-y-0.5">
                        <div
                          className={`flex items-center justify-between px-2.5 py-1 text-[14px] font-medium rounded-lg transition-colors group/project ${
                            isProjectActive
                              ? "bg-[#383737] text-white"
                              : "text-white/80 hover:text-white hover:bg-[#222222]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setProjectsOpen((prev) => ({
                                  ...prev,
                                  [`pinned-${project.id}`]: !isFolderOpen,
                                }));
                              }}
                              title={isFolderOpen ? "Collapse folder" : "Expand folder"}
                              className="p-0.5 text-white/80 hover:text-white rounded transition-transform cursor-pointer relative w-5 h-5 flex items-center justify-center shrink-0"
                            >
                              <HugeiconsIcon
                                icon={Folder01Icon}
                                size={18}
                                strokeWidth={2}
                                className="text-white shrink-0 group-hover/project:hidden transition-all"
                              />
                              <HugeiconsIcon
                                icon={ChevronDownIcon}
                                size={16}
                                strokeWidth={2.4}
                                className={`hidden group-hover/project:block text-white shrink-0 transition-transform duration-150 ${
                                  isFolderOpen ? "rotate-0" : "-rotate-90"
                                }`}
                              />
                            </button>

                            <Link
                              href={`/projects/${project.id}`}
                              className="truncate flex-1 hover:text-white text-white/90"
                            >
                              {project.name}
                            </Link>
                          </div>

                          <ProjectItemActionMenu
                            projectId={project.id}
                            projectName={project.name}
                            projectDescription={project.description}
                            isPinned={true}
                            isArchived={!!project.is_archived}
                            onPinToggle={handleProjectPinToggle}
                            onEditDetails={handleOpenEditProject}
                            onArchiveToggle={handleProjectArchiveToggle}
                            onDelete={handleOpenDeleteProject}
                          />
                        </div>

                        {isFolderOpen && projectChats.length > 0 && (
                          <div className="pl-6 space-y-0.5 animate-in fade-in duration-150">
                            {projectChats.map((chat) => {
                              const isChatActive =
                                pathname === `/chats/${chat.id}` ||
                                pathname.endsWith(chat.id);
                              return (
                                <div
                                  key={`pinned-pchat-${chat.id}`}
                                  className={`w-full flex items-center justify-between px-2 py-1 rounded-lg transition-colors group relative ${
                                    isChatActive
                                      ? "bg-[#383737] text-white font-medium"
                                      : "text-white/80 hover:text-white hover:bg-[#222222]"
                                  }`}
                                >
                                  <Link
                                    href={`/chats/${chat.id}`}
                                    className="flex items-center gap-2.5 min-w-0 flex-1 py-0.5"
                                  >
                                    <span
                                      className={`w-2 h-2 rounded-full border shrink-0 ${
                                        isChatActive
                                          ? "border-white bg-white"
                                          : "border-white/60"
                                      }`}
                                    />
                                    <span className="truncate text-[14px]">
                                      {chat.title}
                                    </span>
                                  </Link>

                                  <ChatItemActionMenu
                                    chatId={chat.id}
                                    chatTitle={chat.title}
                                    isPinned={!!chat.is_pinned}
                                    currentProjectId={project.id}
                                    projects={projects}
                                    onPinToggle={handlePinToggle}
                                    onRename={handleOpenRenameChat}
                                    onAddToProject={handleAddToProject}
                                    onDelete={handleOpenDeleteChat}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Standalone Pinned Chats */}
                  {pinnedChats.map((chat) => {
                    const isChatActive =
                      pathname === `/chats/${chat.id}` ||
                      pathname.endsWith(chat.id);
                    return (
                      <div
                        key={`pinned-${chat.id}`}
                        className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg transition-colors group relative ${
                          isChatActive
                            ? "bg-[#383737] text-white font-medium"
                            : "text-white/80 hover:text-white hover:bg-[#222222]"
                        }`}
                      >
                        <Link
                          href={`/chats/${chat.id}`}
                          className="flex items-center gap-2.5 min-w-0 flex-1 py-0.5"
                        >
                          <span
                            className={`w-2 h-2 rounded-full border shrink-0 ${
                              isChatActive
                                ? "border-white bg-white"
                                : "border-white/60"
                            }`}
                          />
                          <span className="truncate text-[14px]">
                            {chat.title}
                          </span>
                        </Link>

                        <ChatItemActionMenu
                          chatId={chat.id}
                          chatTitle={chat.title}
                          isPinned={true}
                          currentProjectId={chat.project_id}
                          projects={projects}
                          onPinToggle={handlePinToggle}
                          onRename={handleOpenRenameChat}
                          onAddToProject={handleAddToProject}
                          onDelete={handleOpenDeleteChat}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Regular Projects Section */}
          <div>
            <div className="flex items-center justify-between px-2 py-0.5">
              <span className="text-[13px] font-semibold text-white/80">
                Projects
              </span>
            </div>

            <div className="mt-0.5 space-y-0.5">
              {regularProjects.map((project) => {
                const isFolderOpen = projectsOpen[project.id] ?? true;
                const isProjectActive =
                  pathname === `/projects/${project.id}` ||
                  pathname.startsWith(`/projects/${project.id}/`);
                const projectChats = project.chats || [];

                return (
                  <div key={project.id} className="space-y-0.5">
                    <div
                      className={`flex items-center justify-between px-2.5 py-1 text-[14px] font-medium rounded-lg transition-colors group/project ${
                        isProjectActive
                          ? "bg-[#383737] text-white"
                          : "text-white/80 hover:text-white hover:bg-[#222222]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setProjectsOpen((prev) => ({
                              ...prev,
                              [project.id]: !isFolderOpen,
                            }));
                          }}
                          title={isFolderOpen ? "Collapse folder" : "Expand folder"}
                          className="p-0.5 text-white/80 hover:text-white rounded transition-transform cursor-pointer relative w-5 h-5 flex items-center justify-center shrink-0"
                        >
                          {/* Default folder icon (hidden on hover) */}
                          <HugeiconsIcon
                            icon={Folder01Icon}
                            size={18}
                            strokeWidth={2}
                            className="text-white shrink-0 group-hover/project:hidden transition-all"
                          />
                          {/* Minimize / Expand chevron icon (shown on hover) */}
                          <HugeiconsIcon
                            icon={ChevronDownIcon}
                            size={16}
                            strokeWidth={2.4}
                            className={`hidden group-hover/project:block text-white shrink-0 transition-transform duration-150 ${
                              isFolderOpen ? "rotate-0" : "-rotate-90"
                            }`}
                          />
                        </button>

                        <Link
                          href={`/projects/${project.id}`}
                          className="truncate flex-1 hover:text-white text-white/90"
                        >
                          {project.name}
                        </Link>
                      </div>

                      <ProjectItemActionMenu
                        projectId={project.id}
                        projectName={project.name}
                        projectDescription={project.description}
                        isPinned={false}
                        isArchived={!!project.is_archived}
                        onPinToggle={handleProjectPinToggle}
                        onEditDetails={handleOpenEditProject}
                        onArchiveToggle={handleProjectArchiveToggle}
                        onDelete={handleOpenDeleteProject}
                      />
                    </div>

                    {isFolderOpen && projectChats.length > 0 && (
                      <div className="pl-6 space-y-0.5 animate-in fade-in duration-150">
                        {projectChats.map((chat) => {
                          const isChatActive =
                            pathname === `/chats/${chat.id}` ||
                            pathname.endsWith(chat.id);
                          return (
                            <div
                              key={chat.id}
                              className={`w-full flex items-center justify-between px-2 py-1 rounded-lg transition-colors group relative ${
                                isChatActive
                                  ? "bg-[#383737] text-white font-medium"
                                  : "text-white/80 hover:text-white hover:bg-[#222222]"
                              }`}
                            >
                              <Link
                                href={`/chats/${chat.id}`}
                                className="flex items-center gap-2.5 min-w-0 flex-1 py-0.5"
                              >
                                <span
                                  className={`w-2 h-2 rounded-full border shrink-0 ${
                                    isChatActive
                                      ? "border-white bg-white"
                                      : "border-white/60"
                                  }`}
                                />
                                <span className="truncate text-[14px]">
                                  {chat.title}
                                </span>
                              </Link>

                              <ChatItemActionMenu
                                chatId={chat.id}
                                chatTitle={chat.title}
                                isPinned={!!chat.is_pinned}
                                currentProjectId={project.id}
                                projects={projects}
                                onPinToggle={handlePinToggle}
                                onRename={handleOpenRenameChat}
                                onAddToProject={handleAddToProject}
                                onDelete={handleOpenDeleteChat}
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chats and tasks Section */}
          <div>
            <div className="flex items-center justify-between px-2 py-0.5">
              <button
                type="button"
                onClick={() => setChatsOpen(!chatsOpen)}
                className="flex items-center gap-1.5 text-[13px] font-semibold text-white/80 hover:text-white transition-colors"
              >
                <span>Chats</span>
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  size={14}
                  strokeWidth={2}
                  className={`transition-transform duration-200 ${
                    chatsOpen ? "rotate-0" : "-rotate-90"
                  }`}
                />
              </button>

              <button
                type="button"
                title="Filter"
                className="p-1 text-white/70 hover:text-white hover:bg-[#222222] rounded-lg transition-colors"
              >
                <HugeiconsIcon icon={ListFilterIcon} size={15} strokeWidth={2} />
              </button>
            </div>

            {chatsOpen && (
              <div className="mt-0.5 space-y-0.5">
                {displayChats.slice(0, 10).map((chat) => {
                  const isActive =
                    pathname === `/chats/${chat.id}` ||
                    pathname.endsWith(chat.id);
                  return (
                    <div
                      key={chat.id}
                      className={`w-full flex items-center justify-between px-2.5 py-1 rounded-lg transition-colors group relative ${
                        isActive
                          ? "bg-[#383737] text-white font-medium"
                          : "text-white/80 hover:text-white hover:bg-[#222222]"
                      }`}
                    >
                      <Link
                        href={`/chats/${chat.id}`}
                        className="flex items-center gap-2.5 min-w-0 flex-1 py-0.5"
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                            isActive ? "border-white bg-white" : "border-white/60"
                          }`}
                        />
                        <span className="truncate text-[14px]">{chat.title}</span>
                      </Link>

                      <ChatItemActionMenu
                        chatId={chat.id}
                        chatTitle={chat.title}
                        isPinned={!!chat.is_pinned}
                        currentProjectId={chat.project_id}
                        projects={projects}
                        onPinToggle={handlePinToggle}
                        onRename={handleOpenRenameChat}
                        onAddToProject={handleAddToProject}
                        onDelete={handleOpenDeleteChat}
                      />
                    </div>
                  );
                })}

                <Link
                  type="button"
                  href={"/chats"}
                  className={`w-full mt-2 text-left px-2.5 py-1 text-[13px] rounded-lg transition-colors font-medium ${
                    pathname === "/chats"
                      ? "bg-[#383737] text-white"
                      : "text-white/60 hover:text-white hover:bg-[#222222]"
                  }`}
                >
                  View all
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Profile Footer */}
        <div className="relative border-t border-[#393939] pt-1">
          {/* Profile Dropdown Popup */}
          <ProfileDropdown
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
            email="srik51977@gmail.com"
            onOpenSettings={() => openSettings("account")}
          />

          <div className="flex items-center justify-between px-1 py-1">
            <button
              type="button"
              onClick={() => setIsProfileOpen((prev) => !prev)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-[#383838] transition-colors text-left group min-w-0 cursor-pointer"
            >
              {/* User Avatar */}
              <div className="w-6 h-6 rounded-full overflow-hidden bg-[#181818] shrink-0 border border-white/20 relative">
                <Image
                  src="/avatar.png"
                  alt="Krishna"
                  width={24}
                  height={24}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex items-center gap-1.5 truncate text-[13px] text-[#ededed]">
                <span className="font-semibold text-white">Krishna</span>
                <span className="text-[#888888] font-normal">· Free</span>
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  size={13}
                  strokeWidth={2}
                  className={`text-[#888888] transition-transform duration-150 ${
                    isProfileOpen ? "rotate-180" : ""
                  }`}
                />
              </div>
            </button>

            {/* Right side icon: devices / app icon button */}
            <button
              type="button"
              title="Get apps and extensions"
              className="p-1.5 text-[#888888] hover:text-white hover:bg-[#383838] rounded-lg transition-colors cursor-pointer"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z" />
                <path d="M8 20h8M12 16v4" />
                <rect x="15" y="11" width="6" height="9" rx="1.2" fill="#2a2929" />
                <rect x="15" y="11" width="6" height="9" rx="1.2" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Global Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      {/* Create Project Modal */}
      <CreateProjectModal
        isOpen={isCreateProjectOpen}
        onClose={() => setIsCreateProjectOpen(false)}
        onCreate={async ({ name, description }) => {
          try {
            const newProj = await createProjectMutation.mutateAsync({ name, description });
            router.push(`/projects/${newProj.id}`);
          } catch (err) {
            console.error("Failed to create project", err);
          }
        }}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={closeSettings}
        activeTab={settingsTab}
        onTabChange={handleSettingsTabChange}
      />

      {/* Rename Chat Modal */}
      <RenameModal
        isOpen={renameChatModal.isOpen}
        onClose={() => setRenameChatModal({ isOpen: false, chatId: "", currentTitle: "" })}
        currentTitle={renameChatModal.currentTitle}
        title="Rename Chat"
        onSave={handleConfirmRenameChat}
      />

      {/* Edit Project Details Modal */}
      <EditProjectDetailsModal
        isOpen={editProjectModal.isOpen}
        onClose={() => setEditProjectModal({ isOpen: false, projectId: "", name: "", description: "" })}
        initialName={editProjectModal.name}
        initialDescription={editProjectModal.description}
        onSave={handleConfirmEditProject}
      />

      {/* Confirm Delete Chat Modal */}
      <ConfirmModal
        isOpen={confirmDeleteChatModal.isOpen}
        onClose={() => setConfirmDeleteChatModal({ isOpen: false, chatId: "", title: "" })}
        onConfirm={handleConfirmDeleteChat}
        title="Delete chat?"
        description={`Are you sure you want to delete "${confirmDeleteChatModal.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        isDestructive={true}
      />

      {/* Confirm Delete Project Modal */}
      <ConfirmModal
        isOpen={confirmDeleteProjectModal.isOpen}
        onClose={() => setConfirmDeleteProjectModal({ isOpen: false, projectId: "", name: "" })}
        onConfirm={handleConfirmDeleteProject}
        title="Delete project?"
        description={`Are you sure you want to delete "${confirmDeleteProjectModal.name}" and all its associated chats? This cannot be undone.`}
        confirmLabel="Delete"
        isDestructive={true}
      />
    </>
  );
}
