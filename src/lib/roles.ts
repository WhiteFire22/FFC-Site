// Fantasy Forge Role-Based Access Control (RBAC) System
// Provides strict role validation, capabilities matrix, and security helpers.

export type UserRole = 'admin' | 'blogger' | 'developer' | 'customer';

export interface RoleDefinition {
  id: UserRole;
  title: string;
  guildTitle: string;
  badgeLabel: string;
  badgeColor: {
    bg: string;
    text: string;
    border: string;
  };
  description: string;
  summary: string;
  permissions: string[];
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  admin: {
    id: 'admin',
    title: 'Administrator',
    guildTitle: 'Guild Master & High Council',
    badgeLabel: 'Admin / Guild Master',
    badgeColor: {
      bg: 'bg-amber-500/15 dark:bg-amber-500/20',
      text: 'text-amber-700 dark:text-amber-400',
      border: 'border-amber-500/30 dark:border-amber-500/40'
    },
    description: 'Supreme authority across the entire realm. Can assign and revoke roles, manage finances, access order fulfillment, security audits, products, site builder, and blog chronicles.',
    summary: 'Full master access: Role Assignment, Store, Finance, Orders, Blog, Developer tools.',
    permissions: [
      'manage_roles',
      'manage_store',
      'view_finance',
      'manage_orders',
      'manage_customers',
      'write_blog',
      'publish_blog',
      'use_page_builder',
      'run_security_audit',
      'moderate_comments',
      'manage_coupons',
      'manage_media_library'
    ]
  },
  blogger: {
    id: 'blogger',
    title: 'Blogger / Scribe',
    guildTitle: 'Grand Scribe of the Archive',
    badgeLabel: 'Blogger / Scribe',
    badgeColor: {
      bg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
      text: 'text-emerald-700 dark:text-emerald-400',
      border: 'border-emerald-500/30 dark:border-emerald-500/40'
    },
    description: 'Dedicated chronicle authors and content creators. Can write, edit, draft, delete, and publish blog articles, change cover imagery, moderate discussions, and curate lore.',
    summary: 'Content authority: Blog articles, drafts, cover images, blog comment moderation, and saved media library. No financial or role assignment access.',
    permissions: [
      'write_blog',
      'publish_blog',
      'edit_blog_covers',
      'moderate_comments',
      'manage_drafts',
      'manage_media_library'
    ]
  },
  developer: {
    id: 'developer',
    title: 'Developer / Artificer',
    guildTitle: 'Forge Artificer & Architect',
    badgeLabel: 'Developer / Artificer',
    badgeColor: {
      bg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
      text: 'text-cyan-700 dark:text-cyan-400',
      border: 'border-cyan-500/30 dark:border-cyan-500/40'
    },
    description: 'Site architects and system engineers. Can build pages in Page Builder, adjust visual layouts, inspect SEO schema, test AI scribe memory, audit image health, and review webhooks.',
    summary: 'Technical authority: PageBuilder, site layout, SEO audits, image optimization, saved media library, developer tools. No store finances or role assignment.',
    permissions: [
      'use_page_builder',
      'view_seo_audits',
      'optimize_images',
      'train_ai_scribe',
      'manage_notifications',
      'view_system_logs',
      'manage_media_library'
    ]
  },
  customer: {
    id: 'customer',
    title: 'Adventurer / Customer',
    guildTitle: 'Realm Adventurer',
    badgeLabel: 'Adventurer',
    badgeColor: {
      bg: 'bg-stone-500/15 dark:bg-stone-500/20',
      text: 'text-stone-700 dark:text-stone-400',
      border: 'border-stone-500/30 dark:border-stone-500/40'
    },
    description: 'Standard member account. Can explore products, earn forge embers, bookmark reading list chronicles, submit artifact reviews, and track order fulfillment.',
    summary: 'Standard community access: Store, community gallery, comments, reading list.',
    permissions: [
      'browse_store',
      'place_orders',
      'post_comments',
      'submit_gallery_items',
      'save_reading_list'
    ]
  }
};

/**
 * Normalizes any role string into a valid UserRole.
 */
export function normalizeUserRole(rawRole?: string | null): UserRole {
  if (!rawRole) return 'customer';
  const r = String(rawRole).toLowerCase().trim();
  if (r === 'admin' || r === 'superadmin' || r === 'owner') return 'admin';
  if (r === 'blogger' || r === 'scribe' || r === 'author' || r === 'editor') return 'blogger';
  if (r === 'developer' || r === 'artificer' || r === 'dev' || r === 'architect') return 'developer';
  return 'customer';
}

/**
 * Determines if the current user has full Administrator privileges.
 * Note: Only Admins can assign roles to other users.
 */
export function isAdminUser(user?: any | null, profile?: any | null): boolean {
  if (!user && !profile) return false;
  
  const email = (user?.email || profile?.email || '').toLowerCase().trim();
  if (email === 'sithknight2@gmail.com') return true;

  if (profile?.isAdmin === true || profile?.isSuperAdmin === true) return true;

  const role = normalizeUserRole(profile?.role);
  return role === 'admin';
}

/**
 * Determines if the user is authorized to manage, write, and publish blog articles.
 * Includes Admins and designated Bloggers/Scribes.
 */
export function isBloggerUser(user?: any | null, profile?: any | null): boolean {
  if (isAdminUser(user, profile)) return true;
  if (profile?.isBlogger === true) return true;
  const role = normalizeUserRole(profile?.role);
  return role === 'blogger';
}

/**
 * Determines if the user is authorized to use PageBuilder and site developer tools.
 * Includes Admins and designated Developers/Artificers.
 */
export function isDeveloperUser(user?: any | null, profile?: any | null): boolean {
  if (isAdminUser(user, profile)) return true;
  if (profile?.isDeveloper === true) return true;
  const role = normalizeUserRole(profile?.role);
  return role === 'developer';
}

/**
 * Resolves the primary role of the active user.
 */
export function getUserRole(user?: any | null, profile?: any | null): UserRole {
  if (isAdminUser(user, profile)) return 'admin';
  if (isBloggerUser(user, profile)) return 'blogger';
  if (isDeveloperUser(user, profile)) return 'developer';
  return 'customer';
}

/**
 * Security check: Can the current actor assign or change user roles?
 * STRICT RULE: Only an authenticated Administrator can assign roles.
 */
export function canAssignRoles(user?: any | null, profile?: any | null): boolean {
  return isAdminUser(user, profile);
}
