import client from "./axios";

export interface ChatItem {
  id: string;
  title: string;
  is_pinned?: boolean;
  project_id?: string | null;
  user_id?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  messages?: Array<{
    id: string;
    role: string;
    content: string;
    created_at?: string | null;
  }>;
}

export interface LLMItem {
  id: string;
  name: string;
  provider: string; // "ollama" | "openai" | "anthropic" | "custom"
  model_name: string;
  url: string;
  port?: number | null;
  auth_key?: string | null;
  temperature?: number;
  max_tokens?: number;
  is_default?: boolean;
  extra_headers?: Record<string, string>;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface MemoryItem {
  id: string;
  owner_id: string;
  key: string;
  content: string;
  importance: number;
  is_account: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ProjectItem {
  id: string;
  name: string;
  description?: string | null;
  instructions?: string | null;
  is_pinned?: boolean;
  is_archived?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  chats?: Array<{
    id: string;
    title: string;
    is_pinned?: boolean;
    created_at?: string | null;
    updated_at?: string | null;
  }>;
}

// ── Projects API ──────────────────────────────────────────────

export const projectsApi = {
  getAll: async (): Promise<ProjectItem[]> => {
    const res = await client.get<{ projects: ProjectItem[] }>("/api/v1/projects/");
    return res.data.projects || [];
  },

  getById: async (projectId: string): Promise<ProjectItem> => {
    const res = await client.get<{ project: ProjectItem }>(`/api/v1/projects/${projectId}`);
    return res.data.project;
  },

  create: async (data: {
    name: string;
    description?: string;
    instructions?: string;
    is_pinned?: boolean;
    is_archived?: boolean;
  }): Promise<ProjectItem> => {
    const res = await client.post<{ project: ProjectItem }>("/api/v1/projects/", data);
    return res.data.project;
  },

  update: async (
    projectId: string,
    data: {
      name?: string;
      description?: string;
      instructions?: string;
      is_pinned?: boolean;
      is_archived?: boolean;
    }
  ): Promise<ProjectItem> => {
    const res = await client.patch<{ project: ProjectItem }>(`/api/v1/projects/${projectId}`, data);
    return res.data.project;
  },

  delete: async (projectId: string): Promise<void> => {
    await client.delete(`/api/v1/projects/${projectId}`);
  },

  getMemories: async (projectId: string, includeAccount: boolean = false): Promise<MemoryItem[]> => {
    const res = await client.get<{ memories: MemoryItem[] }>(
      `/api/v1/projects/${projectId}/memories`,
      { params: { include_account: includeAccount } }
    );
    return res.data.memories || [];
  },
};

// ── Chats API ─────────────────────────────────────────────────

export const chatsApi = {
  getAll: async (projectId?: string): Promise<ChatItem[]> => {
    const res = await client.get<{ chats: ChatItem[] }>("/api/v1/chats/", {
      params: projectId ? { project_id: projectId } : undefined,
    });
    return res.data.chats || [];
  },

  getById: async (chatId: string): Promise<ChatItem> => {
    const res = await client.get<{ chat: ChatItem }>(`/api/v1/chats/${chatId}`);
    return res.data.chat;
  },

  getContext: async (
    chatId: string
  ): Promise<{
    context: Array<{ role: string; content: string; tokens?: number }>;
    token_count: number;
    max_tokens: number;
  }> => {
    const res = await client.get<{
      context: Array<{ role: string; content: string; tokens?: number }>;
      token_count?: number;
      max_tokens?: number;
    }>(`/api/v1/chats/${chatId}/context`);
    return {
      context: res.data.context || [],
      token_count: res.data.token_count ?? 0,
      max_tokens: res.data.max_tokens ?? 0,
    };
  },

  getMemories: async (chatId?: string): Promise<MemoryItem[]> => {
    const url = chatId ? `/api/v1/chats/${chatId}/memories` : "/api/v1/chats/memories";
    const res = await client.get<{ memories: MemoryItem[] }>(url);
    return res.data.memories || [];
  },

  deleteMemory: async (memoryId: string): Promise<void> => {
    await client.delete(`/api/v1/chats/memories/${memoryId}`);
  },

  create: async (data?: { title?: string; project_id?: string; initial_message?: string }): Promise<ChatItem> => {
    const res = await client.post<{ chat: ChatItem }>("/api/v1/chats/", data || {});
    return res.data.chat;
  },

  update: async (
    chatId: string,
    data: { title?: string; project_id?: string | null; is_pinned?: boolean }
  ): Promise<ChatItem> => {
    const res = await client.patch<{ chat: ChatItem }>(`/api/v1/chats/${chatId}`, data);
    return res.data.chat;
  },

  delete: async (chatId: string): Promise<void> => {
    await client.delete(`/api/v1/chats/${chatId}`);
  },

  addMessage: async (chatId: string, data: { role: string; content: string }) => {
    const res = await client.post<{ message: any }>(`/api/v1/chats/${chatId}/messages`, data);
    return res.data.message;
  },

  streamMessage: async (
    chatId: string,
    content: string,
    callbacks: {
      onUserMessage?: (msg: any) => void;
      onChunk?: (delta: string) => void;
      onDone?: (assistantMsg: any, context?: Array<{ role: string; content: string }>) => void;
      onError?: (error: string) => void;
    }
  ): Promise<void> => {
    const baseURL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    const res = await fetch(`${baseURL}/api/v1/chats/${chatId}/messages`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ role: "user", content, stream: true }),
    });

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(errText || `HTTP ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";

      for (const part of parts) {
        const line = part
          .split("\n")
          .find((l) => l.startsWith("data:"));
        if (!line) continue;

        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;

        try {
          const event = JSON.parse(jsonStr);
          if (event.type === "user_message" && event.message) {
            callbacks.onUserMessage?.(event.message);
          } else if (event.type === "chunk" && typeof event.delta === "string") {
            callbacks.onChunk?.(event.delta);
          } else if (event.type === "done") {
            callbacks.onDone?.(event.response, event.context);
          } else if (event.type === "error") {
            callbacks.onError?.(event.error || "Unknown stream error");
          }
        } catch {
          // Ignore malformed SSE chunks
        }
      }
    }
  },
};

// ── Settings API (LLMs, etc.) ──────────────────────────────────

export const settingsApi = {
  getLLMs: async (): Promise<LLMItem[]> => {
    const res = await client.get<{ llms: LLMItem[] }>("/api/v1/settings/llms");
    return res.data.llms || [];
  },

  createLLM: async (data: Omit<LLMItem, "id" | "created_at" | "updated_at">): Promise<LLMItem> => {
    const res = await client.post<{ llm: LLMItem }>("/api/v1/settings/llms", data);
    return res.data.llm;
  },

  updateLLM: async (
    id: string,
    data: Partial<Omit<LLMItem, "id" | "created_at" | "updated_at">>
  ): Promise<LLMItem> => {
    const res = await client.patch<{ llm: LLMItem }>(`/api/v1/settings/llms/${id}`, data);
    return res.data.llm;
  },

  deleteLLM: async (id: string): Promise<void> => {
    await client.delete(`/api/v1/settings/llms/${id}`);
  },

  getProfile: async (): Promise<{ username: string; global_instructions: string }> => {
    const res = await client.get<{ username: string; global_instructions: string }>(
      "/api/v1/settings/profile"
    );
    return {
      username: res.data.username || "",
      global_instructions: res.data.global_instructions || "",
    };
  },

  updateProfile: async (data: {
    username: string;
    global_instructions: string;
  }): Promise<{ username: string; global_instructions: string }> => {
    const res = await client.put<{ username: string; global_instructions: string }>(
      "/api/v1/settings/profile",
      data
    );
    return {
      username: res.data.username || "",
      global_instructions: res.data.global_instructions || "",
    };
  },
};

