import {
  GaugeIcon,
  StorefrontIcon,
  BuildingsIcon,
  ChatCircleTextIcon,
  WarningIcon,
  UsersIcon,
  CreditCardIcon,
  ChartBarIcon,
  CalendarCheckIcon,
  type Icon,
} from "@phosphor-icons/react";
import { RouteAddress } from "@/shared/data/routeAddress";

export type AdminNavItem = {
  id: string;
  label: string;
  /** null = page not built yet; rendered as a disabled row instead of a link. */
  href: string | null;
  icon: Icon;
};

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: "salon-sms", label: "پیامک سالن‌ها", href: RouteAddress.ADMIN.SALON_SMS, icon: ChatCircleTextIcon },
  { id: "seo-guides", label: "محتوا و سئوی راهنماها", href: RouteAddress.ADMIN.SEO_GUIDES, icon: ChartBarIcon },
  { id: "seo-cache", label: "صف پاک‌سازی کش سئو", href: RouteAddress.ADMIN.SEO_CACHE, icon: GaugeIcon },
  { id: "customer-money", label: "عملیات مالی مشتریان", href: RouteAddress.ADMIN.CUSTOMER_MONEY, icon: CreditCardIcon },
  { id: "cancellation-policies", label: "سیاست‌های لغو", href: RouteAddress.ADMIN.CANCELLATION_POLICIES, icon: CalendarCheckIcon },
  { id: "pricing-templates", label: "قالب‌های تعرفه", href: RouteAddress.ADMIN.PRICING_TEMPLATES, icon: CreditCardIcon },
  { id: "dashboard", label: "داشبورد", href: RouteAddress.ADMIN.BASE, icon: GaugeIcon },
  {
    id: "salons-pending",
    label: "تأیید سالن‌های جدید",
    href: RouteAddress.ADMIN.SALONS_PENDING,
    icon: StorefrontIcon,
  },
  {
    id: "salons",
    label: "مدیریت و تعلیق سالن‌ها",
    href: RouteAddress.ADMIN.SALONS,
    icon: BuildingsIcon,
  },
  {
    id: "reviews",
    label: "نظرات و پاسخ‌ها",
    href: RouteAddress.ADMIN.REVIEWS,
    icon: ChatCircleTextIcon,
  },
  {
    id: "reports",
    label: "گزارش‌های سوءرفتار",
    href: RouteAddress.ADMIN.REPORTS,
    icon: WarningIcon,
  },
  {
    id: "users",
    label: "کاربران و دسترسی‌ها",
    href: RouteAddress.ADMIN.USERS,
    icon: UsersIcon,
  },
  {
    id: "subscriptions",
    label: "اشتراک و صورتحساب",
    href: RouteAddress.ADMIN.SUBSCRIPTIONS,
    icon: CreditCardIcon,
  },
  {
    id: "platform-reports",
    label: "گزارش‌های پلتفرم",
    href: RouteAddress.ADMIN.PLATFORM_REPORTS,
    icon: ChartBarIcon,
  },
  {
    id: "appointments",
    label: "اصلاح «مراجعه نکرد»",
    href: RouteAddress.ADMIN.APPOINTMENTS,
    icon: CalendarCheckIcon,
  },
];
