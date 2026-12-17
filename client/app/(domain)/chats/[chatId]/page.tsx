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
import { queryKeys, useChat, useChatContext } from "@/lib/hooks";

function renderSystemContent(content: string) {
  const parts = content.trim().split(/\n\n(?=Previous conversation summary:|Relevant long-term memory:|Available Tools:|You are Tessa)/);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {parts.map((part, i) => {
        const trimmed = part.trim();
        if (trimmed.startsWith("Previous conversation summary:")) {
          const body = trimmed.replace(/^Previous conversation summary:\s*/i, "");
          return (
            <details key={i}>
              <summary style={{ cursor: "pointer" }}>
                Previous conversation summary
              </summary>
              <div
                style={{
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  marginTop: "6px",
                }}
              >
                {body}
              </div>
            </details>
          );
        }
        if (trimmed.startsWith("Available Tools:")) {
          return (
            <div
              key={i}
              style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            >
              {trimmed}
            </div>
          );
        }
        return (
          <details key={i}>
            <summary style={{ cursor: "pointer", color: "#666666" }}>
              System prompt
            </summary>
            <div
              style={{
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                color: "#666666",
                marginTop: "6px",
              }}
            >
              {trimmed}
            </div>
          </details>
        );
      })}
    </div>
  );
}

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

  const queryClient = useQueryClient();
  const { data: chat, isLoading } = useChat(chatId);
  const { data: contextData, isLoading: isContextLoading } =
    useChatContext(chatId);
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
            <div>
              {messages.map((msg, index) => (
                <div style={{ marginBottom: "12px" }} key={msg.id || index}>
                  <strong>
                    {index + 1}. {msg.role}:
                  </strong>{" "}
                  {msg.content}
                </div>
              ))}
            </div>
          )}

          {isStreaming && !streamingReply && <div>Thinking...</div>}
        </div>

        <form onSubmit={handleSubmit} style={{ marginTop: "12px", flexShrink: 0 }}>
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Write a message..."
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
                      style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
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
