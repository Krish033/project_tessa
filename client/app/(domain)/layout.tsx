import React, { Suspense } from "react";
import getSideBarData from "./_partials/imports/getSideBarData";
import MinimalShell from "@/components/layouts/MinimalShell";

export default async function DomainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const sidebarData = await getSideBarData();
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MinimalShell initialChats={sidebarData.chats}>
        {children}
      </MinimalShell>
    </Suspense>
  );
}
