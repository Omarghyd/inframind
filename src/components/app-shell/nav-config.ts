import type { OrgRole } from "@/lib/types/domain";
import {
  LayoutDashboard, ShieldAlert, ClipboardList, Users, BookOpen, MessagesSquare, Award,
  UserCog, Building2, ShieldCheck, Mic,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: OrgRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["org_admin", "knowledge_manager", "subject_matter_expert", "employee"] },
  { href: "/risks", label: "Knowledge Risk Register", icon: ShieldAlert, roles: ["org_admin", "knowledge_manager"] },
  { href: "/programmes", label: "Programmes", icon: ClipboardList, roles: ["org_admin", "knowledge_manager", "subject_matter_expert"] },
  { href: "/experts", label: "Experts", icon: Users, roles: ["org_admin", "knowledge_manager", "subject_matter_expert"] },
  { href: "/interviews", label: "Interviews", icon: Mic, roles: ["org_admin", "knowledge_manager", "subject_matter_expert"] },
  { href: "/library", label: "Knowledge Library", icon: BookOpen, roles: ["org_admin", "knowledge_manager", "subject_matter_expert", "employee"] },
  { href: "/ask", label: "Ask InfraMind", icon: MessagesSquare, roles: ["org_admin", "knowledge_manager", "subject_matter_expert", "employee"] },
  { href: "/contributions", label: "Contribution", icon: Award, roles: ["org_admin", "knowledge_manager", "subject_matter_expert", "employee"] },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/admin/users", label: "Users", icon: UserCog, roles: ["org_admin"] },
  { href: "/admin/organisation", label: "Organisation settings", icon: Building2, roles: ["org_admin"] },
  { href: "/admin/security", label: "Security & governance", icon: ShieldCheck, roles: ["org_admin", "knowledge_manager"] },
];
