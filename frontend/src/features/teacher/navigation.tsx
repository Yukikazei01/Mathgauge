"use client";

import { BookOpen, ClipboardCheck, ClipboardList, FileText, LayoutDashboard, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/teacher/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/teacher/students", label: "Learners", Icon: Users },
  { href: "/teacher/reviews", label: "Reviews", Icon: ClipboardCheck },
  { href: "/teacher/item-bank", label: "Item bank", Icon: BookOpen },
  { href: "/teacher/tests", label: "Custom tests", Icon: ClipboardList },
  { href: "/teacher/reports", label: "Reports", Icon: FileText },
];

export function TeacherNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Teacher workspace">
      <ul className="teacher-nav">
        {navigation.map(({ href, label, Icon }) => {
          const activeSection = pathname.startsWith(`${href}/`) ||
            (href === "/teacher/dashboard" && pathname.startsWith("/teacher/sessions/"));

          return (
            <li key={href}>
              <Link href={href} aria-current={pathname === href ? "page" : undefined} className={activeSection ? "current-section" : undefined}>
                <Icon size={18} aria-hidden="true" />{label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
