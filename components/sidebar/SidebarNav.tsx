"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SIDEBAR_MENU } from "./menu";
import { SidebarIcon } from "./SidebarIcon";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type SidebarNavProps = {
  onNavigate?: () => void;
};

/** Daftar menu; menu aktif ditentukan dari alamat halaman. */
export function SidebarNav({ onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const [role, setRole] = useState<string>("");
  useEffect(() => { api.auth.getMe().then((res) => setRole(res.data.peran)).catch(() => setRole("ADMIN")); }, []);

  return (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
      {SIDEBAR_MENU.filter((item) => !item.superAdminOnly || role === "SUPER_ADMIN").map((item) => {
        const active = item.href === "/dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={
              "flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[14px] transition-colors " +
              (active
                ? "bg-[#EEF4FF] font-semibold text-[#1E3A8A]"
                : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900")
            }
          >
            <SidebarIcon name={item.icon} size={19} stroke={1.65} className={active ? "text-[#1565F5]" : "text-slate-500"} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
