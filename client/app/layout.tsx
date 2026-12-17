import type { Metadata } from "next";
import "./globals.css";
import QueryProvider from "@/lib/providers/QueryClientProvider";

export const metadata: Metadata = {
  title: "Tessa Client",
  description: "Tessa Personal AI Assistant Client",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <QueryProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </QueryProvider>
  );
}
