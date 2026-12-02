import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Phone,
  PlusCircle,
  TrainFront,
  User as UserIcon,
} from 'lucide-react';
import { PUNE_METRO_GENERAL_INFO, PUNE_METRO_STATIONS, UI_COPY } from '../../data/puneMetroData';
import { upsertUserProfile } from '../../services/reportService';
import { LanguageCode, MetroReport } from '../../types/metro';
import { AskAssistantView } from './AskAssistantView';
import { MyReportsView } from './MyReportsView';
import { ReportIssueView } from './ReportIssueView';

export type CitizenTab = 'home' | 'ask' | 'report' | 'my-reports' | 'profile';

interface CitizenAppProps {
  user: User | null;
  isOfficerAdmin: boolean;
  reports: MetroReport[];
  reportsLoading: boolean;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSwitchToOfficer: () => void;
}

export const CitizenApp: React.FC<CitizenAppProps> = ({
  user,
  isOfficerAdmin,
  reports,
  reportsLoading,
  language,
  onLanguageChange,
  onSignIn,
  onSignOut,
  onSwitchToOfficer,
}) => {
  const [activeTab, setActiveTab] = useState<CitizenTab>('home');
  const [homeAskInput, setHomeAskInput] = useState('');
  const [pendingPrompt, setPendingPrompt] = useState<string>('');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [homeStation, setHomeStation] = useState('Civil Court (Interchange)');
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  const copy = UI_COPY[language];

  const handleStartConversation = (e: React.FormEvent) => {
    e.preventDefault();
    const promptToLaunch = homeAskInput.trim() || copy.suggestedPrompts[0];
    setPendingPrompt(promptToLaunch);
    setHomeAskInput('');
    setActiveTab('ask');
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    await upsertUserProfile(user, language, homeStation);
    setProfileSavedMsg('Preferences saved to Cloud Firestore.');
    setTimeout(() => setProfileSavedMsg(null), 3000);
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex flex-col">
      {/* Desktop / Top Header */}
      <header className="bg-[#102B4E] text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
              <TrainFront className="w-5 h-5 text-white" />
            </span>
            <span className="font-display font-bold text-base sm:text-lg tracking-tight">
              MetroSetu
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200">
            {(
              [
                ['home', copy.navHome],
                ['ask', copy.navAsk],
                ['report', copy.navReport],
                ['my-reports', copy.navMyReports],
                ['profile', copy.navProfile],
              ] as Array<[CitizenTab, string]>
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tabId
                    ? 'text-white border-b-2 border-[#14B8A6]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Right Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSwitchToOfficer}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>Officer Console</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <div>
            {/* Midnight Navy Hero Canvas (matches suggested home screen design) */}
            <section className="bg-[#102B4E] text-white pt-6 pb-10 sm:pt-10 sm:pb-14">
              <div className="max-w-5xl mx-auto px-4 sm:px-6">
                {/* Tagline & Prototype Label */}
                <div className="flex items-center justify-between gap-4 mb-6 text-xs text-slate-300">
                  <span>Your Metro. Your Language. Your Voice.</span>
                  <span className="text-[#14B8A6] font-medium">Demo</span>
                </div>

                {/* Greeting + Language Selector */}
                <div className="flex items-center justify-between gap-4 mb-3">
                  <p className="text-sm font-medium text-slate-200">{copy.greeting}</p>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setLangMenuOpen((prev) => !prev)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <span>{copy.languageLabel}</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    {langMenuOpen && (
                      <div className="absolute right-0 mt-2 w-36 bg-white text-slate-900 rounded-xl shadow-lg border border-slate-200 py-1 z-30">
                        {(['mr', 'hi', 'en'] as LanguageCode[]).map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => {
                              onLanguageChange(code);
                              setLangMenuOpen(false);
                            }}
                            className={`w-full text-left px-3.5 py-2.5 text-sm hover:bg-[#F3F6FA] ${
                              language === code ? 'font-semibold text-[#2563EB]' : 'text-slate-700'
                            }`}
                          >
                            {UI_COPY[code].languageLabel}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Hero Display Headline */}
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white mb-2 max-w-2xl [text-wrap:balance]">
                  {copy.heroTitle}
                </h1>
                <p className="text-sm sm:text-base text-slate-300 mb-6">
                  {copy.heroSubtitle}
                </p>

                {/* Primary Focal Card: Ask MetroSetu */}
                <form
                  onSubmit={handleStartConversation}
                  className="bg-white text-slate-900 rounded-2xl p-5 sm:p-6 shadow-sm border border-slate-200 mb-4"
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <MessageSquare className="w-5 h-5 text-[#102B4E]" />
                    <h2 className="text-base sm:text-lg font-bold text-[#102B4E]">
                      {copy.askTitle}
                    </h2>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 mb-4">
                    {copy.askSubtitle}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={homeAskInput}
                      onChange={(e) => setHomeAskInput(e.target.value)}
                      placeholder={copy.askPlaceholder}
                      className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F3F6FA] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <button
                      type="submit"
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{copy.startConversation}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>

                {/* Secondary Action Pair */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('report')}
                    className="text-left p-4 sm:p-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors flex items-start gap-3.5 min-h-[76px]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm sm:text-base font-semibold text-white">
                        {copy.reportTitle}
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">{copy.reportSubtitle}</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('my-reports')}
                    className="text-left p-4 sm:p-5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors flex items-start gap-3.5 min-h-[76px]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#14B8A6] text-[#102B4E] flex items-center justify-center shrink-0">
                      <ClipboardList className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm sm:text-base font-semibold text-white">
                        {copy.trackTitle}
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">{copy.trackSubtitle}</p>
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* Below-the-fold: Recent Reports & Verified Pune Metro Station Snapshot */}
            <section className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-28 sm:pb-12 space-y-6">
              {/* Recent Reports Strip */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-[#102B4E]">Recent Reports</h3>
                    <p className="text-xs text-slate-500">
                      {user
                        ? 'Your latest station reports stored in Cloud Firestore'
                        : 'Sign in with Google to track your submitted complaints'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (user ? setActiveTab('my-reports') : void onSignIn())}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F3F6FA] hover:bg-slate-200 text-xs font-semibold text-[#102B4E] whitespace-nowrap shrink-0"
                  >
                    {user ? 'View All' : 'Sign in'}
                  </button>
                </div>

                {!user ? (
                  <p className="text-sm text-slate-600">
                    Ask MetroSetu works right away without signing in. Sign in when you are ready to submit and track station issue reports.
                  </p>
                ) : reports.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    No issues reported yet. Tap &ldquo;{copy.reportTitle}&rdquo; above to log your first station report.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {reports.slice(0, 3).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedComplaintId(r.complaintId);
                          setActiveTab('my-reports');
                        }}
                        className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F3F6FA] px-2 -mx-2 rounded-xl transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#102B4E] truncate">
                            {r.station} — {r.category}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            {r.complaintId} · {new Date(r.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#2563EB] whitespace-nowrap shrink-0">
                          {r.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Station Facilities Reference */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-[#102B4E]">
                      Verified Pune Metro Station Directory
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tap any station to ask MetroSetu about its lifts, gates, or interchange info
                    </p>
                  </div>
                  <span className="text-xs text-slate-500">
                    Purple Line · Aqua Line · Civil Court Interchange
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {PUNE_METRO_STATIONS.slice(0, 6).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setPendingPrompt(
                          language === 'mr'
                            ? `${st.nameMr} स्टेशनवरील सुविधा आणि प्रवेशयोग्यतेबद्दल माहिती द्या.`
                            : language === 'hi'
                            ? `${st.nameHi} स्टेशन की सुविधाओं और लिफ्ट के बारे में बताएं।`
                            : `What facilities, lifts, and feeder connections are available at ${st.name}?`
                        );
                        setActiveTab('ask');
                      }}
                      className="text-left p-3.5 rounded-xl bg-[#F3F6FA] hover:bg-blue-50 border border-slate-200 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-semibold text-[#102B4E] truncate">
                          {language === 'mr' ? st.nameMr : language === 'hi' ? st.nameHi : st.name}
                        </span>
                        <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      </div>
                      <p className="text-xs text-slate-500 mb-1.5">
                        {st.line} · {st.stationType}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-1">
                        {st.facilities.slice(0, 3).join(' · ')}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'ask' && (
          <AskAssistantView
            language={language}
            onLanguageChange={onLanguageChange}
            initialPrompt={pendingPrompt}
            onConsumeInitialPrompt={() => setPendingPrompt('')}
          />
        )}

        {activeTab === 'report' && (
          <ReportIssueView
            language={language}
            user={user}
            onSignIn={onSignIn}
            onReportSubmitted={(cid) => {
              setSelectedComplaintId(cid);
              setActiveTab('my-reports');
            }}
          />
        )}

        {activeTab === 'my-reports' && (
          <MyReportsView
            user={user}
            reports={reports}
            loading={reportsLoading}
            initialSelectedComplaintId={selectedComplaintId}
            onSignIn={onSignIn}
            onGoToReport={() => setActiveTab('report')}
          />
        )}

        {activeTab === 'profile' && (
          <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-28 sm:pb-12 space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#102B4E] text-white flex items-center justify-center shrink-0">
                    <UserIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-[#102B4E]">
                      {user ? user.displayName || 'Pune Metro Passenger' : 'Guest Passenger'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {user
                        ? `${user.email} · ${isOfficerAdmin ? 'Authorized Operations Officer' : 'Passenger Account'}`
                        : 'Sign in with Google to sync reports & preferences'}
                    </p>
                  </div>
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Sign in
                  </button>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Preferred Language
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => onLanguageChange(code)}
                        className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-medium border transition-colors ${
                          language === code
                            ? 'bg-[#102B4E] text-white border-[#102B4E]'
                            : 'bg-[#F3F6FA] text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {UI_COPY[code].languageLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-home-station" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Frequent Station
                  </label>
                  <select
                    id="profile-home-station"
                    value={homeStation}
                    onChange={(e) => setHomeStation(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F3F6FA] border border-slate-200 text-sm text-slate-900"
                  >
                    {PUNE_METRO_STATIONS.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.line})
                      </option>
                    ))}
                  </select>
                </div>

                {user && (
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => void handleSaveProfile()}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 transition-colors"
                    >
                      Save Preferences
                    </button>
                    {profileSavedMsg && (
                      <span className="text-xs font-medium text-[#0F766E]">{profileSavedMsg}</span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Helpline & Prototype Disclaimer */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#102B4E]">
                <Phone className="w-4 h-4 text-[#2563EB]" />
                <span>Pune Metro Helpline & Prototype Notice</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {PUNE_METRO_GENERAL_INFO.safetyAndHelpline}
              </p>
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                MetroSetu is an independent student prototype built by Team TITANS (Om Pansare, Atman Borikar, Om Gawande, Atha_2807) and is not officially integrated with Pune Metro systems.
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation (<= 64px height, within 15% mobile viewport cap) */}
      <nav
        aria-label="Passenger mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {(
            [
              ['home', copy.navHome, Home],
              ['ask', copy.navAsk, MessageSquare],
              ['report', copy.navReport, PlusCircle],
              ['my-reports', copy.navMyReports, ClipboardList],
              ['profile', copy.navProfile, UserIcon],
            ] as Array<[CitizenTab, string, React.ComponentType<{ className?: string }>]>
          ).map(([tabId, label, Icon]) => {
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`min-h-[44px] flex flex-col items-center justify-center px-1 ${
                  active ? 'text-[#2563EB]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-1 truncate max-w-full">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
