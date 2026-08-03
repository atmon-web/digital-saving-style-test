import { AdminShell } from '@/src/features/admin/admin-shell';
import { logoutAction } from '@/src/features/admin/auth/actions';
import {
  AdminAccessDeniedError,
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { SettingsForm, type AdminSettings } from '@/src/features/admin/settings/settings-form';
import { testSettingsSchema } from '@/src/domain/types';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

async function identity(client: AdminAuthClient | null): Promise<AdminIdentity | null> {
  try {
    return await requireAdmin({ client, intendedRoute: '/admin/settings' });
  } catch (error) {
    if (!(error instanceof AdminAccessDeniedError)) throw error;
    return null;
  }
}

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ version?: string | string[] }>;
}) {
  const [{ version }, client] = await Promise.all([searchParams, createServerSupabaseClient()]);
  const admin = await identity(client as unknown as AdminAuthClient | null);
  if (!admin) return <main><p role="alert">Access denied.</p></main>;
  if (!client) return <main><p role="alert">Settings management is unavailable.</p></main>;
  const result = await client.from('test_settings').select('*');
  if (result.error || !Array.isArray(result.data)) {
    return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">Settings could not be loaded.</p></AdminShell>;
  }
  const requested = typeof version === 'string' ? version : undefined;
  const rows = result.data as Record<string, unknown>[];
  const selected = (requested ? rows.find((row) => row.test_version === requested) : undefined)
    ?? rows.find((row) => row.status === 'draft')
    ?? rows.find((row) => row.status === 'published');
  if (!selected) return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">No settings version is available.</p></AdminShell>;
  const parsed = testSettingsSchema.safeParse({
    homeTitle: { zhCN: selected.home_title_zh_cn, enGB: selected.home_title_en_gb },
    homeDescription: { zhCN: selected.home_description_zh_cn, enGB: selected.home_description_en_gb },
    disclaimer: { zhCN: selected.disclaimer_zh_cn, enGB: selected.disclaimer_en_gb },
    resultCardSiteName: { zhCN: selected.result_card_site_name_zh_cn, enGB: selected.result_card_site_name_en_gb },
    lowerThreshold: Number(selected.a_threshold),
    upperThreshold: Number(selected.b_threshold),
    dynamicFollowUpEnabled: selected.dynamic_follow_up_enabled,
    anonymousCollectionEnabled: selected.allow_anonymous_results,
    maintenanceMode: selected.maintenance_mode,
    defaultLocale: selected.default_language,
    testVersion: selected.test_version,
    questionVersion: selected.question_version,
    scoringVersion: selected.scoring_version,
  });
  if (!parsed.success) return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">The settings version is invalid.</p></AdminShell>;
  return <AdminShell identity={admin} signOutAction={logoutAction}><SettingsForm settings={parsed.data satisfies AdminSettings} /></AdminShell>;
}
