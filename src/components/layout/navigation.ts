import {
  BadgeCheck,
  CalendarHeart,
  ChartLine,
  Flag,
  Images,
  LayoutDashboard,
  Megaphone,
  Package,
  Receipt,
  ScrollText,
  Settings2,
  ShieldCheck,
  CreditCard,
  TicketPercent,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { Permission } from "@/lib/api/types";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** Shown only to admins holding this permission. */
  permission: Permission;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

/** The dashboard's menu. Each entry is gated by the permission its page needs. */
export const navigation: NavSection[] = [
  {
    label: "General",
    items: [{ title: "Overview", href: "/", icon: LayoutDashboard, permission: "dashboard.view" }],
  },
  {
    label: "Community",
    items: [
      { title: "Users", href: "/users", icon: Users, permission: "users.view" },
      { title: "Verifications", href: "/verifications", icon: BadgeCheck, permission: "verifications.view" },
      { title: "Reports", href: "/reports", icon: Flag, permission: "reports.view" },
      { title: "Events", href: "/events", icon: CalendarHeart, permission: "events.view" },
      { title: "Media", href: "/media", icon: Images, permission: "media.view" },
    ],
  },
  {
    label: "Business",
    items: [
      { title: "Subscriptions", href: "/subscriptions", icon: CreditCard, permission: "subscriptions.view" },
      { title: "Products", href: "/products", icon: Package, permission: "subscriptions.view" },
      { title: "Promotions", href: "/promotions", icon: TicketPercent, permission: "promotions.view" },
      { title: "Announcements", href: "/announcements", icon: Megaphone, permission: "announcements.view" },
      { title: "App configs", href: "/configs", icon: Settings2, permission: "configs.view" },
    ],
  },
  {
    label: "Payments",
    items: [
      { title: "Orders", href: "/orders", icon: Receipt, permission: "payments.view" },
      { title: "Revenue", href: "/revenue", icon: ChartLine, permission: "payments.view" },
      { title: "Payment methods", href: "/payment-methods", icon: Wallet, permission: "payments.view" },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Admins", href: "/admins", icon: UserCog, permission: "admins.view" },
      { title: "Roles", href: "/roles", icon: ShieldCheck, permission: "roles.view" },
      { title: "Audit log", href: "/audit-logs", icon: ScrollText, permission: "audit.view" },
    ],
  },
];
