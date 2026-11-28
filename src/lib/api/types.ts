/**
 * Types of the admin API (dating-backend /api/admin). They mirror the Go DTOs
 * in internal/delivery/http/dto/admin; keep them in sync.
 */

export type UUID = string;
export type ISODate = string;

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

export interface PageQuery {
  page?: number;
  page_size?: number;
}

// ---- auth and RBAC -------------------------------------------------------

export type Permission =
  | "dashboard.view"
  | "users.view"
  | "users.manage"
  | "users.grant"
  | "verifications.view"
  | "verifications.review"
  | "reports.view"
  | "reports.manage"
  | "media.view"
  | "media.delete"
  | "configs.view"
  | "configs.manage"
  | "subscriptions.view"
  | "subscriptions.manage"
  | "events.view"
  | "events.manage"
  | "promotions.view"
  | "promotions.manage"
  | "announcements.view"
  | "announcements.manage"
  | "admins.view"
  | "admins.manage"
  | "roles.view"
  | "roles.manage"
  | "audit.view";

export interface RoleSummary {
  id: UUID;
  name: string;
  is_super: boolean;
}

export interface Admin {
  id: UUID;
  email: string;
  name: string;
  is_active: boolean;
  last_login_at?: ISODate;
  created_at: ISODate;
  role?: RoleSummary;
  /** 2FA is mandatory; false means it is set up on the admin's next sign-in. */
  two_factor_enabled: boolean;
}

export interface Me extends Admin {
  permissions: Permission[];
  is_super: boolean;
}

export interface Role {
  id: UUID;
  name: string;
  description: string;
  is_super: boolean;
  permissions: Permission[];
  admin_count?: number;
  created_at: ISODate;
}

export interface PermissionDefinition {
  key: Permission;
  group: string;
  description: string;
}

export interface Meta {
  permissions: PermissionDefinition[];
  consumable_types: string[];
  duration_types: string[];
  announcement_frequencies: AnnouncementFrequency[];
  announcement_audiences: AnnouncementAudience[];
  /** In-app destinations of an announcement's button; "{id}" stands for an ID. */
  announcement_app_targets: string[];
  media_purposes: MediaPurpose[];
}

// ---- media -------------------------------------------------------------------

export type MediaPurpose =
  "profile_photo" | "chat_attachment" | "verification_selfie" | "announcement_image" | "event_cover";
export type MediaKind = "image" | "gif" | "video" | "audio" | "file";

export interface Media {
  id: UUID;
  owner_id?: UUID;
  purpose: MediaPurpose;
  kind: MediaKind;
  visibility: "public" | "private";
  mime_type: string;
  size_bytes: number;
  width?: number;
  height?: number;
  duration_ms?: number;
  url: string;
  created_at: ISODate;
}

// ---- users -------------------------------------------------------------------

export type UserStatus = "onboarding" | "active" | "banned";

export interface UserListItem {
  id: UUID;
  full_name: string;
  email: string;
  status: UserStatus;
  is_premium: boolean;
  verified_at?: ISODate;
  banned_at?: ISODate;
  photo_url?: string;
  created_at: ISODate;
  last_active_at: ISODate;
  age: number;
  location_city?: string;
}

export interface Photo {
  id: UUID;
  is_main: boolean;
  media: Media;
}

export interface UserDetail extends UserListItem {
  bio: string;
  date_of_birth: ISODate;
  height_cm: number;
  gender?: string;
  location_country?: string;
  ban_reason?: string;
  photos: Photo[];
  subscription?: {
    plan_id: UUID;
    plan_name: string;
    started_at: ISODate;
    expired_at: ISODate;
    is_active: boolean;
  };
  consumables: Record<string, number>;
  interests: string[];
  device_count: number;
}

export interface UserFilters extends PageQuery {
  search?: string;
  status?: UserStatus;
  verified?: boolean;
  premium?: boolean;
}

// ---- verifications --------------------------------------------------------------

export type VerificationStatus = "pending" | "approved" | "rejected";
export type VerificationMode = "auto" | "manual";

export interface Verification {
  id: UUID;
  mode: VerificationMode;
  status: VerificationStatus;
  score?: number;
  review_note?: string;
  reviewed_at?: ISODate;
  reviewer?: Admin;
  created_at: ISODate;
  user?: UserListItem;
  selfie?: Media;
  /** Set once an admin deleted the selfie; `selfie` is then absent. */
  selfie_deleted_at?: ISODate;
  selfie_deleted_by?: Admin;
  profile_photos?: Photo[];
}

export type SelfieFilter = "kept" | "deleted";

export interface VerificationFilters extends PageQuery {
  status?: VerificationStatus;
  mode?: VerificationMode;
  user_id?: UUID;
  selfie?: SelfieFilter;
}

// ---- reports ---------------------------------------------------------------------

export type ReportStatus = "open" | "dismissed" | "actioned";
export type ReportReason = "fake_profile" | "inappropriate_content" | "harassment" | "scam" | "underage" | "other";

export interface ReportPerson {
  user_id: UUID;
  name: string;
}

export interface Report {
  id: UUID;
  created_at: ISODate;
  status: ReportStatus;
  reason: ReportReason;
  details: string;
  reporter: ReportPerson;
  /** Every report the reporter filed. */
  reporter_total: number;
  target: {
    entity_id: UUID;
    type: "user" | "group";
    /** Set when a user was reported. */
    user_id?: UUID;
    name: string;
    /** The group was disbanded or the account deleted since; the name is from the report. */
    deleted: boolean;
  };
  /** Open reports on the same user or group, from anyone. */
  open_on_target: number;
  from_chat: boolean;
  /** Set when reported from inside an event. */
  event?: { id: UUID; title: string };
  /** The report is about a comment in the event; the comment is the evidence. */
  from_comment: boolean;
  resolved_at?: ISODate;
  resolved_by?: string;
  resolution_note?: string;
  action_user?: ReportPerson;
}

export interface ReportMessage {
  sender_id: UUID;
  sender_name: string;
  from_reporter: boolean;
  type: "text" | "image" | "gif" | "video" | string;
  content?: string;
  sent_at: ISODate;
}

export interface ReportDetail extends Report {
  evidence: ReportMessage[];
  /** The reported user, or the members of the reported group. */
  members: UserListItem[];
}

export interface ReportFilters extends PageQuery {
  status?: ReportStatus;
  user_id?: UUID;
}

// ---- events ----------------------------------------------------------------------

export type EventStatus = "draft" | "published" | "ongoing" | "ended" | "cancelled";

export interface EventOrganizer {
  user_id: UUID;
  name: string;
  email: string;
  added_at: ISODate;
}

/** An event (named so it does not clash with the DOM's Event). */
export interface SwipeeEvent {
  id: UUID;
  title: string;
  description: string;
  location: string;
  cover?: Media;
  starts_at: ISODate;
  ends_at: ISODate;
  status: EventStatus;
  quota: number;
  max_quota: number;
  primary_color: string;
  secondary_color: string;
  participant_kind: string;
  /** In detail responses. */
  participant_count?: number;
  organizers?: EventOrganizer[];
  created_at: ISODate;
  published_at?: ISODate;
  started_at?: ISODate;
  ended_at?: ISODate;
  cancelled_at?: ISODate;
}

export interface EventFilters extends PageQuery {
  status?: EventStatus;
  search?: string;
}

export interface EventParticipant {
  entity_id: UUID;
  type: string;
  user_id?: UUID;
  name: string;
  age: number;
  photo_url?: string;
  is_verified: boolean;
  joined_at: ISODate;
}

export interface EventPerson {
  user_id: UUID;
  name: string;
}

export interface EventInvite {
  id: UUID;
  kind: "direct" | "link";
  status: "pending" | "accepted" | "declined" | "revoked";
  expired: boolean;
  created_at: ISODate;
  expires_at: ISODate;
  invitee?: EventPerson;
  used_by?: EventPerson;
}

export interface EventResult {
  rank: number;
  likes: number;
  entity_id: UUID;
  user_id?: UUID;
  name: string;
  photo_url?: string;
  reached_at: ISODate;
}

export interface EventComment {
  id: UUID;
  parent_id?: UUID;
  body: string;
  created_at: ISODate;
  author: EventPerson;
  target_entity_id: UUID;
  target_name: string;
  deleted_at?: ISODate;
  deleted_by?: string;
}

// ---- overview ------------------------------------------------------------------

export interface Overview {
  total_users: number;
  new_users: number;
  active_users: number;
  verified_users: number;
  banned_users: number;
  active_subscriptions: number;
  matches: number;
  new_matches: number;
  messages: number;
  new_messages: number;
  pending_verifications: number;
  period_days: number;
  signups: { day: ISODate; count: number }[];
  verification_mode: VerificationMode;
}

// ---- configs -------------------------------------------------------------------

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface ConfigEntry {
  key: string;
  value: JsonValue;
  description: string;
  options?: string[];
}

/** One rate limit the app declares, with its default and what applies now. */
export interface RateLimit {
  scope: string;
  /** Whom it counts: each signed-in user, or each address (routes without sign-in). */
  per: "user" | "ip";
  default_max: number;
  default_window_seconds: number;
  max: number;
  window_seconds: number;
  overridden: boolean;
}

/** The rate_limits config: overrides by scope. */
export type RateLimitOverrides = Record<string, { max: number; window_seconds?: number }>;

// ---- catalog -------------------------------------------------------------------

export interface PlanPrice {
  id?: UUID;
  duration_type: string;
  price: number;
  currency: string;
  external_slug: string;
}

export interface PlanFeature {
  id?: UUID;
  feature_key: string;
  display_title: string;
  category: string;
  icon: string;
  is_consumable: boolean;
  amount: number;
  is_active: boolean;
}

export interface Plan {
  id: UUID;
  name: string;
  is_active: boolean;
  /** Tier order, higher is more (Plus 1, Premium 2, Ultimate 3): a promotion never moves a subscriber down. */
  rank: number;
  prices: PlanPrice[];
  features: PlanFeature[];
}

export interface ConsumablePackage {
  id: UUID;
  name: string;
  item_type: string;
  amount: number;
  price: number;
  is_active: boolean;
}

export interface UserSubscription {
  id: UUID;
  user_id: UUID;
  plan_name: string;
  started_at: ISODate;
  expired_at: ISODate;
  is_active: boolean;
}

// ---- promotions ----------------------------------------------------------------

/** Derived by the backend: paused (not active), scheduled, running or ended. */
export type PromotionStatus = "running" | "scheduled" | "ended" | "paused";
export type PromotionTrigger = "code" | "registration";
export type ConsumableItem = "boost" | "crush";

export interface Promotion {
  id: UUID;
  name: string;
  description: string;
  trigger: PromotionTrigger;
  starts_at: ISODate | null;
  ends_at: ISODate | null;
  is_active: boolean;
  /** null: no limit. */
  max_total: number | null;
  max_per_user: number | null;
  status: PromotionStatus;
  redemption_count: number;
  code_count: number;
  created_at: ISODate;
}

export type PromotionReward =
  | { kind: "subscription"; plan_id: UUID; plan_name: string; days: number }
  | { kind: "consumable"; item_type: ConsumableItem; amount: number };

export interface PromoCode {
  id: UUID;
  code: string;
  /** The code's own limit; null: none (the promotion's limit still applies). */
  max_redemptions: number | null;
  is_active: boolean;
  redemption_count: number;
  created_at: ISODate;
}

export interface PromotionDetail extends Promotion {
  rewards: PromotionReward[];
  codes: PromoCode[];
}

/** What one reward actually gave a user. */
export type GrantedReward =
  | { kind: "subscription"; plan: string; days: number; until?: ISODate }
  | { kind: "consumable"; item_type: ConsumableItem; amount: number };

export interface PromotionRedemption {
  id: UUID;
  user_id: UUID;
  user_name: string;
  /** null for a registration promotion. */
  code: string | null;
  rewards: GrantedReward[];
  created_at: ISODate;
}

// ---- announcements -------------------------------------------------------------

export type AnnouncementStatus = "paused" | "scheduled" | "running" | "ended";
export type AnnouncementFrequency = "once" | "daily" | "every_open";
export type AnnouncementAudience = "all" | "free" | "premium" | "new_users";

/** A popup the app shows on start: news, what's new, events. */
export interface Announcement {
  id: UUID;
  title: string;
  body: string;
  image_url: string | null;
  media?: Media;
  /** Both set (a button) or both null. */
  cta_label: string | null;
  cta_target: string | null;
  starts_at: ISODate | null;
  ends_at: ISODate | null;
  frequency: AnnouncementFrequency;
  audience: AnnouncementAudience;
  /** Higher shows first. */
  priority: number;
  is_active: boolean;
  status: AnnouncementStatus;
  /** How many users have seen it. */
  view_count: number;
  created_at: ISODate;
  updated_at: ISODate;
}

// ---- audit ---------------------------------------------------------------------

export interface AuditLog {
  id: UUID;
  created_at: ISODate;
  admin?: Admin;
  action: string;
  target_type: string;
  target_id: string;
  details?: Record<string, unknown>;
  ip: string;
}

export interface AuditFilters extends PageQuery {
  action?: string;
  target_type?: string;
  target_id?: string;
  admin_id?: UUID;
}

/** One signed-in browser of an admin. */
export interface AdminSession {
  id: string;
  signed_in_at: string;
  last_active_at: string;
  expires_at: string;
  ip: string;
  user_agent: string;
  /** The session making the request. */
  current: boolean;
}

/** Who an app user blocked, and who blocked them (directly or via a group they are in). */
/** An install of the app a user signed in on. */
export interface UserDevice {
  id: string;
  device_id: string;
  platform: "ios" | "android" | "web";
  device_name: string;
  device_model: string;
  os_version: string;
  app_version: string;
  user_agent: string;
  last_ip: string;
  /** Whether it receives push notifications. */
  push: boolean;
  first_seen_at: string;
  last_login_at: string;
  last_seen_at: string;
  /** Set once the device signed out (or was signed out); null while signed in. */
  signed_out_at: string | null;
}

export interface UserBlocks {
  blocked: {
    entity_id: string;
    entity_type: "user" | "group";
    /** Set when a user was blocked, to link to them. */
    user_id?: string;
    name: string;
    created_at: string;
  }[];
  blocked_by: {
    user_id: string;
    name: string;
    /** Set when the block was on a group this user is in. */
    group_name?: string;
    created_at: string;
  }[];
}

/** A new 2FA secret to add to an authenticator app. */
export interface TwoFactorSetup {
  secret: string;
  otpauth_url: string;
  /** PNG data URL of the QR code. */
  qr_code: string;
}

export interface TwoFactorStatus {
  enabled_at?: ISODate | null;
  recovery_codes_left: number;
}
