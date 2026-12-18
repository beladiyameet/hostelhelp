import type { ReactNode } from "react";
import "@/components/admin/admin.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="admin-workspace">{children}</div>;
}
