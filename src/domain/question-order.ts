import type { Dimension, Question } from './types';

const DIMENSIONS = [
  'collection',
  'organization',
  'retention',
  'revisiting',
] as const satisfies readonly Dimension[];

const QUESTIONS_PER_DIMENSION = 6;
const MAX_SHUFFLE_ATTEMPTS = 40;

export class InvalidQuestionSetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidQuestionSetError';
  }
}

function shuffleQuestions(questions: Question[], random: () => number): Question[] {
  const shuffled = [...questions];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

function hasValidDimensionRuns(questions: Question[]): boolean {
  for (let index = 2; index < questions.length; index += 1) {
    if (
      questions[index].dimension === questions[index - 1].dimension
      && questions[index].dimension === questions[index - 2].dimension
    ) {
      return false;
    }
  }

  return true;
}

function roundRobinFallback(questions: Question[], random: () => number): Question[] {
  const queues = Object.fromEntries(
    DIMENSIONS.map((dimension) => [
      dimension,
      questions.filter((question) => question.dimension === dimension),
    ]),
  ) as Record<Dimension, Question[]>;
  const startIndex = Math.floor(random() * DIMENSIONS.length);
  const rotatedDimensions = [
    ...DIMENSIONS.slice(startIndex),
    ...DIMENSIONS.slice(0, startIndex),
  ];
  const ordered: Question[] = [];

  for (let queueIndex = 0; queueIndex < QUESTIONS_PER_DIMENSION; queueIndex += 1) {
    for (const dimension of rotatedDimensions) {
      ordered.push(queues[dimension][queueIndex]);
    }
  }

  return ordered;
}

export function generateQuestionOrder(
  questions: Question[],
  random: () => number = Math.random,
): Question['id'][] {
  const activeQuestions = questions.filter((question) => question.active);

  for (const dimension of DIMENSIONS) {
    const activeCount = activeQuestions.filter(
      (question) => question.dimension === dimension,
    ).length;
    if (activeCount !== QUESTIONS_PER_DIMENSION) {
      throw new InvalidQuestionSetError(
        `Expected exactly six active questions for ${dimension}`,
      );
    }
  }

  for (let attempt = 0; attempt < MAX_SHUFFLE_ATTEMPTS; attempt += 1) {
    const candidate = shuffleQuestions(activeQuestions, random);
    if (hasValidDimensionRuns(candidate)) {
      return candidate.map((question) => question.id);
    }
  }

  return roundRobinFallback(activeQuestions, random).map((question) => question.id);
}
