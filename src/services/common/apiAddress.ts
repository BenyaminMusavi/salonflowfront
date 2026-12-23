export const API_BASE_URL = process.env.NEXT_PUBLIC_API_DOMAIN;
export const API_ADDRESS = {
  SMS_PACKAGES: {
    SUMMARY: (monthsAgo: number) => "/api/sms-packages/summary?monthsAgo=" + monthsAgo,
    START_PAYMENT: "/api/sms-packages/payment",
    PAYMENT_STATUS: (id: string) => "/api/sms-packages/payment/" + encodeURIComponent(id),
  },
  CUSTOMER_MONEY: {
    DEPOSIT: (id: string) => `/api/appointments/${id}/online-deposit`,
    DISPUTE: (id: string) => `/api/appointments/${id}/online-deposit/dispute`,
    POLICY: (id: string) => `/api/appointments/${id}/online-deposit/dispute-policy`,
    CREDITS: "/api/wallets/me/refund-credits",
    WITHDRAWAL: (id: string) => `/api/wallets/me/refund-credits/${id}/withdrawal`,
    WITHDRAWAL_CODE: (id: string) => `/api/wallets/me/refund-credits/${id}/withdrawal/send-code`,
    WITHDRAWAL_CONFIRM: (id: string) => `/api/wallets/me/refund-credits/${id}/withdrawal/confirm`,
    SALON_DIGIPAY: (id: string) => `/api/salons/${id}/digipay`,
    SALON_PAYOUT_ACCOUNT: (id: string) => `/api/salons/${id}/payout-account`,
    ADMIN_DISPUTES: "/api/admin/appointment-payment-disputes",
    ADMIN_DISPUTE: (id: string, operation: "review" | "refund-proposal" | "refund-payments" | "refund-approval") =>
      `/api/admin/appointment-payment-disputes/${id}/${operation}`,
    ADMIN_OPERATIONS: (queue: "attempts" | "refunds" | "digipay-deliveries") => `/api/admin/payment-operations/${queue}`,
    ADMIN_DIGIPAY_VERIFY: "/api/admin/payment-operations/digipay/verify",
    ADMIN_WITHDRAWALS: "/api/admin/refund-withdrawals",
    ADMIN_WITHDRAWAL_PROCESS: (id: string) => `/api/admin/refund-withdrawals/${id}/process`,
    ADMIN_SETTLEMENT_PAYMENT: (id: string, operation?: "receipt" | "fee-return" | "zibal-candidates") =>
      `/api/admin/salon-settlement/payments/${id}${operation ? `/${operation}` : ""}`,
    ADMIN_SETTLEMENT_STATEMENT: (id: string, operation?: "payout" | "payout-review" | "revision") =>
      `/api/admin/salon-settlement/statements/${id}${operation ? `/${operation}` : ""}`,
    ADMIN_SETTLEMENT_CLOSE: (id: string) => `/api/admin/salon-settlement/statements/close/${id}`,
  },
    HOME: {
    SERVICES: "/api/home/services",
    SALONS: "/api/home/salons",
  },
  
   AUTH: {
    SEND_OTP: "/api/auth/send-otp",
    VERIFY_OTP: "/api/auth/verify-otp",
    LOGIN_PASSWORD: "/api/auth/login-password",
    SET_PASSWORD: "/api/auth/set-password",
    FORGET_PASSWORD: "/api/auth/forget-password",
    VERIFY_RESET_CODE: "/api/auth/verify-reset-code",
    RESET_PASSWORD: "/api/auth/reset-password",
    REFRESH: "/api/auth/refresh",
    LOGOUT: "/api/auth/logout",
    ME: "/api/auth/me",
    /** What the caller may do in the active panel salon (needs X-Salon-Id). */
    CAPABILITIES: "/api/auth/me/capabilities",
    PROFILE: "/api/auth/profile",
  },

  SERVICE_TYPE: {
    BASE: "/api/service-type",
    BY_ID: (id: number) => `/api/service-type/${id}`,
    MENU: "/api/catalog/service-menu",
  },
  BUSINESS_TYPE: {
    BASE: "/api/business-types",
  },
  CONSULTATION: {
    SALON: (appointmentPublicId: string) => `/api/consultations/by-appointment/${appointmentPublicId}`,
    MINE: (appointmentPublicId: string) => `/api/consultations/mine/by-appointment/${appointmentPublicId}`,
    DECLINE_QUOTE: (quotePublicId: string) => `/api/consultations/mine/quotes/${quotePublicId}/decline`,
    OUTCOME: (consultationPublicId: string) => `/api/consultations/${consultationPublicId}/outcome`,
  },

  SALON: {
    BASE: "/api/salons",
    APPROVED: "/api/salons",
    MAP: "/api/salons/map",
    BY_ID: (id: string | number) => `/api/salons/${id}`,
    BY_USERNAME: (username: string) =>
      `/api/salons/by-username/${encodeURIComponent(username)}`,
    USERNAME_AVAILABILITY: "/api/salons/username-availability",
    BRANCH_SERVICES: (branchPublicId: string) =>
      `/api/salons/branches/${branchPublicId}/services`,
    BRANCH_PRODUCTS: (branchPublicId: string) =>
      `/api/salons/branches/${branchPublicId}/products`,
    BRANCH_PRODUCT_CATEGORIES: (branchPublicId: string) =>
      `/api/salons/branches/${branchPublicId}/product-categories`,
    BRANCH_PRODUCT: (branchPublicId: string, productPublicId: string) =>
      `/api/salons/branches/${branchPublicId}/products/${productPublicId}`,
    BRANCH_AVAILABLE_DATES: (branchPublicId: string) =>
      `/api/salons/branches/${branchPublicId}/available-dates`,
    BRANCH_STAFF_AVAILABILITY: (branchPublicId: string) =>
      `/api/salons/branches/${branchPublicId}/staff-availability`,
    BRANCH_CALCULATE_PRICE: (branchPublicId: string) =>
      `/api/salons/branches/${branchPublicId}/calculate-price`,
    SAVE_BASIC_INFO: "/api/salons/save-basic-info",
    ONBOARDING_DRAFT: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/onboarding-draft`,
    SAVE_BRANCHES: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/save-branches`,
    SAVE_SERVICES: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/save-services`,
    SAVE_STAFF: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/save-staff`,
    STAFF_ROSTER: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/staff`,
    ACCEPT_STAFF_INVITATION: (salonPublicId: string, staffPublicId: string) =>
      `/api/salons/${salonPublicId}/staff/${staffPublicId}/accept-invitation`,
    REJECT_STAFF_INVITATION: (salonPublicId: string, staffPublicId: string) =>
      `/api/salons/${salonPublicId}/staff/${staffPublicId}/reject-invitation`,
    SAVE_MEDIAS: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/save-medias`,
    SAVE_MY_SCHEDULE: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/save-my-schedule`,
    SUBMIT_FOR_REVIEW: (salonPublicId: string) =>
      `/api/salons/${salonPublicId}/submit-for-review`,
  },

  /** Branch amenity catalog (public). */
  AMENITIES: {
    LIST: "/api/amenities",
  },

  LOCATIONS: {
    PROVINCES: "/api/locations/provinces",
    /** `?provincePublicId=` (all cities of it) or `?search=` (whole country); neither = the 30 biggest cities. */
    CITIES: "/api/locations/cities",
    DISTRICTS: (cityPublicId: string) => `/api/locations/cities/${cityPublicId}/districts`,
    /** Logged-in user's manually chosen city/district (never GPS). GET 204 = nothing saved. */
    PREFERENCE: "/api/users/me/location-preference",
  },

  FAVORITES: {
    BASE: "/api/favorites",
    BY_SALON: (salonPublicId: string) => `/api/favorites/${salonPublicId}`,
  },

  CATALOG: {
    OFFERINGS: "/api/catalog/offerings",
    OFFERING_BY_ID: (id: number) => `/api/catalog/offerings/${id}`,
    OFFERING_ACTIVE: (id: number) => `/api/catalog/offerings/${id}/active`,
    PRICING_RULES: "/api/catalog/pricing-rules",
    PRICING_RULE_BY_ID: (id: number) => `/api/catalog/pricing-rules/${id}`,
    STAFF_SERVICES: (staffMemberId: number) =>
      `/api/catalog/staff/${staffMemberId}/services`,
    OFFERING_STAFF: (offeringId: number) => `/api/catalog/offerings/${offeringId}/staff`,
    OFFERING_STAFF_MEMBER: (offeringId: number, staffMemberId: number) =>
      `/api/catalog/offerings/${offeringId}/staff/${staffMemberId}`,
  },

  /** Salon retail products (panel; needs X-Salon-Id). Writes are owner-only. */
  SALON_PRODUCTS: {
    BASE: "/api/salon-products",
    CATEGORIES: "/api/salon-products/categories",
    BY_ID: (publicId: string) => `/api/salon-products/${publicId}`,
    ACTIVE: (publicId: string) => `/api/salon-products/${publicId}/active`,
    PHOTO: (publicId: string, photoPublicId: string) =>
      `/api/salon-products/${publicId}/photos/${photoPublicId}`,
    BRANCH: (publicId: string, branchPublicId: string) =>
      `/api/salon-products/${publicId}/branches/${branchPublicId}`,
  },

  /** The active panel salon (resolved from `X-Salon-Id`). */
  SALON_PANEL: {
    PROFILE: "/api/salon/profile",
    BRANCHES: "/api/salon/branches",
    BRANCH: (publicId: string) => `/api/salon/branches/${publicId}`,
    BRANCH_REMOVAL_IMPACT: (publicId: string) => `/api/salon/branches/${publicId}/removal-impact`,
    GALLERY_ORDER: "/api/salon/media/gallery/order",
  },

  /** Panel staff management (owner) + "who am I" and team schedule. */
  STAFF: {
    BASE: "/api/staff",
    ME: "/api/staff/me",
    INVITATIONS: "/api/staff/invitations",
    BY_ID: (publicId: string) => `/api/staff/${publicId}`,
    REMOVAL_IMPACT: (publicId: string) => `/api/staff/${publicId}/removal-impact`,
    RESEND_INVITATION: (publicId: string) => `/api/staff/${publicId}/resend-invitation`,
    SCHEDULE_HISTORY: "/api/schedules/history",
    SALON_HOURS_OVERRIDES: "/api/schedules/salon-overrides",
    SALON_WEEKLY_HOURS: "/api/schedules/salon-weekly",
    SALON_CLOSURES: "/api/schedules/closures",
    HOURLY_LEAVE_POLICY: "/api/schedules/hourly-leave-policy",
    TIME_BLOCKS: (publicId: string) => `/api/staff/${publicId}/schedule/time-blocks`,
    WEEKLY_PREVIEW: (publicId: string) => `/api/staff/${publicId}/schedule/weekly/preview`,
    WEEKLY: (publicId: string) => `/api/staff/${publicId}/schedule/weekly`,
    EXCEPTION_PREVIEW: (publicId: string) => `/api/staff/${publicId}/schedule/exceptions/preview`,
    EXCEPTIONS: (publicId: string) => `/api/staff/${publicId}/schedule/exceptions`,
    TEAM_SCHEDULE: "/api/schedules/team",
  },

  STAFF_PROFILE: {
    BY_SALON_FOR_SERVICES: (salonId: number | string) =>
      `/api/staff-profiles/by-salon/${salonId}/for-services`,
  },

  BOOKING: {
    SLOTS: "/api/booking/slots",
    /** Earliest free slot across the staff who perform the chosen services (booking «اولین نوبت»). */
    FIRST_AVAILABLE: "/api/booking/first-available",
    CREATE: "/api/booking/create",
    TERMS_PREVIEW: "/api/booking/terms-preview",
  },

  APPOINTMENTS: {
    PRICE_CHANGES: (id: string) => `/api/appointments/${id}/price-changes`,
    PRICE_CHANGE_VIEW: (id: string, owner: boolean) => `/api/appointments/${id}/price-changes/${owner ? "manage" : "mine"}`,
    PRICE_CHANGE_ACTION: (id: string, change: string, action: "decision" | "finalize") =>
      `/api/appointments/${id}/price-changes/${change}/${action}`,
    ME: "/api/appointments/me",
    SALON_DELAY: (id: string) => `/api/appointments/${id}/salon-delay`,
    RESCHEDULE_PROPOSAL: (id: string, proposalId?: string) =>
      `/api/appointments/${id}/reschedule-proposal` + (proposalId ? `/${proposalId}` : ""),
    ACCEPT_RESCHEDULE_PROPOSAL: (id: string, proposalId: string) =>
      `/api/appointments/${id}/reschedule-proposal/${proposalId}/accept`,
    ME_BY_ID: (appointmentPublicId: string) =>
      `/api/appointments/me/${appointmentPublicId}`,
    CANCEL: (id: string | number) => `/api/appointments/${id}/cancel`,
    SALON_LIST: "/api/appointments",
    CREATE: "/api/appointments",
    QUICK_BOOK: "/api/appointments/quick-book",
    CHECK_IN: (id: number) => `/api/appointments/${id}/check-in`,
    COMPLETE: (id: number) => `/api/appointments/${id}/complete`,
    NO_SHOW: (id: number) => `/api/appointments/${id}/no-show`,
    RESCHEDULE: (id: number) => `/api/appointments/${id}/reschedule`,
    STAFF_DAY_BOARD: (staffMemberId: number) =>
      `/api/appointments/staff/${staffMemberId}/day-board`,
    BRANCH_DAY_BOARD: (branchPublicId: string) =>
      `/api/appointments/branch/${branchPublicId}/day-board`,
    STAFF_ME: "/api/appointments/staff/me",
    BY_CUSTOMER: (customerPublicId: string) =>
      `/api/appointments/customer/${customerPublicId}`,
    BY_STAFF: (staffPublicId: string) =>
      `/api/appointments/staff/${staffPublicId}`,
    /** Day-by-day salon agenda with customer, services and payment status (one request). */
    AGENDA: "/api/appointments/agenda",
    SALON_DETAILS: (publicId: string) => `/api/appointments/${publicId}/salon-details`,
    SALON_AVAILABILITY: "/api/appointments/salon-availability",
    /** Guid lifecycle routes (salon side). */
    ACTION: (
      publicId: string,
      action:
        | "check-in"
        | "complete"
        | "no-show"
        | "cancel"
        | "reschedule"
        | "undo-status"
        | "undo-no-show"
        | "automatic-closure-exception"
        | "checkout"
    ) =>
      `/api/appointments/${publicId}/${action}`,
    INTERNAL_NOTE: (publicId: string) => `/api/appointments/${publicId}/internal-note`,
    /** GET status / POST record a deposit the salon received (owner side). */
    DEPOSIT: (publicId: string) => `/api/appointments/${publicId}/deposit`,
  },

  REVIEWS: {
    BASE: "/api/reviews",
    BY_ID: (id: number) => `/api/reviews/${id}`,
    PENDING: "/api/reviews/pending",
    /** The caller's own salon review for one of their appointments (numeric id); 204 when there is none yet. */
    BY_APPOINTMENT: (appointmentId: number) => `/api/reviews/by-appointment/${appointmentId}`,
    APPROVE: (id: number) => `/api/reviews/${id}/approve`,
    REJECT: (id: number) => `/api/reviews/${id}/reject`,
    REPLY_APPROVE: (reviewId: number) => `/api/reviews/${reviewId}/reply/approve`,
    REPLY_REJECT: (reviewId: number) => `/api/reviews/${reviewId}/reply/reject`,
  },

  SALON_REPORTS: {
    BASE: "/api/salon-reports",
    PENDING: "/api/salon-reports/pending",
    INVESTIGATE: (id: number) => `/api/salon-reports/${id}/investigate`,
    RESOLVE: (id: number) => `/api/salon-reports/${id}/resolve`,
    DISMISS: (id: number) => `/api/salon-reports/${id}/dismiss`,
  },

  SUBSCRIPTIONS: {
    PLANS: "/api/subscriptions/plans",
    ME: "/api/subscriptions/me",
    ENTITLEMENT: "/api/subscriptions/me/entitlement",
    ENTITLEMENT_BY_SALON: "/api/subscriptions/entitlement/salon",
    CANCEL: "/api/subscriptions/cancel",
    RESUME_REQUEST: "/api/subscriptions/resume-request",
    CHECKOUT: "/api/subscriptions/checkout",
    CHECKOUT_PREVIEW: "/api/subscriptions/checkout/preview",
    INVOICES_ME: "/api/subscriptions/invoices/me",
    INVOICE_MARK_PAID: (invoiceId: number) =>
      `/api/subscriptions/invoices/${invoiceId}/mark-paid`,
    PROMOS: "/api/subscriptions/promos",
    PROMO_BY_ID: (promoId: number) => `/api/subscriptions/promos/${promoId}`,
    PROMO_ACTIVATE: (promoId: number) => `/api/subscriptions/promos/${promoId}/activate`,
    PROMO_DEACTIVATE: (promoId: number) => `/api/subscriptions/promos/${promoId}/deactivate`,
  },

  CUSTOMERS: {
    BASE: "/api/customers",
    BY_ID: (id: number) => `/api/customers/${id}`,
    /** Salon-side customer file by Customer.PublicId (GET / PATCH fullName + note). */
    BY_PUBLIC_ID: (publicId: string) => `/api/customers/${publicId}`,
  },

  WORKING_SCHEDULES: {
    BASE: "/api/working-schedules",
    BY_STAFF: (staffMemberId: number) =>
      `/api/working-schedules/staff/${staffMemberId}`,
    BY_ID: (id: number) => `/api/working-schedules/${id}`,
  },

  SPECIAL_SCHEDULES: {
    BASE: "/api/special-schedules",
    BY_STAFF: (staffMemberId: number) =>
      `/api/special-schedules/staff/${staffMemberId}`,
    BY_ID: (id: number) => `/api/special-schedules/${id}`,
    UPDATE_PREVIEW: (id: number) => `/api/special-schedules/${id}/update-preview`,
    DELETE_PREVIEW: (id: number) => `/api/special-schedules/${id}/delete-preview`,
  },

  INVOICES: {
    BASE: "/api/invoices",
    BY_ID: (id: number) => `/api/invoices/${id}`,
    FROM_APPOINTMENT: (appointmentId: number) =>
      `/api/invoices/from-appointment/${appointmentId}`,
    ADD_ITEM: (id: number) => `/api/invoices/${id}/items`,
    DELETE_ITEM: (id: number, itemId: number) =>
      `/api/invoices/${id}/items/${itemId}`,
    CANCEL: (id: number) => `/api/invoices/${id}/cancel`,
  },

  PAYMENTS: {
    BASE: "/api/payments",
    REFUND: "/api/payments/refund",
    BY_INVOICE: (invoiceId: number) => `/api/payments/by-invoice/${invoiceId}`,
  },

  WALLETS: {
    BASE: "/api/wallets",
    ME: "/api/wallets/me",
    ME_TRANSACTIONS: "/api/wallets/me/transactions",
  },

  TIPS: {
    BASE: "/api/tips",
    BY_APPOINTMENT: (appointmentId: number) =>
      `/api/tips/by-appointment/${appointmentId}`,
  },

  REPORTS: {
    Z_REPORT: "/api/reports/z-report",
    DASHBOARD_SUMMARY: "/api/reports/dashboard-summary",
    /** Headline numbers with the previous period and % change. */
    OVERVIEW: "/api/reports/overview",
    REVENUE_BY_METHOD: "/api/reports/revenue-by-method",
    REVENUE_BY_SERVICE: "/api/reports/revenue-by-service",
    REVENUE_BY_BRANCH: "/api/reports/revenue-by-branch",
    REVENUE_BY_DAY: "/api/reports/revenue-by-day",
    OUTSTANDING: "/api/reports/outstanding",
    APPOINTMENT_FUNNEL: "/api/reports/appointment-funnel",
    STAFF_PERFORMANCE: "/api/reports/staff-performance",
    PEAK_HOURS: "/api/reports/peak-hours",
    FILL_RATE: "/api/reports/fill-rate",
    CUSTOMERS_SUMMARY: "/api/reports/customers/summary",
    CUSTOMERS_TOP: "/api/reports/customers/top",
    CUSTOMERS_AT_RISK: "/api/reports/customers/at-risk",
    EXPORT: "/api/reports/export",
    DAILY_SNAPSHOTS: "/api/reports/daily-snapshots",
  },

  EARNINGS: {
    BASE: "/api/earnings",
    APPROVE: (id: number) => `/api/earnings/${id}/approve`,
  },

  PAYOUTS: {
    BASE: "/api/payouts",
    BY_ID: (id: number) => `/api/payouts/${id}`,
    BY_STAFF: (staffMemberId: number) => `/api/payouts/by-staff/${staffMemberId}`,
    APPROVE: (id: number) => `/api/payouts/${id}/approve`,
    MARK_PAID: (id: number) => `/api/payouts/${id}/mark-paid`,
    VOID: (id: number) => `/api/payouts/${id}/void`,
    /** Every staff member's earned / share / ready-to-pay for a period (owner). */
    OVERVIEW: "/api/payouts/overview",
    /** Amount a payout for one person and period would make; send its periodStart/End to POST. */
    PREVIEW: "/api/payouts/preview",
    /** The caller's own earnings and payouts (staff). */
    MY_EARNINGS: "/api/staff/me/earnings",
  },

  COMMISSION: {
    PLANS: "/api/commission/plans",
    PLAN_BY_ID: (id: number) => `/api/commission/plans/${id}`,
    RULES: (planId: number) => `/api/commission/plans/${planId}/rules`,
    RULE_BY_ID: (planId: number, ruleId: number) =>
      `/api/commission/plans/${planId}/rules/${ruleId}`,
  },

  NOTIFICATIONS: {
    BASE: "/api/notifications",
    READ: (id: number) => `/api/notifications/${id}/read`,
    READ_ALL: "/api/notifications/read-all",
    UNREAD_COUNT: "/api/notifications/unread-count",
  },

  MEDIA: {
    UPLOAD: (entityType: number, entityPublicId: string) =>
      `/api/Media/upload/${entityType}/${entityPublicId}`,
  },

  PRICING_TEMPLATES: {
    ADMIN: "/api/admin/pricing-templates",
    ADMIN_BY_ID: (id: string) => `/api/admin/pricing-templates/${id}`,
    BY_SERVICE_TYPE: (id: string) => `/api/catalog/pricing-templates/${id}`,
  },
  CANCELLATION_POLICIES: {
    ADMIN: "/api/admin/cancellation-policies",
    ADMIN_BY_ID: (id: string) => `/api/admin/cancellation-policies/${id}`,
    SALON: "/api/salon/cancellation-policies",
    SETTINGS: "/api/salon/cancellation-policies/settings",
    OFFERING: (id: string) => `/api/salon/cancellation-policies/settings/offerings/${id}`,
  },
  SEO_GUIDES: {
    PUBLIC: "/api/seo/guides",
    PUBLIC_GUIDE: (slug: string) => `/api/seo/guides/${encodeURIComponent(slug)}`,
    ADMIN: "/api/admin/seo/guides",
    HISTORY: (slug: string) => `/api/admin/seo/guides/${encodeURIComponent(slug)}`,
    DRAFT: (slug: string) => `/api/admin/seo/guides/${encodeURIComponent(slug)}/draft`,
    PUBLICATION: (slug: string) => `/api/admin/seo/guides/${encodeURIComponent(slug)}/publication`,
  },
  ADMIN: {
    JOBS: "/api/admin/jobs",
    SEO_CACHE: "/api/admin/seo/cache",
    SEO_CACHE_RETRY: (id: string) => `/api/admin/seo/cache/${encodeURIComponent(id)}/retry`,
    DASHBOARD_SUMMARY: "/api/admin/dashboard/summary",
    SALONS: "/api/admin/salons",
    SALON_BY_ID: (publicId: string) => `/api/admin/salons/${publicId}`,
    SALON_APPROVE: (publicId: string) => `/api/admin/salons/${publicId}/approve`,
    SALON_REJECT: (publicId: string) => `/api/admin/salons/${publicId}/reject`,
    SALON_SUSPEND: (publicId: string) => `/api/admin/salons/${publicId}/suspend`,
    SALON_ONLINE_DEPOSIT_PAYMENT: (publicId: string) =>
      `/api/admin/salons/${publicId}/online-deposit-payment`,
    SALON_RESTORE: (publicId: string) => `/api/admin/salons/${publicId}/restore`,
    /** GET: read-only review before correcting a no-show. */
    APPOINTMENT_NO_SHOW_REVIEW: (appointmentPublicId: string) =>
      `/api/admin/appointments/${appointmentPublicId}/no-show-review`,
    /** POST: correct a no-show without the 24 h limit (reason required; legacy rows also need servicePublicIds). */
    APPOINTMENT_REVERT_NO_SHOW: (appointmentPublicId: string) =>
      `/api/admin/appointments/${appointmentPublicId}/revert-no-show`,
    MEDIA_HIDE: (mediaId: number) => `/api/admin/media/${mediaId}/hide`,
    MEDIA_UNHIDE: (mediaId: number) => `/api/admin/media/${mediaId}/unhide`,
    USERS: "/api/admin/users",
    USER_BY_ID: (userPublicId: string) => `/api/admin/users/${userPublicId}`,
    USER_BLOCK: (userPublicId: string) => `/api/admin/users/${userPublicId}/block`,
    USER_UNBLOCK: (userPublicId: string) => `/api/admin/users/${userPublicId}/unblock`,
    SUBSCRIPTIONS: "/api/admin/subscriptions",
    SUBSCRIPTION_INVOICES: "/api/admin/subscriptions/invoices",
    SUBSCRIPTION_REJECT_RESUME: (subscriptionPublicId: string) =>
      `/api/admin/subscriptions/${subscriptionPublicId}/reject-resume`,
    SUBSCRIPTION_APPROVE_RESUME: (subscriptionPublicId: string) =>
      `/api/admin/subscriptions/${subscriptionPublicId}/approve-resume`,
    SUBSCRIPTION_PLANS: "/api/admin/subscription-plans",
    SUBSCRIPTION_PLAN_BY_ID: (planPublicId: string) =>
      `/api/admin/subscription-plans/${planPublicId}`,
    SUBSCRIPTION_PLAN_ACTIVATE: (planPublicId: string) =>
      `/api/admin/subscription-plans/${planPublicId}/activate`,
    SUBSCRIPTION_PLAN_DEACTIVATE: (planPublicId: string) =>
      `/api/admin/subscription-plans/${planPublicId}/deactivate`,
    SUBSCRIPTION_PLAN_DISCOUNT: (planPublicId: string) =>
      `/api/admin/subscription-plans/${planPublicId}/discount`,
    PLATFORM_REPORTS_PROMO: "/api/admin/platform-reports/promo-performance",
    PLATFORM_REPORTS_REFERRAL: "/api/admin/platform-reports/referral-performance",
    PLATFORM_REPORTS_CONVERSIONS: "/api/admin/platform-reports/conversions",
    PLATFORM_REPORTS_EXPORT: "/api/admin/platform-reports/export",
  },
};

