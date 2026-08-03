import { z } from 'zod';

import { QUESTION_RULES } from '@/src/content/seed/questions';
import { followUpQuestionSchema, questionSchema, type Dimension } from '@/src/domain/types';

const DIMENSIONS = [
  'collection', 'organization', 'retention', 'revisiting',
] as const satisfies readonly Dimension[];
const questionVersionSchema = z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/);

const questionDraftSchema = z.object({
  questionVersion: questionVersionSchema,
  questions: z.array(questionSchema),
  followUps: z.array(followUpQuestionSchema),
}).superRefine((draft, context) => {
  const expectedIds = Array.from({ length: 24 }, (_, index) => `q${index + 1}`);
  const ids = draft.questions.map((question) => question.id);
  if (
    draft.questions.length !== 24
    || new Set(ids).size !== 24
    || expectedIds.some((id) => !ids.includes(id as `q${number}`))
  ) {
    context.addIssue({
      code: 'custom', path: ['questions'],
      message: 'Questions must contain exactly the unique keys q1 through q24.',
    });
  }
  for (const question of draft.questions) {
    if (question.text.zhCN.length > 1000 || question.text.enGB.length > 1000) {
      context.addIssue({
        code: 'custom', path: ['questions'],
        message: 'Question text cannot exceed 1000 characters.',
      });
      break;
    }
    const fixedRule = QUESTION_RULES[question.id];
    if (
      !fixedRule
      || question.order !== Number(question.id.slice(1))
      || question.dimension !== fixedRule[0]
      || question.scoringDirection !== fixedRule[1]
    ) {
      context.addIssue({
        code: 'custom', path: ['questions'],
        message: 'q1 through q24 must remain in fixed order with their fixed dimensions and scoring directions.',
      });
      break;
    }
    if (question.version !== draft.questionVersion) {
      context.addIssue({
        code: 'custom', path: ['questions'],
        message: 'Every question must use the draft question version.',
      });
      break;
    }
  }
  for (const dimension of DIMENSIONS) {
    const count = draft.questions.filter(
      (question) => question.active && question.dimension === dimension,
    ).length;
    if (count !== 6) context.addIssue({
      code: 'custom', path: ['questions'],
      message: `${dimension} must have exactly six active questions.`,
    });
  }
  const activeFollowUps = draft.followUps.filter((followUp) => followUp.active);
  const activeDimensions = activeFollowUps.map((followUp) => followUp.dimension);
  if (
    draft.followUps.length !== DIMENSIONS.length
    || activeFollowUps.length !== DIMENSIONS.length
    || new Set(activeDimensions).size !== DIMENSIONS.length
    || DIMENSIONS.some((dimension) => !activeDimensions.includes(dimension))
  ) context.addIssue({
    code: 'custom', path: ['followUps'],
    message: 'Provide exactly one active follow-up for each dimension.',
  });
  if (draft.followUps.some((followUp) => followUp.version !== draft.questionVersion)) {
    context.addIssue({
      code: 'custom', path: ['followUps'],
      message: 'Every follow-up must use the draft question version.',
    });
  }
  if (draft.followUps.some((followUp) => [
    followUp.prompt.zhCN, followUp.prompt.enGB,
    followUp.optionA.zhCN, followUp.optionA.enGB,
    followUp.optionB.zhCN, followUp.optionB.enGB,
  ].some((text) => text.length > 1000))) {
    context.addIssue({
      code: 'custom', path: ['followUps'],
      message: 'Follow-up text cannot exceed 1000 characters.',
    });
  }
});

export type QuestionDraft = z.infer<typeof questionDraftSchema>;
export function validateQuestionDraft(value: unknown) {
  return questionDraftSchema.safeParse(value);
}
