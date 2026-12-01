"use client";

import {
  Bell,
  CalendarDays,
  ExternalLink,
  Images,
  LogOut,
  Settings,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export type AdminTabId = "gallery" | "notices" | "events" | "settings";

export type AdminNavItem = {
  id: AdminTabId;
  label: string;
  soon?: boolean;
};

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: "gallery", label: "Gallery" },
  { id: "notices", label: "Notices", soon: true },
  { id: "events", label: "Events", soon: true },
  { id: "settings", label: "Settings", soon: true },
];

const TAB_ICON: Record<AdminTabId, typeof Images> = {
  gallery: Images,
  notices: Bell,
  events: CalendarDays,
  settings: Settings,
};

export default function AdminShell({
  activeTab,
  onTabChange,
  userEmail,
  onLogout,
  children,
}: {
  activeTab: AdminTabId;
  onTabChange: (tab: AdminTabId) => void;
  userEmail: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:flex md:pb-0">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:bg-navy md:text-white">
        <div className="border-b border-white/10 p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gold/20 text-gold">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-gold">Ramgarh Sainian</p>
              <p className="text-[11px] text-white/60">Admin Dashboard</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = TAB_ICON[item.id];
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-gold text-navy shadow-sm"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon size={18} />
                  {item.label}
                </span>
                {item.soon && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      isActive ? "bg-navy/15 text-navy" : "bg-white/10 text-white/60"
                    }`}
                  >
                    Soon
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-4">
          <p className="truncate text-[11px] text-white/50">{userEmail}</p>
          <div className="flex gap-2">
            <Link
              href="/pa/gallery"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2 text-xs font-medium text-white/90 hover:bg-white/10"
            >
              <ExternalLink size={13} /> Site
            </Link>
            <button
              type="button"
              onClick={onLogout}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-xs font-medium text-white hover:bg-white/20"
            >
              <LogOut size={13} /> Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-navy/10 bg-navy px-4 py-3 text-white shadow-sm md:hidden">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-gold">Ramgarh Sainian Admin</p>
            <p className="truncate text-[11px] text-white/65">{userEmail}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/pa/gallery"
              className="rounded-xl border border-white/20 px-2.5 py-1.5 text-xs font-medium text-white"
            >
              Gallery
            </Link>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              className="rounded-xl bg-white/10 p-2 text-white"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-navy/10 bg-white/95 pb-safe backdrop-blur-md md:hidden">
        {ADMIN_NAV_ITEMS.map((item) => {
          const Icon = TAB_ICON[item.id];
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium ${
                isActive ? "text-navy" : "text-navy/50"
              }`}
            >
              <span
                className={`rounded-full px-3 py-1 ${
                  isActive ? "bg-gold/30 text-navy" : ""
                }`}
              >
                <Icon size={18} />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
