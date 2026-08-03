import type { NextRequest } from 'next/server';

import {
  completeAdminCallback,
  type AdminCallbackClient,
} from '@/src/features/admin/auth/callback';
import { handleAdminCallbackRequest } from '@/src/features/admin/auth/callback-handler';
import { createServerSupabaseClient } from '@/src/lib/supabase/server';

export async function GET(request: NextRequest) {
  return handleAdminCallbackRequest(request, {
    environment: process.env,
    createClient: async () => (
      await createServerSupabaseClient() as AdminCallbackClient | null
    ),
    completeCallback: completeAdminCallback,
  });
}
