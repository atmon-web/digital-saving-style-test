import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { profiles } from '@/src/content/seed/profiles';
import {
  ProfileForm,
  type ProfileFormAction,
} from '@/src/features/admin/profiles/profile-form';

afterEach(cleanup);

function renderEditor(overrides: {
  saveAction?: ProfileFormAction;
  publishAction?: ProfileFormAction;
} = {}) {
  const saveAction = overrides.saveAction ?? vi.fn(async () => ({
    status: 'success' as const,
    message: 'Draft saved.',
  }));
  const publishAction = overrides.publishAction ?? vi.fn(async () => ({
    status: 'success' as const,
    message: 'Profile version published.',
  }));

  render(
    <ProfileForm
      profile={profiles[0]}
      saveAction={saveAction}
      publishAction={publishAction}
    />,
  );
  return { saveAction, publishAction };
}

describe('administrator profile editor', () => {
  it('retains unsaved bilingual values while switching language tabs', () => {
    renderEditor();

    const chineseName = screen.getByLabelText('Chinese name');
    fireEvent.change(chineseName, { target: { value: '未保存的中文名称' } });
    fireEvent.click(screen.getByRole('tab', { name: 'English' }));
    const englishName = screen.getByLabelText('English name');
    fireEvent.change(englishName, { target: { value: 'Unsaved English name' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Chinese' }));

    expect(screen.getByLabelText('Chinese name')).toHaveValue('未保存的中文名称');
    fireEvent.click(screen.getByRole('tab', { name: 'English' }));
    expect(screen.getByLabelText('English name')).toHaveValue('Unsaved English name');
  });

  it('adds and removes repeatable strengths without disturbing the remaining values', () => {
    renderEditor();
    const strengths = screen.getByRole('group', { name: 'Chinese strengths' });
    const firstValue = within(strengths).getAllByRole('textbox')[0].getAttribute('value');

    fireEvent.click(within(strengths).getByRole('button', { name: 'Add Chinese strength' }));
    const fields = within(strengths).getAllByRole('textbox');
    fireEvent.change(fields[2], { target: { value: '新增优势' } });
    fireEvent.click(within(strengths).getByRole('button', { name: 'Remove Chinese strength 2' }));

    expect(within(strengths).getAllByRole('textbox')).toHaveLength(2);
    expect(within(strengths).getAllByRole('textbox')[0]).toHaveValue(firstValue);
    expect(within(strengths).getByDisplayValue('新增优势')).toBeInTheDocument();
  });

  it('warns the browser before dirty navigation', () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText('Chinese name'), {
      target: { value: '有修改' },
    });

    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
  });

  it('preserves edited content when saving the draft fails', async () => {
    renderEditor({
      saveAction: vi.fn(async () => ({
        status: 'error' as const,
        message: 'The draft could not be saved.',
      })),
    });
    fireEvent.change(screen.getByLabelText('Chinese name'), {
      target: { value: '请不要丢失' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The draft could not be saved.');
    expect(screen.getByLabelText('Chinese name')).toHaveValue('请不要丢失');
  });

  it('requires acknowledgement of the complete version and scoring warning before publish', async () => {
    const { publishAction } = renderEditor();

    expect(screen.getByText(/publishes all 16 profiles atomically/i)).toBeInTheDocument();
    expect(screen.getByText(/does not change scoring rules/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish version' })).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: /I understand this publishes the complete profile version/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish version' }));

    await waitFor(() => expect(publishAction).toHaveBeenCalledOnce());
  });
});
