import type {
  AnswerValue,
  Dimension,
  Question,
  ResultCode,
  ScoringDirection,
  Side,
  TestSettings,
} from './types';

const DIMENSIONS = [
  'collection',
  'organization',
  'retention',
  'revisiting',
] as const satisfies readonly Dimension[];

const QUESTIONS_PER_DIMENSION = 6;
const LOWER_THRESHOLD = 2.79;
const UPPER_THRESHOLD = 3.21;

export type ScoringThresholds = Pick<TestSettings, 'lowerThreshold' | 'upperThreshold'>;

const DEFAULT_THRESHOLDS: ScoringThresholds = {
  lowerThreshold: LOWER_THRESHOLD,
  upperThreshold: UPPER_THRESHOLD,
};

export type AssessmentAnswers = Partial<Record<Question['id'], AnswerValue>>;
export type FollowUpAnswers = Partial<Record<Dimension, Side>>;
export type DimensionSides = Record<Dimension, Side>;
export type DimensionPercentages = Record<Dimension, number>;

export interface ResolvedDimension {
  average: number;
  side: Side;
  percentage: number;
  usedFollowUp: boolean;
}

export interface TestResult {
  code: ResultCode;
  neighbourCode: ResultCode;
  dimensions: Record<Dimension, ResolvedDimension>;
}

export class IncompleteAssessmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IncompleteAssessmentError';
  }
}

export function convertScore(raw: AnswerValue, direction: ScoringDirection): number {
  return direction === 'reverse' ? 6 - raw : raw;
}

export function calculateDimensionAverages(
  questions: Question[],
  answers: AssessmentAnswers,
): Record<Dimension, number> {
  const activeQuestions = questions.filter((question) => question.active);
  const averages = {} as Record<Dimension, number>;

  for (const dimension of DIMENSIONS) {
    const dimensionQuestions = activeQuestions.filter(
      (question) => question.dimension === dimension,
    );

    if (dimensionQuestions.length !== QUESTIONS_PER_DIMENSION) {
      throw new IncompleteAssessmentError(
        `Expected exactly six active questions for ${dimension}`,
      );
    }

    let total = 0;
    for (const question of dimensionQuestions) {
      const answer = answers[question.id];
      if (answer === undefined) {
        throw new IncompleteAssessmentError(`Missing answer for ${question.id}`);
      }
      total += convertScore(answer, question.scoringDirection);
    }

    averages[dimension] = total / QUESTIONS_PER_DIMENSION;
  }

  return averages;
}

export function classifyAverage(
  average: number,
  thresholds: ScoringThresholds = DEFAULT_THRESHOLDS,
): { side: Side | null; needsFollowUp: boolean } {
  if (average <= thresholds.lowerThreshold) return { side: 'A', needsFollowUp: false };
  if (average >= thresholds.upperThreshold) return { side: 'B', needsFollowUp: false };
  return { side: null, needsFollowUp: true };
}

export function toPercentage(average: number): number {
  return Math.round(((average - 1) / 4) * 100);
}

export function resolveDimension(
  average: number,
  followUp?: Side,
  thresholds: ScoringThresholds = DEFAULT_THRESHOLDS,
): ResolvedDimension {
  const classification = classifyAverage(average, thresholds);
  if (!classification.needsFollowUp) {
    return {
      average,
      side: classification.side!,
      percentage: toPercentage(average),
      usedFollowUp: false,
    };
  }

  if (!followUp) {
    throw new IncompleteAssessmentError('Follow-up answer required');
  }

  const rawPercentage = toPercentage(average);
  return {
    average,
    side: followUp,
    percentage: followUp === 'A'
      ? Math.min(rawPercentage, 49)
      : Math.max(rawPercentage, 51),
    usedFollowUp: true,
  };
}

export function generateResultCode(sides: DimensionSides): ResultCode {
  return DIMENSIONS.map((dimension) => sides[dimension]).join('') as ResultCode;
}

export function getNeighbourCode(
  code: ResultCode,
  percentages: DimensionPercentages,
): ResultCode {
  let closestIndex = 0;

  for (let index = 1; index < DIMENSIONS.length; index += 1) {
    const distance = Math.abs(percentages[DIMENSIONS[index]] - 50);
    const closestDistance = Math.abs(percentages[DIMENSIONS[closestIndex]] - 50);
    if (distance < closestDistance) closestIndex = index;
  }

  const neighbour = code.split('');
  neighbour[closestIndex] = neighbour[closestIndex] === 'A' ? 'B' : 'A';
  return neighbour.join('') as ResultCode;
}

export function calculateTestResult(
  questions: Question[],
  answers: AssessmentAnswers,
  followUpAnswers: FollowUpAnswers = {},
  thresholds: ScoringThresholds = DEFAULT_THRESHOLDS,
): TestResult {
  const averages = calculateDimensionAverages(questions, answers);
  const dimensions = {} as Record<Dimension, ResolvedDimension>;

  for (const dimension of DIMENSIONS) {
    dimensions[dimension] = resolveDimension(
      averages[dimension],
      followUpAnswers[dimension],
      thresholds,
    );
  }

  const code = generateResultCode(Object.fromEntries(
    DIMENSIONS.map((dimension) => [dimension, dimensions[dimension].side]),
  ) as DimensionSides);
  const percentages = Object.fromEntries(
    DIMENSIONS.map((dimension) => [dimension, dimensions[dimension].percentage]),
  ) as DimensionPercentages;

  return {
    code,
    neighbourCode: getNeighbourCode(code, percentages),
    dimensions,
  };
}
