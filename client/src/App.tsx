import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getIdTokenResult, onIdTokenChanged, type User } from 'firebase/auth';
import { auth } from './config/firebase';
import { logout } from './components/auth/logout';
import { hasCompletedMfa } from './components/auth/mfaClaim';
import { readAppRole, type AppRole } from './components/auth/roleClaim';
import { LandingPage } from './components/landing/LandingPage';
import { RegistrationForm } from './components/auth/RegistrationForm';
import { EmailVerificationView } from './components/auth/EmailVerificationView';
import { LoginForm } from './components/auth/LoginForm';
import { PasswordRecoveryRequestForm } from './components/auth/PasswordRecoveryRequestForm';
import { PasswordResetForm } from './components/auth/PasswordResetForm';
import { MfaGate } from './components/auth/MfaGate';
import { SignedInPanel } from './components/auth/SignedInPanel';
import { TeamWorkspace } from './components/teams/TeamWorkspace';
import { MyTeamsPage } from './components/teams/MyTeamsPage';
import { CreateTeamPage } from './components/teams/CreateTeamPage';
import { LookingForTeamPage } from './components/LookingForTeamPage';
import { OpenTeamsBoard } from './components/teams/OpenTeamsBoard';
import { RecommendedTeamsPage } from './components/recommendations/RecommendedTeamsPage';
import type { RecommendedTeam } from './components/recommendations/recommendedTeamsApi';
import { ApplicationFormPanel } from './components/teams/ApplicationFormPanel';
import { RequestsPage, type RequestsTab } from './components/RequestsPage';
import { ModerationSafetyPage } from './components/moderation/ModerationSafetyPage';
import { AccountEnforcementPage } from './components/accounts/AccountEnforcementPage';
import { AuditRecordsPage } from './components/audit/AuditRecordsPage';
import { ChatPage } from './components/chat/ChatPage';
import { ChatUnreadProvider } from './components/chat/ChatUnreadContext';
import { ChatCapabilitiesProvider } from './components/chat/ChatCapabilitiesContext';
import { ChatNavigationButton } from './components/chat/ChatUnreadBadge';
import {
  DirectMessageLauncherProvider,
  type DirectMessageLauncher,
  type DirectMessageOpenRequest,
} from './components/chat/directMessageLauncher';
import { NotificationBell } from './components/notifications/NotificationBell';
import { HeaderMenu } from './components/navigation/HeaderMenu';
import type { NotificationTarget } from './components/notifications/notificationTarget';
import type { OpenTeamApplyTarget } from './components/teams/openTeamsApi';
import type { OtpChallenge } from './components/auth/providerSignIn';

type View =
  | 'landing'
  | 'register'
  | 'login'
  | 'mfa'
  | 'verify'
  | 'account'
  | 'recover'
  | 'reset'
  | 'team'
  | 'create-team'
  | 'looking'
  | 'browse-teams'
  | 'recommended-teams'
  | 'requests'
  | 'moderation'
  | 'accounts'
  | 'audit'
  | 'chat';

const getInitialRequestsTab = (): RequestsTab => {
  if (typeof window === 'undefined') return 'applications';
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'invitations' || view === 'my-invitations') return 'invitations';
  return 'applications';
};

const getInitialView = (): View => {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const view = params.get('view');
  if (mode === 'verifyEmail' || view === 'verify' || view === 'resend-verification') {
    return 'verify';
  }
  // Password-reset continue URL may include view=login; mode wins (US-005 S1-P1-14).
  if (mode === 'resetPassword' || view === 'reset') {
    return 'reset';
  }
  if (view === 'login' || view === 'signin') {
    return 'login';
  }
  if (view === 'mfa' || view === 'otp') {
    return 'mfa';
  }
  if (view === 'account') {
    return 'account';
  }
  if (view === 'team') {
    return 'team';
  }
  if (view === 'looking' || view === 'lft') {
    return 'looking';
  }
  if (view === 'recover' || view === 'forgot-password') {
    return 'recover';
  }
  if (view === 'register' || view === 'signup') {
    return 'register';
  }
  if (view === 'browse-teams' || view === 'open-teams') {
    return 'browse-teams';
  }
  if (view === 'recommended-teams' || view === 'recommendations') {
    return 'recommended-teams';
  }
  if (
    view === 'requests' ||
    view === 'applications' ||
    view === 'my-applications' ||
    view === 'invitations' ||
    view === 'my-invitations'
  ) {
    return 'requests';
  }
  if (view === 'moderation' || view === 'safety-queue') {
    return 'moderation';
  }
  if (view === 'accounts' || view === 'account-enforcement') {
    return 'accounts';
  }
  if (view === 'audit' || view === 'audit-records' || view === 'audit-log') {
    return 'audit';
  }
  if (view === 'chat' || view === 'forums' || view === 'messaging') {
    return 'chat';
  }
  return 'landing';
};

/** Per-view document titles (WCAG 2.4.2 Page Titled). */
const VIEW_TITLES: Record<View, string> = {
  landing: 'Find your hackathon team',
  register: 'Create an account',
  login: 'Sign in',
  mfa: 'Verification code',
  verify: 'Verify your email',
  account: 'Your account',
  recover: 'Reset password',
  reset: 'Set a new password',
  team: 'My teams',
  'create-team': 'Create a team',
  looking: 'Find teammates',
  'browse-teams': 'Open teams',
  'recommended-teams': 'Recommended teams',
  requests: 'Requests',
  moderation: 'Moderation',
  accounts: 'Account enforcement',
  audit: 'Audit log',
  chat: 'Chat',
};

const viewDocumentTitle = (view: View): string => `${VIEW_TITLES[view]} · HackMatch`;

/** Builds the ?view= URL for a view so Back/Forward and shared links work (WCAG 2.4.3 / 3.2.3). */
const buildViewSearch = (view: View, teamEventId: string, requestsTab: RequestsTab): string => {
  const params = new URLSearchParams();
  if (view === 'requests') {
    params.set('view', requestsTab === 'invitations' ? 'invitations' : 'requests');
  } else if (view !== 'landing') {
    params.set('view', view);
  }
  if (view === 'team' && teamEventId) params.set('eventId', teamEventId);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

/**
 * After a view change, move keyboard/screen-reader focus to the new page's main heading
 * (falls back to <main>), so the change is announced (WCAG 2.4.3 Focus Order).
 * Headings that appear after data loads are picked up for up to ~1 second.
 */
const focusMainHeading = (): (() => void) => {
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tryFocus = () => {
    const main = document.getElementById('main-content');
    if (!main) return;
    const heading = main.querySelector<HTMLElement>('h1');
    if (heading) {
      if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
      heading.setAttribute('data-view-focus-target', 'true');
      heading.focus({ preventScroll: false });
      return;
    }
    attempts += 1;
    if (attempts < 10) {
      timer = setTimeout(tryFocus, 100);
    } else {
      main.focus();
    }
  };
  timer = setTimeout(tryFocus, 0);
  return () => {
    if (timer) clearTimeout(timer);
  };
};

const navLinkClass = (active: boolean) =>
  `text-sm font-medium rounded px-2 py-1 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-cream ${
    active
      ? 'text-forest-900 font-semibold ring-1 ring-forest'
      : 'text-ink-muted hover:text-forest-800'
  }`;


export function App(): React.JSX.Element {
  const [currentView, setCurrentView] = useState<View>(getInitialView);
  const [verificationEmail, setVerificationEmail] = useState<string>('');
  const [recoveryEmail, setRecoveryEmail] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [applyTarget, setApplyTarget] = useState<OpenTeamApplyTarget | null>(null);
  const [recommendedTeamsRefreshToken, setRecommendedTeamsRefreshToken] = useState(0);
  const [teamEventId, setTeamEventId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return params.get('eventId') ?? '';
  });
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);
  /** null = checking token claims; true = MFA done; false = signed out or MFA still required (#355). */
  const [mfaComplete, setMfaComplete] = useState<boolean | null>(null);
  /** From Firebase `role` claim after MFA session is ready (#359). null while unknown / signed out. */
  const [authRole, setAuthRole] = useState<AppRole | null>(null);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [otpChallenge, setOtpChallenge] = useState<OtpChallenge | null>(null);
  const [passwordSignInPending, setPasswordSignInPending] = useState(false);
  const [requestsTab, setRequestsTab] = useState<RequestsTab>(getInitialRequestsTab);
  const [directMessageRequest, setDirectMessageRequest] = useState<DirectMessageOpenRequest | null>(null);
  const directMessageRequestCounter = useRef(0);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let tokenCheck = 0;
    // onIdTokenChanged covers sign-in/out AND post-MFA token refresh (claim updates).
    // onAuthStateChanged alone left the header stuck on "Verification pending" after OTP (#355).
    const unsubscribe = onIdTokenChanged(auth, (user) => {
      const check = ++tokenCheck;
      setCurrentUser(user);
      if (!user) {
        setMfaComplete(false);
        setAuthRole(null);
        setOtpChallenge(null);
        return;
      }
      setMfaComplete(null);
      setAuthRole(null);
      void getIdTokenResult(user)
        .then((result) => {
          if (cancelled || check !== tokenCheck) return;
          const claims = result.claims as Record<string, unknown>;
          setMfaComplete(hasCompletedMfa(claims));
          setAuthRole(readAppRole(claims));
        })
        .catch(() => {
          if (cancelled || check !== tokenCheck) return;
          // Fail closed: treat as verification still required (do not show full session nav).
          setMfaComplete(false);
          setAuthRole(null);
        });
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const closeMenus = () => {
    setIsMobileMenuOpen(false);
    setAccountMenuOpen(false);
    setAdminMenuOpen(false);
  };

  const goToLanding = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('landing');
  };

  const goToRegister = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('register');
  };

  const goToLogin = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('login');
  };

  const goToAccount = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('account');
  };

  const goToTeam = () => {
    setStatusNotice(null);
    setTeamEventId('');
    closeMenus();
    setCurrentView('team');
  };

  const handleSelectEvent = (eventId: string) => {
    setTeamEventId(eventId);
    setStatusNotice(null);
    closeMenus();
    setCurrentView('team');
  };

  const handleHeaderSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    closeMenus();
    try {
      await logout(auth.currentUser);
      setStatusNotice('You have been signed out.');
      setCurrentView('login');
    } catch {
      setStatusNotice('Failed to sign out cleanly. Please try again.');
    } finally {
      setSigningOut(false);
    }
  };

  const goToCreateTeam = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('create-team');
  };

  const goToLooking = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('looking');
  };

  const goToBrowseTeams = () => {
    setStatusNotice(null);
    setApplyTarget(null);
    closeMenus();
    setCurrentView('browse-teams');
  };

  const goToRecommendedTeams = () => {
    setStatusNotice(null);
    setApplyTarget(null);
    closeMenus();
    setCurrentView('recommended-teams');
  };

  const applyToRecommendedTeam = (team: RecommendedTeam) => {
    setStatusNotice(null);
    setApplyTarget({
      teamId: team.teamId,
      vacancyId: team.vacancyId,
      role: team.vacancyRole,
      teamName: team.teamName,
    });
  };

  const goToRequests = (tab: RequestsTab = 'applications') => {
    setStatusNotice(null);
    setApplyTarget(null);
    setRequestsTab(tab);
    setAccountMenuOpen(false);
    setAdminMenuOpen(false);
    setIsMobileMenuOpen(false);
    setCurrentView('requests');
  };

  const goToModeration = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('moderation');
  };

  const goToAccounts = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('accounts');
  };

  const goToAudit = () => {
    setStatusNotice(null);
    closeMenus();
    setCurrentView('audit');
  };

  const goToChat = () => {
    setStatusNotice(null);
    closeMenus();
    setDirectMessageRequest(null);
    setCurrentView('chat');
  };

  /** #432 — a "Message" button anywhere in the app: open chat on the Direct messages tab. */
  const directMessageLauncher = useMemo<DirectMessageLauncher>(
    () => ({
      openDirectMessage: (participantId: string) => {
        setStatusNotice(null);
        closeMenus();
        directMessageRequestCounter.current += 1;
        setDirectMessageRequest({ participantId, requestId: directMessageRequestCounter.current });
        setCurrentView('chat');
      },
    }),
    // closeMenus only resets local menu state, so the launcher can stay stable across renders.
    []
  );
  const handleDirectMessageRequestHandled = useCallback(() => setDirectMessageRequest(null), []);

  /** US-021 AC 3 — route a clicked notification to its action view. */
  const handleNotificationNavigate = (target: NotificationTarget) => {
    if (target.kind === 'requests') {
      goToRequests(target.tab);
    } else if (target.kind === 'team') {
      if (target.eventId) handleSelectEvent(target.eventId);
      else goToTeam();
    }
  };

  useEffect(() => {
    if (!accountMenuOpen && !adminMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target) return;
      if (target.closest('[data-nav-menu-root="true"]')) return;
      setAccountMenuOpen(false);
      setAdminMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [accountMenuOpen, adminMenuOpen]);

  // WCAG 2.4.2 / 2.4.3 — keep the tab title, URL and focus in sync with the current view.
  // Last page the title/URL/focus were synced for; starts as the initial page so a first load
  // (and React StrictMode's repeated effects) never steals focus or rewrites deep links.
  const syncedPageKey = useRef(`${currentView}|${teamEventId}`);
  const navigatingFromHistory = useRef(false);

  useEffect(() => {
    document.title = viewDocumentTitle(currentView);
  }, [currentView]);

  useEffect(() => {
    const pageKey = `${currentView}|${teamEventId}`;
    if (syncedPageKey.current === pageKey) return;
    syncedPageKey.current = pageKey;
    if (navigatingFromHistory.current) {
      navigatingFromHistory.current = false;
    } else if (typeof window !== 'undefined') {
      const search = buildViewSearch(currentView, teamEventId, requestsTab);
      if (window.location.search !== search) {
        window.history.pushState({ view: currentView }, '', `${window.location.pathname}${search}`);
      }
    }
    return focusMainHeading();
    // Focus moves only when the page (view or team) changes, not on every tab switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentView, teamEventId]);

  useEffect(() => {
    if (currentView !== 'requests' || typeof window === 'undefined') return;
    const search = buildViewSearch('requests', '', requestsTab);
    if (window.location.search !== search) {
      window.history.replaceState({ view: 'requests' }, '', `${window.location.pathname}${search}`);
    }
  }, [currentView, requestsTab]);

  useEffect(() => {
    const onPopState = () => {
      navigatingFromHistory.current = true;
      closeMenus();
      setStatusNotice(null);
      setApplyTarget(null);
      setRequestsTab(getInitialRequestsTab());
      setTeamEventId(new URLSearchParams(window.location.search).get('eventId') ?? '');
      setCurrentView(getInitialView());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // #355 — full app chrome only after Firebase user + MFA claim; primary auth alone is not a session.
  const sessionReady = !passwordSignInPending && Boolean(currentUser) && mfaComplete === true;
  const verificationPending = !passwordSignInPending && Boolean(currentUser) && mfaComplete === false;
  // #359 — ADMIN-only nav links; missing/invalid claim never unlocks admin chrome.
  const showAdminNav = sessionReady && authRole === 'ADMIN';
  const participantIdentifier =
    currentUser?.displayName ||
    (currentUser?.email ? currentUser.email.split('@')[0] : 'participant');

  // Resume an existing primary sign-in. A password attempt in progress owns its navigation
  // until the backend accepts the email for OTP or returns an error.
  useEffect(() => {
    if (!verificationPending) return;
    if (currentView === 'login' || currentView === 'register') {
      setCurrentView('mfa');
    }
  }, [verificationPending, currentView]);

  return (
    <ChatUnreadProvider
      sessionKey={sessionReady ? currentUser?.uid ?? null : null}
      enabled={sessionReady && authRole === 'PART'}
    >
      <ChatCapabilitiesProvider
        sessionKey={sessionReady ? currentUser?.uid ?? null : null}
        enabled={sessionReady && authRole === 'PART'}
      >
      <DirectMessageLauncherProvider value={directMessageLauncher}>
      <div className="flex flex-col min-h-screen bg-cream text-ink font-sans">
      {/* Skip to Content Link for WCAG 2.1 AA Compliance per NR-018 */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-forest focus:text-white focus:rounded"
      >
        Skip to main content
      </a>

      {/* Semantic Header Landmark */}
      <header className="sticky top-0 z-40 bg-cream-50/95 border-b border-cream-200 backdrop-blur" role="banner">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={goToLanding}
            className="flex items-center gap-2 shrink-0 rounded focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-cream"
            aria-label="HackMatch home"
          >
            <span className="font-display text-2xl font-semibold tracking-tight text-forest-900">
              HackMatch
            </span>
          </button>

          {/* Desktop Primary Nav (#358) */}
          <nav className="hidden lg:flex lg:ml-auto items-center gap-3" aria-label="Primary">
            <button
              type="button"
              onClick={goToBrowseTeams}
              aria-current={currentView === 'browse-teams' ? 'page' : undefined}
              className={navLinkClass(currentView === 'browse-teams')}
            >
              Open teams
            </button>

            {sessionReady ? (
              <>
                <button
                  type="button"
                  onClick={goToTeam}
                  aria-current={currentView === 'team' ? 'page' : undefined}
                  className={navLinkClass(currentView === 'team')}
                >
                  My teams
                </button>
                <button
                  type="button"
                  onClick={goToLooking}
                  aria-current={currentView === 'looking' ? 'page' : undefined}
                  className={navLinkClass(currentView === 'looking')}
                >
                  Find teammates
                </button>
                <button
                  type="button"
                  onClick={goToRecommendedTeams}
                  aria-current={currentView === 'recommended-teams' ? 'page' : undefined}
                  className={navLinkClass(currentView === 'recommended-teams')}
                >
                  Recommended teams
                </button>
                <button
                  type="button"
                  onClick={() => goToRequests('applications')}
                  aria-current={currentView === 'requests' ? 'page' : undefined}
                  className={navLinkClass(currentView === 'requests')}
                >
                  Requests
                </button>

                {showAdminNav && (
                  <HeaderMenu
                    label="Admin"
                    triggerText="Admin"
                    open={adminMenuOpen}
                    onOpenChange={(open) => {
                      setAdminMenuOpen(open);
                      if (open) setAccountMenuOpen(false);
                    }}
                    triggerClassName="text-sm font-semibold rounded-md px-3 py-2 border border-cream-300 text-ink hover:bg-cream-100 focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-cream"
                    items={[
                      { key: 'moderation', label: 'Moderation', onSelect: goToModeration },
                      { key: 'accounts', label: 'Accounts', onSelect: goToAccounts },
                      { key: 'audit', label: 'Audit log', onSelect: goToAudit },
                    ]}
                  />
                )}

                <HeaderMenu
                  label="Account"
                  triggerText={participantIdentifier}
                  open={accountMenuOpen}
                  onOpenChange={(open) => {
                    setAccountMenuOpen(open);
                    if (open) setAdminMenuOpen(false);
                  }}
                  containerClassName="relative ml-1"
                  triggerClassName="text-sm font-semibold rounded-md px-3.5 py-2 border border-cream-300 text-ink hover:bg-cream-100 focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-cream"
                  items={[
                    { key: 'profile', label: 'Profile', onSelect: goToAccount },
                    {
                      key: 'sign-out',
                      label: signingOut ? 'Signing out...' : 'Sign out',
                      onSelect: () => void handleHeaderSignOut(),
                      disabled: signingOut,
                    },
                  ]}
                />
              </>
            ) : verificationPending ? (
              <>
                <span
                  className="text-xs font-semibold uppercase tracking-wide text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1"
                  data-testid="header-verification-pending"
                >
                  Verification pending
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusNotice(null);
                    closeMenus();
                    setCurrentView('mfa');
                  }}
                  className="text-sm font-medium text-forest-800 hover:underline rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-forest"
                >
                  Enter code
                </button>
                <button
                  type="button"
                  onClick={() => void handleHeaderSignOut()}
                  disabled={signingOut}
                  className="text-sm font-semibold rounded-md px-3.5 py-2 border border-cream-300 text-ink hover:bg-cream-100 focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-cream disabled:opacity-50"
                >
                  {signingOut ? 'Signing out...' : `Sign out (${participantIdentifier})`}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={goToLogin}
                  aria-current={currentView === 'login' ? 'page' : undefined}
                  className={navLinkClass(currentView === 'login')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={goToRegister}
                  aria-current={currentView === 'register' ? 'page' : undefined}
                  className="text-sm font-semibold rounded-md px-3.5 py-2 bg-forest text-white hover:bg-forest-800 focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-cream"
                >
                  Create account
                </button>
              </>
            )}
          </nav>

          {/* US-021 — notification bell for signed-in participants (ADMIN has no participant alerts). */}
          {sessionReady && !showAdminNav && (
            <div className="ml-auto lg:ml-0">
              <NotificationBell onNavigate={handleNotificationNavigate} />
            </div>
          )}

          {/* Use the collapsed menu until the full navigation has room. */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-cream-200 text-ink lg:hidden focus:outline-none focus:ring-2 focus:ring-forest"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              {isMobileMenuOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {isMobileMenuOpen && (
          <div
            className="lg:hidden border-t border-cream-200 bg-cream-50 px-4 pt-3 pb-4 space-y-2"
            role="region"
            aria-label="Mobile navigation"
          >
            <button
              type="button"
              onClick={goToBrowseTeams}
              className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
            >
              Open teams
            </button>
            {sessionReady ? (
              <>
                <button
                  type="button"
                  onClick={goToTeam}
                  className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                >
                  My teams
                </button>
                <button
                  type="button"
                  onClick={goToLooking}
                  className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                >
                  Find teammates
                </button>
                <button
                  type="button"
                  onClick={goToRecommendedTeams}
                  className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                >
                  Recommended teams
                </button>
                <button
                  type="button"
                  onClick={() => goToRequests('applications')}
                  className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                >
                  Requests
                </button>
                {showAdminNav && (
                  <>
                    <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      Admin
                    </p>
                    <button
                      type="button"
                      onClick={goToModeration}
                      className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                    >
                      Moderation
                    </button>
                    <button
                      type="button"
                      onClick={goToAccounts}
                      className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                    >
                      Accounts
                    </button>
                    <button
                      type="button"
                      onClick={goToAudit}
                      className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                    >
                      Audit log
                    </button>
                  </>
                )}
                <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Account
                </p>
                <button
                  type="button"
                  onClick={goToAccount}
                  className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                >
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => void handleHeaderSignOut()}
                  disabled={signingOut}
                  className="block w-full text-left px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-cream-100 rounded"
                >
                  {signingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </>
            ) : verificationPending ? (
              <>
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                  Verification pending
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStatusNotice(null);
                    setIsMobileMenuOpen(false);
                    setCurrentView('mfa');
                  }}
                  className="block w-full text-left px-3 py-2 text-sm font-medium text-forest-800 hover:bg-cream-100 rounded"
                >
                  Enter code
                </button>
                <button
                  type="button"
                  onClick={handleHeaderSignOut}
                  disabled={signingOut}
                  className="block w-full text-left px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-cream-100 rounded"
                >
                  {signingOut ? 'Signing out...' : `Sign out (${participantIdentifier})`}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={goToLogin}
                  className="block w-full text-left px-3 py-2 text-sm font-medium text-ink hover:bg-cream-100 rounded"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={goToRegister}
                  className="block w-full text-center px-4 py-2 bg-forest text-white text-sm font-semibold rounded hover:bg-forest-800"
                >
                  Create account
                </button>
              </>
            )}
          </div>
        )}
      </header>

      {/* Semantic Main Content Landmark */}
      <main
        id="main-content"
        className={`flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${
          currentView === 'landing' ? 'py-6 md:py-8' : 'py-10 md:py-14'
        }`}
        role="main"
        tabIndex={-1}
      >
        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 max-w-lg mx-auto p-4 bg-forest-50 border border-forest-100 text-forest-900 text-sm rounded-md"
          >
            {statusNotice}
          </div>
        )}

        {/* View Routing: Landing vs. Team vs. Account vs. Email Verification vs. Reset vs. Recover vs. Login vs. Register */}
        {currentView === 'landing' ? (
          <LandingPage
            onNavigateToRegister={goToRegister}
            onNavigateToLogin={goToLogin}
            onNavigateToTeams={goToTeam}
            onNavigateToProfile={goToAccount}
            onNavigateToOpenTeams={goToBrowseTeams}
            onNavigateToLooking={goToLooking}
            currentUser={currentUser}
          />
        ) : currentView === 'create-team' ? (
          <section aria-labelledby="create-team-heading">
            <h2 id="create-team-heading" className="sr-only">
              Create a Team
            </h2>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {() => (
                <CreateTeamPage
                  onCancel={goToTeam}
                  onCreated={(newTeam) => {
                    setStatusNotice(`Team "${newTeam.name}" created successfully!`);
                    goToTeam();
                  }}
                />
              )}
            </MfaGate>
          </section>
        ) : currentView === 'team' ? (
          <section aria-labelledby="team-heading">
            <h2 id="team-heading" className="sr-only">
              My Teams
            </h2>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {() => {
                const UUID_REGEX =
                  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
                if (!teamEventId || !UUID_REGEX.test(teamEventId.trim())) {
                  return (
                    <MyTeamsPage
                      onCreateTeam={goToCreateTeam}
                      onSelectTeam={(eventId) => {
                        handleSelectEvent(eventId);
                      }}
                    />
                  );
                }
                return (
                  <div className="space-y-6">
                    <div className="max-w-4xl mx-auto flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setTeamEventId('');
                        }}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-forest-800 hover:text-forest-900 hover:underline focus:outline-none focus:ring-2 focus:ring-forest rounded px-2 py-1"
                      >
                        ← Back to My Teams
                      </button>
                    </div>
                    <TeamWorkspace eventId={teamEventId.trim()} />
                  </div>
                );
              }}
            </MfaGate>
          </section>
        ) : currentView === 'looking' ? (
          <section aria-labelledby="looking-heading">
            <h1 id="looking-heading" className="sr-only">
              Looking for Team
            </h1>
            <LookingForTeamPage
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setCurrentView('login');
              }}
              onBackToLanding={goToLanding}
            />
          </section>
        ) : currentView === 'chat' ? (
          <section aria-labelledby="chat-heading">
            <h2 id="chat-heading" className="sr-only">
              Participant Chat Forums and Messaging
            </h2>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {() => (
                <ChatPage
                  onNavigateToSignIn={() => {
                    setStatusNotice(null);
                    setCurrentView('login');
                  }}
                  onNavigateAway={goToLanding}
                  directMessageRequest={directMessageRequest}
                  onDirectMessageRequestHandled={handleDirectMessageRequestHandled}
                />
              )}
            </MfaGate>
          </section>
        ) : currentView === 'recommended-teams' ? (
          <>
            <ApplicationFormPanel
              target={applyTarget}
              onClose={() => setApplyTarget(null)}
              onSuccess={(notice) => {
                setStatusNotice(notice);
                setRecommendedTeamsRefreshToken((token) => token + 1);
              }}
            />
            {/* RecommendedTeamsPage renders its own <section> and <h1>; no duplicate landmark here. */}
          <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setApplyTarget(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {() => (
                <RecommendedTeamsPage
                  onNavigateToSignIn={goToLogin}
                  onGoToLookingForTeam={goToLooking}
                  onGoToProfile={goToAccount}
                  onBrowseOpenTeams={goToBrowseTeams}
                  onApply={applyToRecommendedTeam}
                  refreshToken={recommendedTeamsRefreshToken}
                />
              )}
            </MfaGate>
          </>
        ) : currentView === 'browse-teams' ? (
          <>
            <ApplicationFormPanel
              target={applyTarget}
              onClose={() => setApplyTarget(null)}
              onSuccess={(notice) => setStatusNotice(notice)}
            />
            <OpenTeamsBoard
              currentUser={currentUser}
              onNavigateToSignIn={goToLogin}
              onNavigateToMfa={() => {
                setStatusNotice(null);
                setIsMobileMenuOpen(false);
                setCurrentView('mfa');
              }}
              onApply={(target) => {
                setStatusNotice(null);
                setApplyTarget(target);
              }}
            />
          </>
        ) : currentView === 'requests' ? (
          // RequestsPage renders its own <section> and <h1>; no duplicate landmark here.
        <MfaGate
            initialChallenge={otpChallenge}
            onNavigateToSignIn={() => {
              setStatusNotice(null);
              setOtpChallenge(null);
              setCurrentView('login');
            }}
          >
            {() => (
              <RequestsPage
                activeTab={requestsTab}
                onTabChange={setRequestsTab}
                onStatusNotice={(notice) => setStatusNotice(notice)}
                onViewRoster={(eventId) => {
                  setStatusNotice(null);
                  closeMenus();
                  setTeamEventId(eventId);
                  setCurrentView('team');
                }}
              />
            )}
          </MfaGate>
        ) : currentView === 'account' ? (
          <section aria-labelledby="account-heading">
            <h1 id="account-heading" className="sr-only">
              Your Account
            </h1>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {(user) => (
                <SignedInPanel
                  email={user.email}
                  onSignedOut={() => {
                    setStatusNotice('You have been signed out.');
                    setCurrentView('login');
                  }}
                />
              )}
            </MfaGate>
          </section>
        ) : currentView === 'moderation' ? (
          <section aria-labelledby="moderation-heading">
            <h1 id="moderation-heading" className="sr-only">
              Content Moderation Safety Queue
            </h1>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {() => (
                <ModerationSafetyPage
                  onNavigateAway={() => {
                    setStatusNotice(null);
                    setCurrentView('landing');
                  }}
                />
              )}
            </MfaGate>
          </section>
        ) : currentView === 'accounts' ? (
          <section aria-labelledby="accounts-heading">
            <h1 id="accounts-heading" className="sr-only">
              Administrative Account Enforcement
            </h1>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {() => (
                <AccountEnforcementPage
                  onNavigateAway={() => {
                    setStatusNotice(null);
                    setCurrentView('landing');
                  }}
                />
              )}
            </MfaGate>
          </section>
        ) : currentView === 'audit' ? (
          <section aria-labelledby="audit-heading">
            <h1 id="audit-heading" className="sr-only">
              Administrative Audit Records
            </h1>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
            >
              {() => (
                <AuditRecordsPage
                  onNavigateAway={() => {
                    setStatusNotice(null);
                    setCurrentView('landing');
                  }}
                />
              )}
            </MfaGate>
          </section>
        ) : currentView === 'mfa' ? (
          <section aria-labelledby="mfa-heading">
            <h1 id="mfa-heading" className="sr-only">
              Two-Factor Authentication
            </h1>
            <MfaGate
              initialChallenge={otpChallenge}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setOtpChallenge(null);
                setCurrentView('login');
              }}
              onAuthorized={() => {
                setOtpChallenge(null);
                setMfaComplete(true);
                setCurrentView('landing');
              }}
            >
              {() => (
                <div
                  role="status"
                  aria-live="polite"
                  aria-busy="true"
                  className="max-w-md w-full mx-auto p-6 bg-white rounded-xl border border-cream-200 text-center shadow-sm"
                >
                  <div
                    className="mx-auto mb-3 h-8 w-8 rounded-full border-4 border-forest-100 border-t-forest animate-spin"
                    aria-hidden="true"
                  />
                  <p className="text-sm text-ink-muted">Redirecting to hackathon events...</p>
                </div>
              )}
            </MfaGate>
          </section>
        ) : currentView === 'verify' ? (
          <section aria-labelledby="verification-heading">
            <h1 id="verification-heading" className="sr-only">
              Account Verification
            </h1>
            <EmailVerificationView
              initialEmail={verificationEmail}
              onBackToSignIn={goToLogin}
              onNavigateToSignIn={() => {
                setStatusNotice('Participant account verified! You can now sign in.');
                setCurrentView('login');
              }}
              onNavigateToRegister={() => {
                setStatusNotice(null);
                setCurrentView('register');
              }}
            />
          </section>
        ) : currentView === 'login' ? (
          <section aria-labelledby="login-heading">
            <h1 id="login-heading" className="sr-only">
              Sign In
            </h1>
            <LoginForm
              onPrimaryAuthPendingChange={setPasswordSignInPending}
              onEmailVerificationRequired={({ email, message }) => {
                setOtpChallenge(null);
                setVerificationEmail(email);
                setStatusNotice(message);
                closeMenus();
                setCurrentView('verify');
              }}
              onNavigateToRegister={() => setCurrentView('register')}
              onNavigateToPasswordRecovery={(email) => {
                setRecoveryEmail(email ?? '');
                setStatusNotice(null);
                setCurrentView('recover');
              }}
              onPrimaryAuthSuccess={(result) => {
                setOtpChallenge(result.challenge);
                setStatusNotice(null);
                setCurrentView('mfa');
              }}
              onPrimaryAuthNeedsMfa={({ message }) => {
                setOtpChallenge(null);
                setStatusNotice(message);
                setCurrentView('mfa');
              }}
            />
          </section>
        ) : currentView === 'recover' ? (
          <section aria-labelledby="recovery-heading">
            <h1 id="recovery-heading" className="sr-only">
              Password Recovery
            </h1>
            <PasswordRecoveryRequestForm
              initialEmail={recoveryEmail}
              onNavigateToSignIn={() => {
                setStatusNotice(null);
                setCurrentView('login');
              }}
              onNavigateToRegister={() => {
                setStatusNotice(null);
                setCurrentView('register');
              }}
            />
          </section>
        ) : currentView === 'reset' ? (
          <section aria-labelledby="password-reset-heading">
            <h1 id="password-reset-heading" className="sr-only">
              Set New Password
            </h1>
            <PasswordResetForm
              onNavigateToSignIn={() => {
                setStatusNotice(
                  'Password updated. Sign in with your new password — you will need the email OTP before access.'
                );
                setOtpChallenge(null);
                setCurrentView('login');
              }}
              onNavigateToRecover={() => {
                setStatusNotice(null);
                setCurrentView('recover');
              }}
            />
          </section>
        ) : (
          <section aria-labelledby="registration-heading">
            <h1 id="registration-heading" className="sr-only">
              Participant Registration
            </h1>
            <RegistrationForm
              onNavigateToVerification={(email) => {
                if (email) setVerificationEmail(email);
                setStatusNotice(null);
                setCurrentView('verify');
              }}
              onRequiresOtp={(challenge) => {
                setOtpChallenge(challenge);
                setStatusNotice(null);
                setCurrentView('mfa');
              }}
            />
          </section>
        )}
      </main>

      {/* Semantic Footer Landmark */}
      <footer className="border-t border-cream-200 bg-cream-50 py-6" role="contentinfo">
        <div className={`max-w-7xl mx-auto pr-4 sm:pr-6 lg:pr-8 flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center text-sm text-ink-muted ${sessionReady ? 'pl-24 min-[1440px]:pl-8' : 'pl-4 sm:pl-6 lg:pl-8'}`}>
          <p>© 2026 HackMatch Team 1. All rights reserved.</p>
          <p>HackMatch</p>
        </div>
      </footer>

      {/* #358 — Chat as floating action (not in primary navbar) */}
      {sessionReady && (
        <ChatNavigationButton
          onClick={goToChat}
          active={currentView === 'chat'}
        />
      )}
      </div>
      </DirectMessageLauncherProvider>
      </ChatCapabilitiesProvider>
    </ChatUnreadProvider>
  );
}

export default App;
