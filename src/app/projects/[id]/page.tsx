"use client";
import { useParams } from "next/navigation";
import WorkspaceApp from "@/components/WorkspaceApp";
export default function ProjectPage() { const { id } = useParams<{ id: string }>(); return <WorkspaceApp screen="project" projectId={id}/>; }
