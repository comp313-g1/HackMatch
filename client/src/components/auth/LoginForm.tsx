import React, { useState } from 'react';
import { signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { auth } from '../../config/firebase';
import {
  validateLoginInput,
  describeLoginError,
  type LoginError,
  type LoginValidationErrors,
} from './loginErrors';
import { assertAccountActive } from './accountStatus';
import { requestMfaChallenge } from './mfaChallenge';
import type { OtpChallenge } from './providerSignIn';
import { AuthSplitLayout } from './AuthSplitLayout';

export interface PrimaryAuthResult {
  email: string;
  user: User;
  challenge: OtpChallenge;
}

export interface LoginFormProps {
  /** Called after Firebase accepts the password; the email OTP step (US-004) must follow. */
  onPrimaryAuthSuccess?: (result: PrimaryAuthResult) => void;
  /**
   * Firebase password auth succeeded but the OTP challenge could not be issued yet
   * (rate limit, delivery failure, lock). Parent should open the MFA gate — do not
   * leave the user on Sign In while the header already shows their name.
   */
  onPrimaryAuthNeedsMfa?: (payload: { user: User; message: string }) => void;
  onPrimaryAuthPendingChange?: (pending: boolean) => void;
  onEmailVerificationRequired?: (payload: { email: string; message: string }) => void;
  onNavigateToRegister?: () => void;
  /** Opens the password-recovery request page (US-005). */
  onNavigateToPasswordRecovery?: (email?: string) => void;
}

const inputClass =
  'w-full px-3 py-2 border rounded-md shadow-sm text-sm bg-white focus:outline-none focus:ring-2 focus:ring-forest focus:border-forest disabled:bg-cream-100 disabled:text-ink-muted';
const primaryBtnClass =
  'w-full mt-2 py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-semibold text-white bg-forest hover:bg-forest-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-forest disabled:opacity-50';
const secondaryBtnClass =
  'w-full py-2 px-4 border border-cream-200 rounded-md shadow-sm text-sm font-medium text-ink bg-white hover:bg-cream-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-forest';

export function LoginForm({
  onPrimaryAuthSuccess,
  onPrimaryAuthNeedsMfa,
  onPrimaryAuthPendingChange,
  onEmailVerificationRequired,
  onNavigateToRegister,
  onNavigateToPasswordRecovery,
}: LoginFormProps): React.JSX.Element {
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<LoginValidationErrors>({});
  const [formError, setFormError] = useState<LoginError | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    setFormError(null);

    const errors = validateLoginInput(email, password);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    onPrimaryAuthPendingChange?.(true);
    const normalizedEmail = email.trim().toLowerCase();
    let firebaseUser: User | null = null;

    try {
      const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      firebaseUser = credential.user;
      // Block suspended / Firebase-disabled accounts before any MFA or session step (US-003-T4).
      await assertAccountActive(credential.user);
      // US-004 AC 1 / FR-009: generate + email a cryptographically random 6-digit OTP.
      const challenge = await requestMfaChallenge(credential.user);
      setPassword('');
      setSignedInEmail(normalizedEmail);
      onPrimaryAuthSuccess?.({
        email: normalizedEmail,
        user: credential.user,
        challenge: {
          challengeId: challenge.challengeId,
          email: challenge.email,
          expiresInSeconds: challenge.expiresInSeconds,
          message: challenge.message,
        },
      });
    } catch (err: unknown) {
      const loginError = describeLoginError(err);
      // Password already accepted: Firebase user exists. Hand off to MFA instead of
      // leaving Sign In + "Verification pending" header out of sync.
      const needsMfaHandoff =
        Boolean(firebaseUser) &&
        (loginError.kind === 'throttled' ||
          loginError.kind === 'otp_delivery' ||
          loginError.kind === 'locked');
      if (needsMfaHandoff && firebaseUser && onPrimaryAuthNeedsMfa) {
        setPassword('');
        onPrimaryAuthNeedsMfa({ user: firebaseUser, message: loginError.message });
        return;
      }
      // A Firebase identity from a failed login is only pre-authenticated.
      if (firebaseUser && auth.currentUser?.uid === firebaseUser.uid) {
        try {
          await signOut(auth);
        } catch {
          // Keep the original sign-in outcome visible if the SDK cannot clear local auth.
        }
      }
      if (loginError.kind === 'unverified' && firebaseUser && onEmailVerificationRequired) {
        setPassword('');
        onEmailVerificationRequired({ email: normalizedEmail, message: loginError.message });
        return;
      }
      setFormError(loginError);
      if (
        loginError.kind === 'credentials' ||
        loginError.kind === 'suspended' ||
        loginError.kind === 'disabled' ||
        loginError.kind === 'unverified'
      ) {
        setPassword('');
      }
    } finally {
      setLoading(false);
      onPrimaryAuthPendingChange?.(false);
    }
  };

  const handleUseDifferentAccount = () => {
    setSignedInEmail(null);
    setEmail('');
    setPassword('');
    setFieldErrors({});
    setFormError(null);
  };

  if (signedInEmail) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="max-w-md w-full mx-auto p-6 bg-white rounded-xl border border-cream-200 shadow-sm"
      >
        <h2 className="font-display text-xl font-semibold text-center text-forest-900 mb-2">
          Password Accepted
        </h2>
        <p className="text-sm text-ink-muted text-center mb-4">
          Signed in as <span className="font-semibold text-ink">{signedInEmail}</span>.
        </p>
        <div className="p-3 bg-forest-50 border border-forest-100 text-forest-900 text-xs rounded-md mb-6">
          <p className="font-medium mb-1">One more step:</p>
          <p>
            For your security, you must enter the one-time code sent to your email before you can
            use your account.
          </p>
        </div>
        <button type="button" onClick={handleUseDifferentAccount} className={secondaryBtnClass}>
          Use a different account
        </button>
      </div>
    );
  }

  return (
    <AuthSplitLayout
      title="Sign In"
      description="Sign in with your HackMatch email and password."
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md"
        >
          {formError.message}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-ink mb-1">
            Email Address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            disabled={loading}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            className={`${inputClass} ${
              fieldErrors.email ? 'border-red-300 text-red-900' : 'border-cream-200'
            }`}
            placeholder="jane@example.com"
          />
          {fieldErrors.email && (
            <p id="login-email-error" role="alert" className="mt-1 text-xs text-red-600">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-ink mb-1">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            disabled={loading}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
            className={`${inputClass} ${
              fieldErrors.password ? 'border-red-300 text-red-900' : 'border-cream-200'
            }`}
            placeholder="••••••••"
          />
          {fieldErrors.password && (
            <p id="login-password-error" role="alert" className="mt-1 text-xs text-red-600">
              {fieldErrors.password}
            </p>
          )}
          {onNavigateToPasswordRecovery && (
            <p className="mt-2 text-right">
              <button
                type="button"
                onClick={() => onNavigateToPasswordRecovery(email.trim() || undefined)}
                disabled={loading}
                className="text-xs font-medium text-forest-700 underline hover:text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest rounded"
              >
                Forgot password?
              </button>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          aria-busy={loading}
          className={primaryBtnClass}
        >
          {loading ? 'Signing In...' : 'Sign In'}
        </button>
      </form>

      {onNavigateToRegister && (
        <p className="mt-4 text-sm text-center text-ink-muted">
          New to HackMatch?{' '}
          <button
            type="button"
            onClick={onNavigateToRegister}
            className="font-medium text-forest-700 underline hover:text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest rounded"
          >
            Create an account
          </button>
        </p>
      )}
    </AuthSplitLayout>
  );
}

export default LoginForm;
