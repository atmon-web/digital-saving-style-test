import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { AdminOverviewSummary } from './admin-overview';

type StatusRow = { status: string };
type ProfileRow = StatusRow & {
  name_en_gb?: string | null;
  tagline_en_gb?: string | null;
  description_en_gb?: string | null;
  advice_en_gb?: string | null;
  image_alt_en_gb?: string | null;
  original_image_path?: string | null;
  optimized_image_path?: string | null;
};
type QuestionRow = StatusRow & { text_en_gb?: string | null };
type FollowUpRow = StatusRow & {
  prompt_en_gb?: string | null;
  option_a_en_gb?: string | null;
  option_b_en_gb?: string | null;
};
type SettingsRow = StatusRow & {
  test_version?: string | null;
  question_version?: string | null;
  scoring_version?: string | null;
};

export interface AdminContentRows {
  profiles: ProfileRow[];
  questions: QuestionRow[];
  followUps: FollowUpRow[];
  settings: SettingsRow[];
}

const REQUIRED_RECORD_COUNT = 45;

function isMissing(value: string | null | undefined): boolean {
  return !value || value.trim().length === 0;
}

export function summarizeAdminContent(rows: AdminContentRows): AdminOverviewSummary {
  const allRows = [...rows.profiles, ...rows.questions, ...rows.followUps, ...rows.settings];
  const publishedSettings = rows.settings.find((row) => row.status === 'published');
  const missingProfileFields = rows.profiles.reduce((count, profile) => count + [
    profile.name_en_gb,
    profile.tagline_en_gb,
    profile.description_en_gb,
    profile.advice_en_gb,
    profile.image_alt_en_gb,
  ].filter(isMissing).length, 0);
  const missingQuestionFields = rows.questions.filter((row) => isMissing(row.text_en_gb)).length;
  const missingFollowUpFields = rows.followUps.reduce((count, followUp) => count + [
    followUp.prompt_en_gb,
    followUp.option_a_en_gb,
    followUp.option_b_en_gb,
  ].filter(isMissing).length, 0);

  return {
    completeness: `${Math.min(allRows.length, REQUIRED_RECORD_COUNT)} of ${REQUIRED_RECORD_COUNT} required records`,
    draftCount: allRows.filter((row) => row.status === 'draft').length,
    missingEnglishFields: missingProfileFields + missingQuestionFields + missingFollowUpFields,
    imageCount: rows.profiles.filter((profile) => (
      !isMissing(profile.original_image_path) && !isMissing(profile.optimized_image_path)
    )).length,
    versions: {
      test: publishedSettings?.test_version ?? '—',
      questions: publishedSettings?.question_version ?? '—',
      scoring: publishedSettings?.scoring_version ?? '—',
    },
    source: 'live',
  };
}

const unavailableSummary: AdminOverviewSummary = {
  completeness: 'Unavailable',
  draftCount: 0,
  missingEnglishFields: 0,
  imageCount: 0,
  versions: { test: '—', questions: '—', scoring: '—' },
  source: 'unavailable',
};

export async function loadAdminOverview(
  client: SupabaseClient | null,
): Promise<AdminOverviewSummary> {
  if (!client) return unavailableSummary;

  const [profiles, questions, followUps, settings] = await Promise.all([
    client.from('saving_profiles').select('status,name_en_gb,tagline_en_gb,description_en_gb,advice_en_gb,image_alt_en_gb,original_image_path,optimized_image_path'),
    client.from('questions').select('status,text_en_gb'),
    client.from('follow_up_questions').select('status,prompt_en_gb,option_a_en_gb,option_b_en_gb'),
    client.from('test_settings').select('status,test_version,question_version,scoring_version'),
  ]);

  if (profiles.error || questions.error || followUps.error || settings.error) {
    return unavailableSummary;
  }

  return summarizeAdminContent({
    profiles: (profiles.data ?? []) as ProfileRow[],
    questions: (questions.data ?? []) as QuestionRow[],
    followUps: (followUps.data ?? []) as FollowUpRow[],
    settings: (settings.data ?? []) as SettingsRow[],
  });
}
