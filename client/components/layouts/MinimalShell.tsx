"use client";

import React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChatItem } from "@/lib/api";
import {
  useChats,
  useChatMemories,
  useCreateChat,
  useDeleteChat,
  useDeleteMemory,
} from "@/lib/hooks";

export default function MinimalShell({
  initialChats,
  children,
}: {
  initialChats: ChatItem[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const params = useParams();
  const chatId = (params?.chatId as string) || undefined;
  const { data: chats = initialChats } = useChats(undefined, initialChats);
  const { data: memories = [], isLoading: isMemoriesLoading } = useChatMemories(chatId);
  const createChatMutation = useCreateChat();
  const deleteChatMutation = useDeleteChat();
  const deleteMemoryMutation = useDeleteMemory();

  const handleNewChat = async () => {
    const newChat = await createChatMutation.mutateAsync({ title: "New Chat" });
    router.push(`/chats/${newChat.id}`);
  };

  const handleDeleteChat = async (id: string) => {
    await deleteChatMutation.mutateAsync(id);
    if (id === chatId) {
      router.push("/new");
    }
  };

  const handleDeleteMemory = async (id: string) => {
    await deleteMemoryMutation.mutateAsync(id);
  };

  return (
    <div
      style={{
        display: "flex",
        gap: "24px",
        height: "calc(100vh - 32px)",
        overflow: "hidden",
      }}
    >
      <aside
        style={{
          width: "260px",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          overflow: "hidden",
        }}
      >
        <div style={{ flexShrink: 0 }}>
          <button type="button" onClick={handleNewChat}>
            New Chat
          </button>
        </div>

        <hr style={{ opacity: 0.2, width: "100%", flexShrink: 0 }} />

        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ flexShrink: 0 }}>Chats:</div>
          <ul style={{ flex: 1, minHeight: 0, overflowY: "auto", margin: "4px 0" }}>
            {chats.map((chat) => (
              <li key={chat.id} style={{ display: "flex", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
                <Link href={`/chats/${chat.id}`}>
                  {chat.title || "Untitled"}
                </Link>
                <button
                  type="button"
                  onClick={() => handleDeleteChat(chat.id)}
                  disabled={deleteChatMutation.isPending}
                  style={{
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    color: "red",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>

        <hr style={{ opacity: 0.2, width: "100%", flexShrink: 0 }} />

        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ flexShrink: 0 }}>Long Term Memories:</div>
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", marginTop: "4px" }}>
            {isMemoriesLoading && memories.length === 0 ? (
              <div>Loading...</div>
            ) : memories.length === 0 ? (
              <div>No memories yet.</div>
            ) : (
              <ul style={{ margin: 0 }}>
                {memories.map((mem) => (
                  <li key={mem.id} style={{ marginBottom: "6px" }}>
                    <strong>{mem.key}:</strong> {mem.content}{" "}
                    <button
                      type="button"
                      onClick={() => handleDeleteMemory(mem.id)}
                      disabled={deleteMemoryMutation.isPending}
                      style={{
                        border: "none",
                        outline: "none",
                        background: "transparent",
                        color: "red",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>

      <main style={{ flex: 1, minWidth: 0, height: "100%", overflow: "hidden" }}>
        {children}
      </main>
    </div>
  );
}
