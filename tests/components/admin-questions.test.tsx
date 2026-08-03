import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { followUps, questions } from '@/src/content/seed';
import type { FollowUpQuestion, Question } from '@/src/domain/types';
import {
  AssessmentQuestionPreview,
  QuestionTable,
  type QuestionAction,
} from '@/src/features/admin/questions/question-table';
import { FollowUpEditor } from '@/src/features/admin/questions/follow-up-editor';
import { SettingsForm } from '@/src/features/admin/settings/settings-form';

afterEach(cleanup);

const successfulAction: QuestionAction = vi.fn(async () => ({
  status: 'success' as const,
  message: 'Draft saved.',
}));

describe('administrator question editor', () => {
  it('edits both languages inline while keeping dimension and scoring direction read-only', () => {
    render(
      <QuestionTable
        draftVersion="questions-v2"
        followUps={followUps}
        questions={questions}
        saveAction={successfulAction}
      />,
    );

    const row = screen.getByRole('group', { name: 'Question q1' });
    expect(within(row).getByLabelText('q1 Chinese text')).toHaveValue(questions[0].text.zhCN);
    expect(within(row).getByLabelText('q1 English text')).toHaveValue(questions[0].text.enGB);
    expect(within(row).getByText('collection')).toBeInTheDocument();
    expect(within(row).getByText('reverse')).toBeInTheDocument();
    expect(within(row).queryByLabelText('q1 dimension')).not.toBeInTheDocument();
    expect(within(row).queryByLabelText('q1 scoring direction')).not.toBeInTheDocument();

    fireEvent.change(within(row).getByLabelText('q1 Chinese text'), {
      target: { value: '更新后的中文题目' },
    });
    fireEvent.change(within(row).getByLabelText('q1 English text'), {
      target: { value: 'Updated English question' },
    });

    expect(within(row).getByLabelText('q1 Chinese text')).toHaveValue('更新后的中文题目');
    expect(within(row).getByLabelText('q1 English text')).toHaveValue('Updated English question');
  });

  it('offers reorder controls but blocks saving when q1..q24 leave their fixed order', () => {
    render(
      <QuestionTable
        draftVersion="questions-v2"
        followUps={followUps}
        questions={questions}
        saveAction={successfulAction}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move q1 down' }));

    const rows = screen.getAllByRole('group', { name: /Question q\d+/ });
    expect(rows[0]).toHaveAccessibleName('Question q2');
    expect(screen.getByRole('alert')).toHaveTextContent(/q1 through q24 must remain in fixed order/i);
    expect(screen.getByRole('button', { name: 'Save question draft' })).toBeDisabled();
  });

  it('blocks disabling a question because each dimension must retain exactly six active questions', () => {
    render(
      <QuestionTable
        draftVersion="questions-v2"
        followUps={followUps}
        questions={questions}
        saveAction={successfulAction}
      />,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Enable q1' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/collection must have exactly six active questions/i);
    expect(screen.getByRole('button', { name: 'Save question draft' })).toBeDisabled();
  });

  it('keeps dimension and reverse-scoring metadata out of the public-style preview', () => {
    render(<AssessmentQuestionPreview locale="en-GB" question={questions[0]} />);

    expect(screen.getByText(questions[0].text.enGB)).toBeInTheDocument();
    expect(screen.queryByText(/dimension/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/reverse/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });
});

describe('administrator follow-up editor', () => {
  it('edits complete bilingual prompts and options for all four fixed dimensions', () => {
    const onChange = vi.fn();
    render(<FollowUpEditor followUps={followUps} onChange={onChange} />);

    expect(screen.getAllByRole('group', { name: /follow-up/i })).toHaveLength(4);
    const collection = screen.getByRole('group', { name: 'collection follow-up' });
    expect(within(collection).getByLabelText('collection Chinese prompt')).toHaveValue(
      followUps[0].prompt.zhCN,
    );
    expect(within(collection).getByLabelText('collection English option B')).toHaveValue(
      followUps[0].optionB.enGB,
    );

    fireEvent.change(within(collection).getByLabelText('collection English prompt'), {
      target: { value: 'Updated collection follow-up' },
    });

    expect(onChange).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({
        dimension: 'collection',
        prompt: expect.objectContaining({ enGB: 'Updated collection follow-up' }),
      }),
    ]));
  });

  it('reports an incomplete follow-up set before the question draft can be saved', () => {
    const incomplete = followUps.slice(0, 3) as FollowUpQuestion[];
    render(
      <QuestionTable
        draftVersion="questions-v2"
        followUps={incomplete}
        questions={questions}
        saveAction={successfulAction}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/exactly one active follow-up for each dimension/i);
    expect(screen.getByRole('button', { name: 'Save question draft' })).toBeDisabled();
  });
});

describe('administrator settings editor', () => {
  const settings = {
    homeTitle: { zhCN: '数字保存风格', enGB: 'Digital Saving Style' },
    homeDescription: { zhCN: '中文介绍', enGB: 'English introduction' },
    disclaimer: { zhCN: '不是诊断。', enGB: 'This is not a diagnosis.' },
    resultCardSiteName: { zhCN: '保存风格', enGB: 'Saving Style' },
    lowerThreshold: 2.79,
    upperThreshold: 3.21,
    dynamicFollowUpEnabled: true,
    anonymousCollectionEnabled: false,
    maintenanceMode: false,
    defaultLocale: 'zh-CN' as const,
    testVersion: 'test-v2',
    questionVersion: 'questions-v2',
    scoringVersion: 'scoring-v1',
  };

  it('previews bilingual homepage copy and requires the scoring comparability acknowledgement', () => {
    render(<SettingsForm settings={settings} publishedSettings={settings} />);

    fireEvent.change(screen.getByLabelText('Lower threshold'), { target: { value: '2.7' } });

    expect(screen.getByText('评分规则变化可能影响不同版本结果的可比较性。')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish complete version' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /评分规则变化可能影响/i }));
    expect(screen.getByRole('button', { name: 'Publish complete version' })).toBeEnabled();

    fireEvent.click(screen.getByRole('tab', { name: 'English settings' }));
    fireEvent.change(screen.getByLabelText('English homepage title'), {
      target: { value: 'A new title' },
    });
    expect(screen.getByRole('region', { name: 'Homepage preview' })).toHaveTextContent('A new title');
  });

  it('compares a reloaded settings draft with the published scoring baseline', () => {
    const published = { ...settings, lowerThreshold: 2.79, scoringVersion: 'scoring-v1' };
    const draft = { ...settings, lowerThreshold: 2.7, scoringVersion: 'scoring-v2' };
    render(<SettingsForm settings={draft} publishedSettings={published} />);

    expect(screen.getByText('评分规则变化可能影响不同版本结果的可比较性。')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish complete version' })).toBeDisabled();
  });
});

// Keep fixtures honest when the seed changes: the editor contract is the complete fixed set.
expect(questions as Question[]).toHaveLength(24);
