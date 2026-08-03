'use client';

import { useActionState } from 'react';

import { loginAction, type LoginState } from './actions';

export type LoginAction = (
  previousState: LoginState | null,
  formData: FormData,
) => Promise<LoginState>;

export interface AdminLoginFormProps {
  action?: LoginAction;
  intendedRoute?: string;
}

export function AdminLoginForm({
  action = loginAction,
  intendedRoute = '/admin/dashboard',
}: AdminLoginFormProps) {
  const [state, formAction, pending] = useActionState(action, null);
  const emailError = state?.fieldErrors?.email?.[0];
  const describedBy = emailError
    ? 'admin-email-error admin-login-message'
    : state?.message ? 'admin-login-message' : undefined;

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <input type="hidden" name="next" value={intendedRoute} />
      <div className="grid gap-2">
        <label className="font-semibold" htmlFor="admin-email">Email address</label>
        <input
          aria-describedby={describedBy}
          aria-invalid={emailError ? 'true' : undefined}
          autoComplete="email"
          className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white px-4 py-3"
          defaultValue={state?.email}
          id="admin-email"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
        {emailError ? (
          <p className="text-sm text-[var(--warning)]" id="admin-email-error">{emailError}</p>
        ) : null}
      </div>

      {state?.message ? (
        <p
          aria-live="polite"
          className={state.status === 'sent'
            ? 'rounded-[var(--radius-sm)] bg-[var(--sage)]/35 p-3 text-sm'
            : 'rounded-[var(--radius-sm)] bg-[var(--soft-yellow)]/25 p-3 text-sm'}
          id="admin-login-message"
          role={state.status === 'sent' ? 'status' : 'alert'}
        >
          {emailError ? 'There is a problem with the form.' : state.message}
        </p>
      ) : null}

      <button
        className="rounded-full border-2 border-[var(--ink)] bg-[var(--ink)] px-5 py-3 font-semibold text-[var(--surface)] disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? 'Sending…' : 'Send secure sign-in link'}
      </button>
    </form>
  );
}
