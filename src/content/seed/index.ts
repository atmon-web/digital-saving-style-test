import { seedContentSchema, type SeedContent } from '@/src/domain/types';

import { followUps } from './follow-ups';
import { profiles } from './profiles';
import { questions } from './questions';
import { settings } from './settings';

export const seedContent: SeedContent = seedContentSchema.parse({
  questions,
  followUps,
  profiles,
  settings,
});

export { followUps, profiles, questions, settings };
