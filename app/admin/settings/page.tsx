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

function parseSettings(row: Record<string, unknown>) {
  return testSettingsSchema.safeParse({
    homeTitle: { zhCN: row.home_title_zh_cn, enGB: row.home_title_en_gb },
    homeDescription: { zhCN: row.home_description_zh_cn, enGB: row.home_description_en_gb },
    disclaimer: { zhCN: row.disclaimer_zh_cn, enGB: row.disclaimer_en_gb },
    resultCardSiteName: { zhCN: row.result_card_site_name_zh_cn, enGB: row.result_card_site_name_en_gb },
    lowerThreshold: Number(row.a_threshold),
    upperThreshold: Number(row.b_threshold),
    dynamicFollowUpEnabled: row.dynamic_follow_up_enabled,
    anonymousCollectionEnabled: row.allow_anonymous_results,
    maintenanceMode: row.maintenance_mode,
    defaultLocale: row.default_language,
    testVersion: row.test_version,
    questionVersion: row.question_version,
    scoringVersion: row.scoring_version,
  });
}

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
  searchParams: Promise<{
    settingsId?: string | string[];
    version?: string | string[];
  }>;
}) {
  const [{ settingsId, version }, client] = await Promise.all([searchParams, createServerSupabaseClient()]);
  const admin = await identity(client as unknown as AdminAuthClient | null);
  if (!admin) return <main><p role="alert">Access denied.</p></main>;
  if (!client) return <main><p role="alert">Settings management is unavailable.</p></main>;
  const result = await client.from('test_settings').select('*');
  if (result.error || !Array.isArray(result.data)) {
    return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">Settings could not be loaded.</p></AdminShell>;
  }
  const requested = typeof version === 'string' ? version : undefined;
  const requestedId = typeof settingsId === 'string' ? settingsId : undefined;
  const rows = (result.data as Record<string, unknown>[])
    .filter((row) => row.status === 'draft' || row.status === 'published')
    .sort((left, right) => {
      const byUpdated = (Date.parse(String(right.updated_at ?? '')) || 0)
        - (Date.parse(String(left.updated_at ?? '')) || 0);
      const byVersion = String(left.test_version).localeCompare(String(right.test_version));
      if (byUpdated || byVersion) return byUpdated || byVersion;
      const byStatus = (left.status === 'draft' ? 0 : 1) - (right.status === 'draft' ? 0 : 1);
      return byStatus || String(left.id).localeCompare(String(right.id));
    });
  const selected = (requestedId ? rows.find((row) => row.id === requestedId) : undefined)
    ?? (requested ? rows.find((row) => row.test_version === requested) : undefined)
    ?? rows.find((row) => row.status === 'draft')
    ?? rows.find((row) => row.status === 'published');
  const published = rows.find((row) => row.status === 'published');
  if (!selected) return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">No settings version is available.</p></AdminShell>;
  if (!published) return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">No published settings baseline is available.</p></AdminShell>;
  const parsed = parseSettings(selected);
  const publishedParsed = parseSettings(published);
  if (!parsed.success || !publishedParsed.success) return <AdminShell identity={admin} signOutAction={logoutAction}><p role="alert">The settings version is invalid.</p></AdminShell>;
  return (
    <AdminShell identity={admin} signOutAction={logoutAction}>
      <nav aria-label="Settings versions" className="mb-4 flex flex-wrap gap-3">
        {rows.map((row) => (
          <a
            aria-current={row.id === selected.id ? 'page' : undefined}
            href={`?settingsId=${encodeURIComponent(String(row.id))}`}
            key={String(row.id)}
          >
            {String(row.test_version)}{row.status === 'published' ? ' (published)' : ''}
          </a>
        ))}
      </nav>
      <SettingsForm
        settings={parsed.data satisfies AdminSettings}
        publishedSettings={publishedParsed.data satisfies AdminSettings}
      />
    </AdminShell>
  );
}
