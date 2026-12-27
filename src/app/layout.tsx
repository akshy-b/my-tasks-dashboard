import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { WorkspaceProvider } from "@/context/WorkspaceContext";

export const metadata: Metadata = {
  title: "TaskFlow — Project & Task Manager",
  description: "A focused workspace for organizing projects, managing tasks, tracking deadlines, and measuring progress.",
  icons: { icon: "/taskflow-icon.svg" },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><AuthProvider><WorkspaceProvider>{children}</WorkspaceProvider></AuthProvider></body></html>;
}
