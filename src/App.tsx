/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CitizenApp } from './components/citizen/CitizenApp';
import { OfficerDashboard } from './components/officer/OfficerDashboard';
import { auth, googleProvider, isFirebaseConfigured } from './lib/firebase';
import {
  checkIsOfficerAdmin,
  subscribeReports,
  upsertUserProfile,
} from './services/reportService';
import { LanguageCode, MetroReport } from './types/metro';

type AppWorkspaceMode = 'citizen' | 'officer';

function MetroSetuApp() {
  const [mode, setMode] = useState<AppWorkspaceMode>('citizen');
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOfficerAdmin, setIsOfficerAdmin] = useState(false);
  const [reports, setReports] = useState<MetroReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!auth || !isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const admin = await checkIsOfficerAdmin(currentUser);
        setIsOfficerAdmin(admin);
      } else {
        setIsOfficerAdmin(false);
        setReports([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !isFirebaseConfigured) {
      setReports([]);
      setReportsLoading(false);
      return;
    }

    setReportsLoading(true);
    const unsub = subscribeReports(
      user.uid,
      isOfficerAdmin,
      (items) => {
        setReports(items);
        setReportsLoading(false);
      },
      (err) => {
        console.error('Reports subscription error:', err.message);
        setReportsLoading(false);
      }
    );

    return () => unsub();
  }, [authReady, user, isOfficerAdmin]);

  const handleSignIn = async () => {
    setAuthNotice(null);
    if (!auth || !isFirebaseConfigured) {
      setAuthNotice(
        'Firebase client configuration is pending. Add VITE_FIREBASE_API_KEY in .env.local or Vercel Environment Variables to enable Google sign-in and Cloud Firestore.'
      );
      return;
    }
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await upsertUserProfile(result.user, language);
      }
    } catch (err) {
      setAuthNotice(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in right now.'
      );
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
  };

  return (
    <>
      {authNotice && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-4"
        >
          <span>{authNotice}</span>
          <button
            type="button"
            onClick={() => setAuthNotice(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {mode === 'officer' ? (
        <OfficerDashboard
          user={user}
          isOfficerAdmin={isOfficerAdmin}
          reports={reports}
          loading={reportsLoading}
          onSignIn={handleSignIn}
          onSwitchToCitizen={() => setMode('citizen')}
        />
      ) : (
        <CitizenApp
          user={user}
          isOfficerAdmin={isOfficerAdmin}
          reports={reports}
          reportsLoading={reportsLoading}
          language={language}
          onLanguageChange={setLanguage}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSwitchToOfficer={() => setMode('officer')}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MetroSetuApp />
    </ErrorBoundary>
  );
}
