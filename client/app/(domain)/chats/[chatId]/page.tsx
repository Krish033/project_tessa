"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  Suspense,
  useRef,
} from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { chatsApi } from "@/lib/api";
import {
  queryKeys,
  useChat,
  useChatContext,
  useProfileSettings,
  useUpdateProfileSettings,
} from "@/lib/hooks";

function renderSystemContent(content: string) {
  const parts = content
    .trim()
    .split(
      /\n\n(?=Current date and time:|User name:|Global user instructions:|Previous conversation summary:|Relevant long-term memory:|Available Tools:|You are Tessa)/,
    );

  const getLabel = (
    text: string,
  ): { title: string; body: string; gray?: boolean } => {
    if (text.startsWith("Current date and time:")) {
      return {
        title: "Date & Time",
        body: text.replace(/^Current date and time:\s*/i, ""),
        gray: true,
      };
    }
    if (text.startsWith("User name:")) {
      return {
        title: "User Name",
        body: text.replace(/^User name:\s*/i, ""),
        gray: true,
      };
    }
    if (text.startsWith("Global user instructions:")) {
      return {
        title: "Global User Instructions",
        body: text.replace(/^Global user instructions:\s*/i, ""),
        gray: true,
      };
    }
    if (text.startsWith("Previous conversation summary:")) {
      return {
        title: "Previous Conversation Summary",
        body: text.replace(/^Previous conversation summary:\s*/i, ""),
      };
    }
    if (text.startsWith("Relevant long-term memory:")) {
      return {
        title: "Relevant Long-Term Memory",
        body: text.replace(/^Relevant long-term memory:\s*/i, ""),
      };
    }
    if (text.startsWith("Available Tools:")) {
      return {
        title: "Available Tools",
        body: text.replace(/^Available Tools:\s*/i, ""),
      };
    }
    return {
      title: "System Prompt",
      body: text,
      gray: true,
    };
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {parts.map((part, i) => {
        const trimmed = part.trim();
        if (!trimmed) return null;
        const { title, body, gray } = getLabel(trimmed);
        return (
          <details key={i}>
            <summary
              style={{
                cursor: "pointer",
                color: gray ? "#666666" : "inherit",
              }}
            >
              {title}
            </summary>
            <div
              style={{
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                color: gray ? "#666666" : "inherit",
                marginTop: "6px",
              }}
            >
              {body}
            </div>
          </details>
        );
      })}
    </div>
  );
}

const THINKING_WORDS = [
  "gathering my thoughts",
  "mulling this over",
  "putting the pieces together",
  "figuring this out for you",
  "reflecting on that",
  "taking a quiet moment",
  "connecting the dots",
  "checking my memory",
  "thinking it through",
  "brainstorming for you",
  "weighing the details",
  "daydreaming a little",
  "picturing that",
  "chewing on that thought",
  "getting my thoughts in order",
  "tuning in",
];

function ChatDetailContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const chatId = (params?.chatId as string) || "";
  const initialPromptHandledRef = useRef<string | null>(null);

  const [inputMessage, setInputMessage] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [streamingReply, setStreamingReply] = useState<string>("");
  const [thinkingWord, setThinkingWord] = useState<string>(THINKING_WORDS[0]);

  useEffect(() => {
    if (!isStreaming || streamingReply) return;
    setThinkingWord(
      THINKING_WORDS[Math.floor(Math.random() * THINKING_WORDS.length)],
    );
    const interval = setInterval(() => {
      setThinkingWord((prev) => {
        if (THINKING_WORDS.length <= 1) return prev;
        let next = prev;
        while (next === prev) {
          next =
            THINKING_WORDS[Math.floor(Math.random() * THINKING_WORDS.length)];
        }
        return next;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [isStreaming, streamingReply]);

  const queryClient = useQueryClient();
  const { data: chat, isLoading } = useChat(chatId);
  const { data: contextData, isLoading: isContextLoading } =
    useChatContext(chatId);
  const { data: profileData } = useProfileSettings();
  const updateProfileMutation = useUpdateProfileSettings();
  const [username, setUsername] = useState("");
  const [globalInstructions, setGlobalInstructions] = useState("");

  useEffect(() => {
    if (profileData) {
      setUsername(profileData.username || "");
      setGlobalInstructions(profileData.global_instructions || "");
    }
  }, [profileData]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfileMutation.mutateAsync({
      username,
      global_instructions: globalInstructions,
    });
  };
  const lastContext = contextData?.context ?? [];
  const tokenCount = contextData?.token_count ?? 0;
  const maxTokens = contextData?.max_tokens ?? 0;

  const sendAndStream = useCallback(
    async (text: string) => {
      if (!text.trim() || !chatId) return;
      setPendingUserText(text);
      setStreamingReply("");
      setIsStreaming(true);

      try {
        await chatsApi.streamMessage(chatId, text, {
          onChunk: (delta) => {
            setStreamingReply((prev) => prev + delta);
          },
          onDone: async () => {
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: queryKeys.chat(chatId),
              }),
              queryClient.invalidateQueries({
                queryKey: queryKeys.chatContext(chatId),
              }),
              queryClient.invalidateQueries({
                queryKey: queryKeys.chatMemories(chatId),
              }),
              queryClient.invalidateQueries({
                queryKey: queryKeys.chatMemories(),
              }),
            ]);
          },
          onError: (errMsg) => {
            setStreamingReply((prev) => prev || `Error: ${errMsg}`);
          },
        });
      } catch (err) {
        console.error("Failed to stream message", err);
      } finally {
        setIsStreaming(false);
        setPendingUserText(null);
        setStreamingReply("");
      }
    },
    [chatId, queryClient],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !chatId || isStreaming) return;
    const text = inputMessage.trim();
    setInputMessage("");
    await sendAndStream(text);
  };

  useEffect(() => {
    const initialPrompt = searchParams.get("prompt");
    if (
      initialPrompt &&
      chatId &&
      initialPromptHandledRef.current !== `${chatId}:${initialPrompt}`
    ) {
      initialPromptHandledRef.current = `${chatId}:${initialPrompt}`;
      router.replace(`/chats/${chatId}`);
      void sendAndStream(initialPrompt);
    }
  }, [chatId, searchParams, router, sendAndStream]);

  const baseMessages = chat?.messages || [];
  const messages = [
    ...baseMessages,
    ...(pendingUserText !== null
      ? [{ id: "pending-user", role: "user", content: pendingUserText }]
      : []),
    ...(isStreaming && streamingReply
      ? [
          {
            id: "streaming-assistant",
            role: "assistant",
            content: streamingReply,
          },
        ]
      : []),
  ];

  return (
    <div
      style={{
        display: "flex",
        gap: "24px",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          overflow: "hidden",
        }}
      >
        <div style={{ flexShrink: 0, marginBottom: "8px", color: "#666666" }}>
          Conversation ID: {chatId}
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          {isLoading && messages.length === 0 ? (
            <div>Loading...</div>
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            >
              {messages.map((msg, index) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id || index}
                    style={{
                      display: "flex",
                      justifyContent: isUser ? "flex-end" : "flex-start",
                    }}
                  >
                    <div
                      style={{
                        maxWidth: "70%",
                        wordBreak: "break-word",
                        overflowWrap: "anywhere",
                        whiteSpace: "pre-wrap",
                        textAlign: isUser ? "right" : "left",
                      }}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {isStreaming && !streamingReply && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="#cccccc"
                  strokeWidth="3"
                />
                <path
                  d="M12 2a10 10 0 0 1 10 10"
                  stroke="#333333"
                  strokeWidth="3"
                  strokeLinecap="round"
                >
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="0 12 12"
                    to="360 12 12"
                    dur="0.8s"
                    repeatCount="indefinite"
                  />
                </path>
              </svg>
              <span>{thinkingWord}...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            marginTop: "12px",
            flexShrink: 0,
            display: "flex",
            gap: "8px",
            width: "100%",
          }}
        >
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Write a message..."
            style={{ flex: 1, minWidth: 0 }}
          />
          <button type="submit" disabled={isStreaming}>
            Send
          </button>
        </form>
      </div>

      <aside
        style={{
          width: "360px",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          overflow: "hidden",
        }}
      >
        <div style={{ flexShrink: 0 }}>
          <strong>
            Context ({lastContext.length}) — {tokenCount} / {maxTokens} tokens
          </strong>
        </div>
        <hr style={{ opacity: 0.2, width: "100%", flexShrink: 0 }} />
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
          {isContextLoading && lastContext.length === 0 ? (
            <div>Loading context...</div>
          ) : lastContext.length === 0 ? (
            <div>No context yet.</div>
          ) : (
            <div>
              {lastContext.map((item, idx) => (
                <div key={idx} style={{ marginBottom: "12px" }}>
                  <div>
                    <strong>{item.role}</strong>
                    {typeof item.tokens === "number"
                      ? ` (${item.tokens} tokens)`
                      : ""}
                  </div>
                  {item.role === "system" ? (
                    renderSystemContent(item.content)
                  ) : (
                    <div
                      style={{
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {item.content.trim()}
                    </div>
                  )}
                  <hr style={{ opacity: 0.2 }} />
                </div>
              ))}
            </div>
          )}
        </div>

        <hr style={{ opacity: 0.2, width: "100%", flexShrink: 0 }} />

        <form
          onSubmit={handleSaveProfile}
          autoComplete="off"
          style={{
            flexShrink: 0,
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <input
            type="text"
            name="tessa_user_display_name"
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
          />
          <textarea
            value={globalInstructions}
            onChange={(e) => setGlobalInstructions(e.target.value)}
            placeholder="global instructions"
            rows={4}
            style={{ resize: "vertical" }}
          />
          <button type="submit" disabled={updateProfileMutation.isPending}>
            {updateProfileMutation.isPending ? "Saving..." : "Save"}
          </button>
        </form>
      </aside>
    </div>
  );
}

export default function ChatDetailPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ChatDetailContent />
    </Suspense>
  );
}
