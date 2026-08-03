'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { RESULT_CODES } from '@/src/domain/profile-mapping';
import {
  requireAdmin,
  type AdminAuthClient,
  type AdminIdentity,
} from '@/src/features/admin/auth/require-admin';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';
import { validateQuestionPublication } from '@/src/features/admin/questions/validation';
import { validateSettingsDraft, type SettingsDraft } from './validation';
export type SettingsActionState = {
  status: 'idle' | 'success' | 'invalid' | 'error' | 'unavailable';
  message: string;
  fieldErrors?: Record<string, string[]>;
};

type QueryResult = { data: unknown; error: unknown };
type RpcClient = {
  rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: unknown }>;
  from(table: string): { select(columns?: string): PromiseLike<QueryResult> };
};

export interface SettingsActionDependencies {
  createClient(): Promise<RpcClient | null>;
  authorize(client: RpcClient | null, intendedRoute: string): Promise<AdminIdentity>;
  revalidate(path: string, type?: 'page' | 'layout'): void;
}

const defaultDependencies: SettingsActionDependencies = {
  createClient: async () => createServerSupabaseClient() as Promise<RpcClient | null>,
  authorize: async (client, intendedRoute) => requireAdmin({
    client: client as unknown as AdminAuthClient | null,
    intendedRoute,
  }),
  revalidate: revalidatePath,
};

type PublicationTargets = {
  settingsId: string;
  questionIds: string[];
  followUpIds: string[];
  profileIds: string[];
};

async function readTable(client: RpcClient, table: string): Promise<Record<string, unknown>[]> {
  const { data, error } = await client.from(table).select('*');
  if (error || !Array.isArray(data)) throw new Error(`Could not inspect ${table}.`);
  return data as Record<string, unknown>[];
}

function exactIds(rows: Record<string, unknown>[]): string[] | null {
  const ids = rows.map((row) => row.id);
  return ids.every((id): id is string => typeof id === 'string')
    ? ids.slice().sort()
    : null;
}

async function capturePublicationTargets(
  client: RpcClient,
  settings: SettingsDraft,
): Promise<PublicationTargets | null> {
  const [settingsRows, questionRows, followUpRows, profileRows] = await Promise.all([
    readTable(client, 'test_settings'),
    readTable(client, 'questions'),
    readTable(client, 'follow_up_questions'),
    readTable(client, 'saving_profiles'),
  ]);
  const draftSettings = settingsRows.filter((row) => row.status === 'draft'
    && row.test_version === settings.testVersion
    && row.question_version === settings.questionVersion
    && row.scoring_version === settings.scoringVersion);
  const publishedSettings = settingsRows.filter((row) => row.status === 'published');
  if (draftSettings.length !== 1 || publishedSettings.length !== 1) return null;

  const questionStatus = publishedSettings[0].question_version === settings.questionVersion
    ? 'published'
    : 'draft';
  const selectedQuestions = questionRows.filter((row) => row.status === questionStatus
    && row.question_version === settings.questionVersion);
  const selectedFollowUps = followUpRows.filter((row) => row.status === questionStatus
    && row.question_version === settings.questionVersion);
  const canonical = validateQuestionPublication({
    questionVersion: settings.questionVersion,
    questions: selectedQuestions.map((row) => ({
      id: row.stable_key,
      order: Number(row.display_order),
      text: { zhCN: row.text_zh_cn, enGB: row.text_en_gb },
      dimension: row.dimension,
      scoringDirection: row.scoring_direction,
      active: row.active,
      version: row.question_version,
    })),
    followUps: selectedFollowUps.map((row) => ({
      dimension: row.dimension,
      prompt: { zhCN: row.prompt_zh_cn, enGB: row.prompt_en_gb },
      optionA: { zhCN: row.option_a_zh_cn, enGB: row.option_a_en_gb },
      optionB: { zhCN: row.option_b_zh_cn, enGB: row.option_b_en_gb },
      active: row.active,
      version: row.question_version,
    })),
  });
  if (!canonical.success) return null;

  const selectedProfiles = profileRows.filter((row) => row.status === 'draft'
    && row.content_version === settings.testVersion);
  const codes = selectedProfiles.map((row) => row.code);
  const orders = selectedProfiles.map((row) => row.sort_order);
  if (
    selectedProfiles.length !== 16
    || new Set(codes).size !== 16
    || RESULT_CODES.some((code) => !codes.includes(code))
    || new Set(orders).size !== 16
  ) return null;
  const questionIds = exactIds(selectedQuestions);
  const followUpIds = exactIds(selectedFollowUps);
  const profileIds = exactIds(selectedProfiles);
  const settingsId = draftSettings[0].id;
  if (!questionIds || !followUpIds || !profileIds || typeof settingsId !== 'string') return null;
  return { settingsId, questionIds, followUpIds, profileIds };
}

function sameIds(actual: string[], expected: string[]): boolean {
  return actual.length === expected.length
    && actual.slice().sort().every((id, index) => id === expected[index]);
}

async function exactTargetsArePublished(client: RpcClient, targets: PublicationTargets): Promise<boolean> {
  const [settingsRows, questionRows, followUpRows, profileRows] = await Promise.all([
    readTable(client, 'test_settings'),
    readTable(client, 'questions'),
    readTable(client, 'follow_up_questions'),
    readTable(client, 'saving_profiles'),
  ]);
  const publishedIds = (rows: Record<string, unknown>[]) => rows
    .filter((row) => row.status === 'published' && typeof row.id === 'string')
    .map((row) => row.id as string);
  return settingsRows.some((row) => row.id === targets.settingsId && row.status === 'published')
    && sameIds(publishedIds(questionRows), targets.questionIds)
    && sameIds(publishedIds(followUpRows), targets.followUpIds)
    && sameIds(publishedIds(profileRows), targets.profileIds);
}

function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function optionalNumber(formData: FormData, name: string): number | undefined {
  const value = formText(formData, name);
  return value === '' ? undefined : Number(value);
}

function parseSettingsForm(formData: FormData): unknown {
  return {
    homeTitle: { zhCN: formText(formData, 'homeTitleZhCN'), enGB: formText(formData, 'homeTitleEnGB') },
    homeDescription: {
      zhCN: formText(formData, 'homeDescriptionZhCN'), enGB: formText(formData, 'homeDescriptionEnGB'),
    },
    disclaimer: { zhCN: formText(formData, 'disclaimerZhCN'), enGB: formText(formData, 'disclaimerEnGB') },
    resultCardSiteName: {
      zhCN: formText(formData, 'resultCardSiteNameZhCN'), enGB: formText(formData, 'resultCardSiteNameEnGB'),
    },
    lowerThreshold: Number(formText(formData, 'lowerThreshold')),
    upperThreshold: Number(formText(formData, 'upperThreshold')),
    dynamicFollowUpEnabled: formText(formData, 'dynamicFollowUpEnabled') === 'true',
    anonymousCollectionEnabled: formText(formData, 'anonymousCollectionEnabled') === 'true',
    maintenanceMode: formText(formData, 'maintenanceMode') === 'true',
    defaultLocale: formText(formData, 'defaultLocale'),
    testVersion: formText(formData, 'testVersion'),
    questionVersion: formText(formData, 'questionVersion'),
    scoringVersion: formText(formData, 'scoringVersion'),
    acknowledgeScoringChange: formText(formData, 'acknowledgeScoringChange') === 'true',
    currentLowerThreshold: optionalNumber(formData, 'currentLowerThreshold'),
    currentUpperThreshold: optionalNumber(formData, 'currentUpperThreshold'),
    currentDynamicFollowUpEnabled: formText(formData, 'currentDynamicFollowUpEnabled') === ''
      ? undefined
      : formText(formData, 'currentDynamicFollowUpEnabled') === 'true',
    currentScoringVersion: formText(formData, 'currentScoringVersion') || undefined,
    currentQuestionVersion: formText(formData, 'currentQuestionVersion') || undefined,
    currentTestVersion: formText(formData, 'currentTestVersion') || undefined,
  };
}

function invalidSettings(parsed: z.ZodSafeParseError<SettingsDraft>): SettingsActionState {
  return {
    status: 'invalid',
    message: parsed.error.issues[0]?.message ?? 'Review the settings draft.',
    fieldErrors: parsed.error.flatten().fieldErrors,
  };
}

async function authorizedSettings(
  formData: FormData,
  dependencies: SettingsActionDependencies,
): Promise<{ client: RpcClient | null; parsed: ReturnType<typeof validateSettingsDraft> }> {
  const client = await dependencies.createClient();
  await dependencies.authorize(client, '/admin/settings');
  return { client, parsed: validateSettingsDraft(parseSettingsForm(formData)) };
}

export async function saveSettingsDraft(
  _previous: SettingsActionState | null,
  formData: FormData,
  dependencies: SettingsActionDependencies = defaultDependencies,
): Promise<SettingsActionState> {
  const { client, parsed } = await authorizedSettings(formData, dependencies);
  if (!client) return { status: 'unavailable', message: 'Settings management is not configured.' };
  if (!parsed.success) return invalidSettings(parsed);
  const settings = parsed.data;

  try {
    const { error } = await client.rpc('save_assessment_settings_draft', {
      p_test_version: settings.testVersion,
      p_question_version: settings.questionVersion,
      p_scoring_version: settings.scoringVersion,
      p_home_title_zh_cn: settings.homeTitle.zhCN,
      p_home_title_en_gb: settings.homeTitle.enGB,
      p_home_description_zh_cn: settings.homeDescription.zhCN,
      p_home_description_en_gb: settings.homeDescription.enGB,
      p_disclaimer_zh_cn: settings.disclaimer.zhCN,
      p_disclaimer_en_gb: settings.disclaimer.enGB,
      p_result_card_site_name_zh_cn: settings.resultCardSiteName.zhCN,
      p_result_card_site_name_en_gb: settings.resultCardSiteName.enGB,
      p_a_threshold: settings.lowerThreshold,
      p_b_threshold: settings.upperThreshold,
      p_dynamic_follow_up_enabled: settings.dynamicFollowUpEnabled,
      p_allow_anonymous_results: settings.anonymousCollectionEnabled,
      p_maintenance_mode: settings.maintenanceMode,
      p_default_language: settings.defaultLocale,
      p_acknowledge_scoring_change: settings.acknowledgeScoringChange,
    });
    if (error) return { status: 'error', message: 'The settings draft could not be saved.' };
  } catch {
    return { status: 'error', message: 'The settings draft outcome is unknown. Reload before retrying.' };
  }

  dependencies.revalidate('/admin/settings');
  return { status: 'success', message: `Settings draft ${settings.testVersion} saved.` };
}

export async function publishAssessmentVersion(
  _previous: SettingsActionState | null,
  formData: FormData,
  dependencies: SettingsActionDependencies = defaultDependencies,
): Promise<SettingsActionState> {
  const { client, parsed } = await authorizedSettings(formData, dependencies);
  if (!client) return { status: 'unavailable', message: 'Settings management is not configured.' };
  if (!parsed.success) return invalidSettings(parsed);
  if (formText(formData, 'acknowledgeCompletePublication') !== 'true') {
    return { status: 'invalid', message: 'Confirm the complete version publication.' };
  }
  const settings = parsed.data;
  let targets: PublicationTargets | null;
  try {
    targets = await capturePublicationTargets(client, settings);
  } catch {
    return { status: 'error', message: 'Publication preflight could not inspect the complete draft.' };
  }
  if (!targets) {
    return { status: 'invalid', message: 'Publication requires one complete canonical draft across settings, questions, follow-ups and profiles.' };
  }

  try {
    const { error } = await client.rpc('publish_assessment_version', {
      p_test_version: settings.testVersion,
      p_question_version: settings.questionVersion,
      p_scoring_version: settings.scoringVersion,
      p_acknowledge_scoring_change: settings.acknowledgeScoringChange,
    });
    if (error) {
      return {
        status: 'error',
        message: 'Publication failed. The current public assessment version was not changed.',
      };
    }
  } catch {
    try {
      if (!await exactTargetsArePublished(client, targets)) return {
        status: 'error',
        message: 'The publication outcome is unknown. Reload all public version indicators before retrying.',
      };
    } catch {
      return {
        status: 'error',
        message: 'The publication outcome is unknown. Reload all public version indicators before retrying.',
      };
    }
  }

  for (const path of ['/', '/test', '/follow-up', '/calculating', '/admin/questions', '/admin/settings']) {
    dependencies.revalidate(path);
  }
  dependencies.revalidate('/result/[resultCode]', 'page');
  return { status: 'success', message: `Assessment version ${settings.testVersion} published atomically.` };
}
