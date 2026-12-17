"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useCreateChat } from "@/lib/hooks";

export default function NewChatPage() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const createChatMutation = useCreateChat();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const text = prompt.trim();
    setPrompt("");
    const newChat = await createChatMutation.mutateAsync({
      title: text.slice(0, 40),
    });
    router.push(`/chats/${newChat.id}?prompt=${encodeURIComponent(text)}`);
  };

  return (
    <div>
      <form onSubmit={handleSubmit} className="mt-[10em]">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Write a message..."
        />
        <button type="submit">Send</button>
      </form>
    </div>
  );
}
