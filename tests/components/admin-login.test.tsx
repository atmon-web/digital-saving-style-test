import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

afterEach(cleanup);

import {
  AdminLoginForm,
  type LoginAction,
} from '@/src/features/admin/auth/login-form';
import { AdminShell } from '@/src/features/admin/admin-shell';
import { AdminOverview } from '@/src/features/admin/admin-overview';

describe('administrator magic-link login', () => {
  it('submits an email and safe intended route without offering registration', async () => {
    const action: LoginAction = vi.fn(async (_state, formData) => ({
      status: 'sent' as const,
      message: 'Check your inbox for a sign-in link.',
      email: String(formData.get('email')),
    }));

    render(<AdminLoginForm action={action} intendedRoute="/admin/questions" />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'admin@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send secure sign-in link' }));

    await waitFor(() => expect(action).toHaveBeenCalled());
    expect(await screen.findByRole('status')).toHaveTextContent('Check your inbox');
    expect(screen.getByDisplayValue('/admin/questions')).toHaveAttribute('name', 'next');
    expect(screen.queryByText(/register|sign up/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it('associates invalid input errors with the email field', async () => {
    const action: LoginAction = vi.fn(async () => ({
      status: 'error' as const,
      message: 'Enter a valid email address.',
      fieldErrors: { email: ['Enter a valid email address.'] },
    }));

    render(<AdminLoginForm action={action} />);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'not-an-email' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send secure sign-in link' }));

    const error = await screen.findByText('Enter a valid email address.');
    expect(error).toHaveAttribute('id', 'admin-email-error');
    expect(screen.getByLabelText('Email address')).toHaveAttribute(
      'aria-describedby',
      'admin-email-error admin-login-message',
    );
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');
  });

  it('uses a non-enumerating success message for magic-link requests', async () => {
    const action: LoginAction = vi.fn(async () => ({
      status: 'sent' as const,
      message: 'If this address is approved, a sign-in link is on its way.',
    }));

    render(<AdminLoginForm action={action} />);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'unknown@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send secure sign-in link' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'If this address is approved, a sign-in link is on its way.',
    );
  });
});

describe('administrator workspace', () => {
  it('provides protected content navigation and the signed-in identity', () => {
    render(
      <AdminShell identity={{ userId: 'admin-1', email: 'admin@example.test' }}>
        <p>Protected workspace</p>
      </AdminShell>,
    );

    const navigation = screen.getByRole('navigation', { name: 'Administrator navigation' });
    expect(navigation).toContainElement(screen.getByRole('link', { name: 'Profiles' }));
    expect(navigation).toContainElement(screen.getByRole('link', { name: 'Questions' }));
    expect(navigation).toContainElement(screen.getByRole('link', { name: 'Settings' }));
    expect(screen.getAllByText('admin@example.test')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Sign out' })).toHaveLength(2);
    expect(screen.getByText('Protected workspace')).toBeInTheDocument();
  });

  it('summarises content readiness without analytics charts', () => {
    render(<AdminOverview summary={{
      completeness: '44 of 44 required records',
      draftCount: 3,
      missingEnglishFields: 2,
      imageCount: 16,
      versions: { test: 'v3', questions: 'v4', scoring: 'v2' },
      source: 'live',
    }} />);

    expect(screen.getByText('44 of 44 required records')).toBeInTheDocument();
    expect(screen.getByText('3', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('2', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('16', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('v3')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
