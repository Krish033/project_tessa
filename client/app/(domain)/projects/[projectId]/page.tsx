"use client";

import React, { useState, Suspense, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import SetProjectInstructionsModal from "@/components/shared/SetProjectInstructionsModal";
import ContextMenu from "@/components/shared/ContextMenu";
import AddTextContentModal from "@/components/shared/AddTextContentModal";
import ProjectMemoryModal from "@/components/shared/ProjectMemoryModal";
import ProjectItemActionMenu from "@/components/shared/ProjectItemActionMenu";
import EditProjectDetailsModal from "@/components/shared/EditProjectDetailsModal";
import ConfirmModal from "@/components/shared/ConfirmModal";
import ModelSelector from "@/components/shared/ModelSelector";
import {
  useProject,
  useUpdateProject,
  useDeleteProject,
  useCreateChat,
} from "@/lib/hooks";
import {
  Add01Icon,
  Mic01Icon,
  ArrowDown01Icon,
  AudioWaveformIcon,
  User02Icon,
} from "@hugeicons/core-free-icons";

function ProjectDetailContent() {
  const params = useParams();
  const router = useRouter();
  const projectId = (params?.projectId as string) || "";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [prompt, setPrompt] = useState("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);
  const [isContextOpen, setIsContextOpen] = useState(false);
  const [isAddTextOpen, setIsAddTextOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);

  // Edit / Delete Project modals
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [deleteConfirmState, setDeleteConfirmState] = useState<{
    isOpen: boolean;
    projectId: string;
    projectName: string;
  }>({
    isOpen: false,
    projectId: "",
    projectName: "",
  });

  const { data: project, isLoading } = useProject(projectId);
  const updateProjectMutation = useUpdateProject();
  const deleteProjectMutation = useDeleteProject();
  const createChatMutation = useCreateChat();

  const handleStartChat = async () => {
    if (!prompt.trim()) return;
    const userPrompt = prompt.trim();
    setPrompt("");
    try {
      const newChat = await createChatMutation.mutateAsync({
        title: userPrompt.slice(0, 40),
        project_id: projectId,
      });
      router.push(`/chats/${newChat.id}?prompt=${encodeURIComponent(userPrompt)}`);
    } catch (err) {
      console.error("Failed to start chat in project", err);
    }
  };

  const projectName = project?.name || "Project";
  const projectDesc = project?.description || "No description provided.";
  const instructionsText = project?.instructions || "";
  const recentChats = project?.chats || [];
  const isPinned = !!project?.is_pinned;
  const isArchived = !!project?.is_archived;

  return (
    <div className="min-h-full flex-1 bg-[#141414] text-white font-mono select-none px-6 py-6 md:px-12 md:py-8 overflow-y-auto">
      {/* Top Header / Project Title Bar */}
      <div className="flex items-start justify-between pb-3">
        <div>
          <h1 className="text-[28px] md:text-[32px] font-semibold text-white tracking-tight">
            {isLoading ? "Loading..." : projectName}
          </h1>
          <p className="mt-2 text-[#cccccc] text-[13.5px] leading-relaxed max-w-3xl">
            {projectDesc}
          </p>
        </div>

        {/* Right Corner: Project Actions Menu (Pin/Unpin, Edit details, Archive, Delete) */}
        <div className="flex items-center gap-2 shrink-0 pt-1">
          <ProjectItemActionMenu
            projectId={projectId}
            projectName={projectName}
            projectDescription={projectDesc}
            isPinned={isPinned}
            isArchived={isArchived}
            onPinToggle={(pId, currentPinned) => {
              updateProjectMutation.mutate({
                id: pId,
                data: { is_pinned: !currentPinned },
              });
            }}
            onEditDetails={() => {
              setIsEditModalOpen(true);
            }}
            onArchiveToggle={(pId, currentArchived) => {
              updateProjectMutation.mutate({
                id: pId,
                data: { is_archived: !currentArchived },
              });
            }}
            onDelete={(pId, name) => {
              setDeleteConfirmState({
                isOpen: true,
                projectId: pId,
                projectName: name,
              });
            }}
          />
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-6">
        {/* Left Column: Input Box & Recent Chats (span 8) */}
        <div className="lg:col-span-8 flex flex-col space-y-6">
          {/* Main Input Box Card */}
          <div className="w-full bg-[#1e1e1e] border border-[#2d2d2d] hover:border-[#383838] focus-within:border-[#444444] rounded-2xl p-3.5 transition-all shadow-xl">
            {/* Text area */}
            <div className="min-h-[58px] px-1 pt-0.5">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleStartChat();
                  }
                }}
                placeholder="How can I help you today? (Press Enter to start chat)"
                rows={2}
                className="w-full bg-transparent resize-none border-none outline-none text-[#ececec] placeholder-[#666666] text-[14px] leading-relaxed font-mono"
              />
            </div>

            {/* Bottom Input Controls */}
            <div className="flex items-center justify-between pt-2 mt-1">
              {/* Left Controls: Add button + Chat indicator */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="w-7 h-7 rounded-lg bg-transparent hover:bg-[#282828] text-[#8e8e8e] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  title="Add attachment"
                >
                  <HugeiconsIcon icon={Add01Icon} size={17} strokeWidth={2.2} />
                </button>

                <div className="flex items-center bg-[#151515] px-2.5 py-0.5 rounded-lg border border-[#2b2b2b] text-[12px] text-white font-medium shadow-sm">
                  Chat
                </div>
              </div>

              {/* Right Controls: Dynamic Model picker + Voice buttons */}
              <div className="flex items-center gap-2.5 text-[#888888]">
                <ModelSelector
                  selectedModelName={selectedModel}
                  onSelect={(modelName) => setSelectedModel(modelName)}
                />

                <button
                  type="button"
                  className="flex items-center gap-0.5 p-1 rounded-lg hover:bg-[#282828] text-[#8e8e8e] hover:text-white transition-colors cursor-pointer"
                  title="Voice input"
                >
                  <HugeiconsIcon icon={Mic01Icon} size={15} strokeWidth={2} />
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={11}
                    strokeWidth={2.5}
                    className="text-[#666666]"
                  />
                </button>

                <button
                  type="button"
                  className="p-1 rounded-lg hover:bg-[#282828] text-[#8e8e8e] hover:text-white transition-colors cursor-pointer"
                  title="Start live voice"
                >
                  <HugeiconsIcon
                    icon={AudioWaveformIcon}
                    size={16}
                    strokeWidth={2}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Recents Section */}
          <div className="pt-2">
            <h2 className="text-[12.5px] font-semibold text-[#888888] mb-3">
              Recents
            </h2>

            {recentChats.length === 0 ? (
              <p className="text-[13px] text-[#666666]">
                No chats in this project yet.
              </p>
            ) : (
              <div className="space-y-1">
                {recentChats.map((chat) => (
                  <Link
                    key={chat.id}
                    href={`/chats/${chat.id}`}
                    className="flex items-center justify-between py-2.5 px-2 rounded-xl hover:bg-[#1a1a1a] transition-colors group"
                  >
                    <span className="text-[13.5px] text-[#e0e0e0] group-hover:text-white font-medium">
                      {chat.title}
                    </span>
                    <span className="text-[12px] text-[#707070] group-hover:text-[#909090] transition-colors">
                      {chat.updated_at
                        ? new Date(chat.updated_at).toLocaleDateString()
                        : "Recently"}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Instructions, Memory & Context Cards (span 4) */}
        <div className="lg:col-span-4 bg-[#1a1a1a] border border-[#262626] rounded-2xl p-4 flex flex-col space-y-6">
          {/* Instructions Box */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[13.5px] font-semibold text-white">
                Instructions
              </span>
              <button
                type="button"
                onClick={() => setIsInstructionsOpen(true)}
                className="p-1 rounded hover:bg-[#252525] text-[#888888] hover:text-white transition-colors cursor-pointer"
                title="Add instructions"
              >
                <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.2} />
              </button>
            </div>
            <p className="text-[12px] text-[#777777] leading-relaxed">
              {instructionsText ||
                "Add instructions to tailor Tessa's responses"}
            </p>
          </div>

          {/* Memory Section */}
          <div className="space-y-1.5 pt-1 border-t border-[#232323]">
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] font-semibold text-white">
                  Memory
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-md bg-[#242424] text-[#8e8e8e] border border-[#303030]">
                  <HugeiconsIcon icon={User02Icon} size={11} strokeWidth={2} />
                  <span>Only you</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMemoryOpen(true)}
                className="text-[12.5px] font-semibold text-white hover:text-[#cccccc] transition-colors cursor-pointer"
              >
                View memory
              </button>
            </div>
            <p className="text-[12px] text-[#777777] leading-relaxed">
              Project memory will show here after a few chats.
            </p>
          </div>

          {/* Context Section */}
          <div className="space-y-2.5 pt-1 border-t border-[#232323]">
            {/* Hidden file input */}
            <input ref={fileInputRef} type="file" multiple className="hidden" />

            <div className="flex items-center justify-between pt-2 relative">
              <span className="text-[13.5px] font-semibold text-white">
                Context
              </span>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsContextOpen(!isContextOpen)}
                  className={`p-1 rounded text-[#888888] hover:text-white transition-colors cursor-pointer ${
                    isContextOpen
                      ? "text-white bg-[#252525]"
                      : "hover:bg-[#252525]"
                  }`}
                  title="Add context"
                >
                  <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.2} />
                </button>

                {/* Context Menu Popup */}
                <ContextMenu
                  isOpen={isContextOpen}
                  onClose={() => setIsContextOpen(false)}
                  onUpload={() => fileInputRef.current?.click()}
                  onAddText={() => setIsAddTextOpen(true)}
                />
              </div>
            </div>

            {/* Context Dropzone / Placeholder Box */}
            <div className="w-full bg-[#141414] border border-[#2b2b2b] rounded-xl p-6 flex flex-col items-center justify-center text-center">
              {/* Stacked Documents Graphic */}
              <div className="relative w-16 h-12 mb-3">
                <div className="absolute left-1 top-2 w-8 h-9 rounded bg-[#252525] border border-[#353535] flex items-center justify-center">
                  <div className="w-4 space-y-1">
                    <div className="h-0.5 bg-[#4a4a4a] rounded" />
                    <div className="h-0.5 bg-[#4a4a4a] rounded" />
                    <div className="h-0.5 bg-[#4a4a4a] rounded" />
                  </div>
                </div>
                <div className="absolute left-4 top-1 w-8 h-9 rounded bg-[#2e2e2e] border border-[#404040] flex items-center justify-center shadow-md">
                  <div className="w-4 space-y-1">
                    <div className="h-0.5 bg-[#606060] rounded" />
                    <div className="h-0.5 bg-[#606060] rounded" />
                    <div className="h-0.5 bg-[#606060] rounded" />
                  </div>
                </div>
                <div className="absolute left-7 top-0 w-8 h-9 rounded bg-[#383838] border border-[#4a4a4a] flex items-center justify-center shadow-lg">
                  <span className="text-[9px] text-[#888888]">+</span>
                </div>
              </div>

              <p className="text-[12px] text-[#808080] leading-relaxed max-w-[200px]">
                Add PDFs, documents, or other text to reference in this project.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Set Project Instructions Modal */}
      <SetProjectInstructionsModal
        isOpen={isInstructionsOpen}
        onClose={() => setIsInstructionsOpen(false)}
        projectName={projectName}
        initialInstructions={instructionsText}
        onSave={async (saved) => {
          try {
            await updateProjectMutation.mutateAsync({
              id: projectId,
              data: { instructions: saved },
            });
            setIsInstructionsOpen(false);
          } catch (err) {
            console.error("Failed to update instructions", err);
          }
        }}
      />

      {/* Edit Project Details Modal */}
      <EditProjectDetailsModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        initialName={projectName}
        initialDescription={projectDesc}
        onSave={async ({ name, description }) => {
          await updateProjectMutation.mutateAsync({
            id: projectId,
            data: { name, description },
          });
          setIsEditModalOpen(false);
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteConfirmState.isOpen}
        onClose={() =>
          setDeleteConfirmState({ isOpen: false, projectId: "", projectName: "" })
        }
        title="Delete project?"
        description={`Are you sure you want to delete "${deleteConfirmState.projectName}"? All chats within this project will be permanently removed.`}
        confirmLabel="Delete"
        isDestructive={true}
        onConfirm={async () => {
          await deleteProjectMutation.mutateAsync(deleteConfirmState.projectId);
          setDeleteConfirmState({ isOpen: false, projectId: "", projectName: "" });
          router.push("/projects");
        }}
      />

      {/* Add Text Content Modal */}
      <AddTextContentModal
        isOpen={isAddTextOpen}
        onClose={() => setIsAddTextOpen(false)}
        onAdd={({ title, content }) => {
          console.log("Added text content:", title, content);
        }}
      />

      {/* Project Memory Modal */}
      <ProjectMemoryModal
        isOpen={isMemoryOpen}
        onClose={() => setIsMemoryOpen(false)}
        projectId={projectId}
      />
    </div>
  );
}

export default function ProjectDetailPage() {
  return (
    <Suspense fallback={<div className="h-full bg-[#141414]" />}>
      <ProjectDetailContent />
    </Suspense>
  );
}
