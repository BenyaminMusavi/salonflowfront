export const RouteAddress = {
  AUTH: {
    LOGIN: {
      BASE: "/auth/login",
    },
    /** Old sign-up page — only redirects to LOGIN («ورود یا ثبت‌نام»). */
    REGISTER: {
      BASE: "/auth/register",
    },
    /** «ورود با رمز عبور» — the secondary way in. */
    PASSWORD: {
      BASE: "/auth/password",
    },
    OTP: {
      BASE: "/auth/otp",
    },
    SET_PASSWORD: {
      BASE: "/auth/register/set-password",
    },
    RESET_PASSWORD: {
      BASE: "/auth/reset-password",
      VERIFY: "/auth/reset-password/verify",
      NEW_PASSWORD: "/auth/reset-password/new-password",
    },
    LOGOUT: {
      BASE: "/auth/logout",
    },
  },
  HOME: {
    BASE: "/",
  },
  PROFILE: {
    BASE: "/profile",
    SETTINGS: "/profile/settings",
    CHANGE_PASSWORD: "/profile/settings/change-password",
    EDIT_NAME: "/profile/settings/edit-name",
  },
  FAVORITES: {
    BASE: "/favorites",
  },
  SEARCH: {
    BASE: "/search",
  },
  RESERVATION: {
    BASE: "/reservation",
    DETAILS: (id: string | number) => `/reservation/${id}`,
  },
  SALONS: {
    DETAILS: (id: string | number) => `/salons/${id}`,
    BOOK: (id: string | number) => `/salons/${id}/book`,
    /** Canonical public salon page (share link / QR / public cards). Booking and API calls keep the Guid. */
    BY_USERNAME: (username: string) => `/s/${encodeURIComponent(username)}`,
    /**
     * Link to a salon page from a public list (cards, map): the canonical `/s/{username}`, so
     * internal links point at the indexed URL; the Guid route only when no username came back.
     */
    PAGE: (salon: { id: string; username?: string | null }) =>
      salon.username?.trim()
        ? `/s/${encodeURIComponent(salon.username.trim())}`
        : `/salons/${salon.id}`,
  },
  WALLET: {
    BASE: "/wallet",
  },
  NOTIFICATIONS: {
    BASE: "/notifications",
  },
  SUBSCRIPTIONS: {
    BASE: "/subscriptions",
  },
  ONBOARDING: {
    BASE: "/onboarding",
  },
  DASHBOARD: {
    BASE: "/dashboard",
    /** Owner hub: staff, services, schedules, salon profile, link, subscription. */
    SALON: "/dashboard/salon",
    SALON_PROFILE: "/dashboard/salon/info",
    SALON_PHOTOS: "/dashboard/salon/photos",
    SALON_BRANCHES: "/dashboard/salon/branches",
    SALON_SMS: "/dashboard/salon/sms",
    SALON_PAYOUT: "/dashboard/salon/payout",
    SALON_DIGIPAY: "/dashboard/salon/digipay",
    /** Staff hub: own appointments, own schedule. */
    ME: "/dashboard/me",
    ANALYTICS: "/dashboard/analytics",
    REPORTS: "/dashboard/reports",
    CATALOG: "/dashboard/catalog",
    PRODUCTS: "/dashboard/products",
    STAFF: "/dashboard/staff",
    SCHEDULES: "/dashboard/schedules",
    SCHEDULE_APPOINTMENT: (publicId: string) => `/dashboard/schedules/appointment/${encodeURIComponent(publicId)}`,
    FINANCE: "/dashboard/finance",
    Z_REPORT: "/dashboard/z-report",
    PAYOUTS: "/dashboard/payouts",
    NOTIFICATIONS: "/dashboard/notifications",
    SALON_INFO: "/dashboard/salon-info",
    MY_APPOINTMENTS: "/dashboard/my-appointments",
    CUSTOMERS: "/dashboard/customers",
    CUSTOMER_APPOINTMENTS: (customerPublicId: string) =>
      `/dashboard/customers/${customerPublicId}`,
    /** One person's page: appointments, schedule, services. */
    STAFF_DETAILS: (staffPublicId: string) => `/dashboard/staff/${staffPublicId}`,
  },
  GUIDES: {
    BASE: "/guides",
    DETAILS: (slug: string) => `/guides/${encodeURIComponent(slug)}`,
  },
  ADMIN: {
    SEO_GUIDES: "/admin/seo/guides",
    JOBS: "/admin/jobs",
    SEO_CACHE: "/admin/seo/cache",
    CANCELLATION_POLICIES: "/admin/cancellation-policies",
    PRICING_TEMPLATES: "/admin/pricing-templates",
    BASE: "/admin",
    SALONS_PENDING: "/admin/salons-pending",
    SALONS: "/admin/salons",
    REVIEWS: "/admin/reviews",
    CUSTOMER_MONEY: "/admin/customer-money",
    REPORTS: "/admin/reports",
    USERS: "/admin/users",
    SUBSCRIPTIONS: "/admin/subscriptions",
    PLATFORM_REPORTS: "/admin/platform-reports",
    APPOINTMENTS: "/admin/appointments",
  },
};
