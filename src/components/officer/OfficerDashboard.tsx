import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  CheckCircle2,
  Clock,
  CopyCheck,
  Database,
  FileText,
  Filter,
  LayoutDashboard,
  Loader2,
  LogIn,
  Menu,
  Search,
  ShieldAlert,
  Smartphone,
  Sparkles,
  TrainFront,
  Wrench,
  X,
} from 'lucide-react';
import { PUNE_METRO_STATIONS } from '../../data/puneMetroData';
import {
  seedSampleReportsForDemo,
  updateReportByOfficer,
} from '../../services/reportService';
import {
  DuplicateCluster,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  MetroReport,
  StationInsightResult,
} from '../../types/metro';

export type OfficerSection =
  | 'overview'
  | 'reports'
  | 'priority-queue'
  | 'duplicates'
  | 'insights';

interface OfficerDashboardProps {
  user: User | null;
  isOfficerAdmin: boolean;
  reports: MetroReport[];
  loading: boolean;
  onSignIn: () => Promise<void>;
  onSwitchToCitizen: () => void;
}

function PriorityText({ priority }: { priority: IssuePriority }) {
  if (priority === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
        <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
        Critical
      </span>
    );
  }
  if (priority === 'High') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        High
      </span>
    );
  }
  if (priority === 'Medium') {
    return <span className="text-xs font-medium text-[#2563EB]">Medium</span>;
  }
  return <span className="text-xs font-medium text-slate-600">Low</span>;
}

function StatusText({ status }: { status: IssueStatus }) {
  if (status === 'Resolved' || status === 'Closed') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
        <Wrench className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      {status}
    </span>
  );
}

export const OfficerDashboard: React.FC<OfficerDashboardProps> = ({
  user,
  isOfficerAdmin,
  reports,
  loading,
  onSignIn,
  onSwitchToCitizen,
}) => {
  const [section, setSection] = useState<OfficerSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [stationFilter, setStationFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Selected report drawer
  const [activeReport, setActiveReport] = useState<MetroReport | null>(null);
  const [editStatus, setEditStatus] = useState<IssueStatus>('Submitted');
  const [editPriority, setEditPriority] = useState<IssuePriority>('Medium');
  const [editCategory, setEditCategory] = useState<IssueCategory>('Other');
  const [editOfficerNotes, setEditOfficerNotes] = useState('');
  const [editDuplicateOf, setEditDuplicateOf] = useState('');
  const [timelineNote, setTimelineNote] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Gemini Duplicate Review & Insights
  const [dupClusters, setDupClusters] = useState<DuplicateCluster[]>([]);
  const [scanningDups, setScanningDups] = useState(false);
  const [insights, setInsights] = useState<StationInsightResult | null>(null);
  const [generatingInsights, setGeneratingInsights] = useState(false);
  const [seedingSamples, setSeedingSamples] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const openReportEditor = (r: MetroReport) => {
    setActiveReport(r);
    setEditStatus(r.status);
    setEditPriority(r.priority);
    setEditCategory(r.category);
    setEditOfficerNotes(r.officerNotes);
    setEditDuplicateOf(r.duplicateOfId);
    setTimelineNote('');
    setActionError(null);
  };

  // KPIs
  const kpis = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter(
      (r) => r.status === 'Submitted' || r.status === 'Under Review' || r.status === 'In Progress'
    ).length;
    const highPriority = reports.filter(
      (r) =>
        (r.priority === 'Critical' || r.priority === 'High') &&
        r.status !== 'Resolved' &&
        r.status !== 'Closed'
    ).length;
    const resolved = reports.filter(
      (r) => r.status === 'Resolved' || r.status === 'Closed'
    ).length;
    return { total, pending, highPriority, resolved };
  }, [reports]);

  // Filtered list
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (stationFilter !== 'All' && r.station !== stationFilter) return false;
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (priorityFilter !== 'All' && r.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.complaintId} ${r.station} ${r.category} ${r.aiSummary} ${r.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, searchQuery, stationFilter, categoryFilter, priorityFilter, statusFilter]);

  const priorityQueue = useMemo(() => {
    const weight: Record<IssuePriority, number> = {
      Critical: 0,
      High: 1,
      Medium: 2,
      Low: 3,
    };
    return reports
      .filter(
        (r) =>
          (r.priority === 'Critical' || r.priority === 'High') &&
          r.status !== 'Resolved' &&
          r.status !== 'Closed'
      )
      .sort((a, b) => weight[a.priority] - weight[b.priority] || b.createdAt - a.createdAt);
  }, [reports]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reports) {
      counts.set(r.category, (counts.get(r.category) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [reports]);

  const stationBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reports) {
      counts.set(r.station, (counts.get(r.station) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([station, count]) => ({ station, count }))
      .sort((a, b) => b.count - a.count);
  }, [reports]);

  const lineBreakdown = useMemo(() => {
    const counts = { 'Purple Line': 0, 'Aqua Line': 0, Interchange: 0 };
    for (const r of reports) {
      if (r.line in counts) counts[r.line] += 1;
    }
    return counts;
  }, [reports]);

  const handleSaveOfficerUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReport) return;
    if (!isOfficerAdmin) {
      setActionError(
        'Officer status transitions require an authorized admin Google account (ompansare584@gmail.com).'
      );
      return;
    }
    setSavingUpdate(true);
    setActionError(null);
    try {
      await updateReportByOfficer({
        report: activeReport,
        status: editStatus,
        priority: editPriority,
        category: editCategory,
        officerNotes: editOfficerNotes,
        duplicateOfId: editDuplicateOf,
        timelineNote,
      });
      setActionBanner(`Updated ${activeReport.complaintId} to ${editStatus}.`);
      setActiveReport(null);
      setTimeout(() => setActionBanner(null), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save update.');
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleRunDuplicateScan = async () => {
    if (reports.length < 2) {
      setActionError('At least 2 reports are needed to scan for potential duplicates.');
      return;
    }
    setScanningDups(true);
    setActionError(null);
    try {
      const res = await fetch('/api/find-duplicates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reports: reports.map((r) => ({
            id: r.id,
            complaintId: r.complaintId,
            station: r.station,
            category: r.category,
            priority: r.priority,
            status: r.status,
            aiSummary: r.aiSummary,
            description: r.description,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Duplicate scan failed.');
      setDupClusters(data.clusters || []);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to scan duplicates.');
    } finally {
      setScanningDups(false);
    }
  };

  const handleLinkDuplicate = async (duplicateCid: string, primaryCid: string) => {
    const target = reports.find((r) => r.complaintId === duplicateCid);
    if (!target) return;
    if (!isOfficerAdmin) {
      setActionError('Linking duplicates in Firestore requires an authorized Officer account.');
      return;
    }
    try {
      await updateReportByOfficer({
        report: target,
        status: 'Under Review',
        priority: target.priority,
        category: target.category,
        officerNotes: `${target.officerNotes ? `${target.officerNotes}\n` : ''}Linked as potential duplicate of ${primaryCid}.`,
        duplicateOfId: primaryCid,
        timelineNote: `Flagged as potentially related to ${primaryCid} during duplicate review.`,
      });
      setActionBanner(`Linked ${duplicateCid} to primary report ${primaryCid}.`);
      setTimeout(() => setActionBanner(null), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to link duplicate.');
    }
  };

  const handleGenerateInsights = async () => {
    if (reports.length === 0) return;
    setGeneratingInsights(true);
    setActionError(null);
    try {
      const res = await fetch('/api/station-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reports: reports.map((r) => ({
            complaintId: r.complaintId,
            station: r.station,
            line: r.line,
            category: r.category,
            priority: r.priority,
            status: r.status,
            aiSummary: r.aiSummary,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to generate insights.');
      setInsights(data);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to generate insights.');
    } finally {
      setGeneratingInsights(false);
    }
  };

  const handleSeedSamples = async () => {
    setSeedingSamples(true);
    setActionError(null);
    try {
      const count = await seedSampleReportsForDemo();
      setActionBanner(`Added ${count} sample Pune Metro reports to Cloud Firestore.`);
      setTimeout(() => setActionBanner(null), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to seed sample reports.');
    } finally {
      setSeedingSamples(false);
    }
  };

  const navItems: Array<{
    id: OfficerSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'reports', label: 'Reports', icon: FileText },
    { id: 'priority-queue', label: 'Priority Queue', icon: ShieldAlert },
    { id: 'duplicates', label: 'Duplicate Review', icon: CopyCheck },
    { id: 'insights', label: 'Insights', icon: BarChart3 },
  ];

  const sectionLabel = navItems.find((n) => n.id === section)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-[#102B4E] text-white shrink-0 border-r border-slate-800">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-white/10">
          <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shrink-0">
            <TrainFront className="w-4 h-4 text-white" />
          </span>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm tracking-tight truncate">
              MetroSetu Ops
            </p>
            <p className="text-[11px] text-slate-300 truncate">Control Centre</p>
          </div>
        </div>

        <nav aria-label="Officer operations navigation" className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === 'priority-queue' && kpis.highPriority > 0 && (
                  <span className="text-xs font-mono tabular-nums text-amber-300">
                    {kpis.highPriority}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={onSwitchToCitizen}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Smartphone className="w-4 h-4 text-[#14B8A6]" />
            Switch to Passenger App
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#102B4E] text-white flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <span className="font-display font-bold text-sm">MetroSetu Ops</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-2.5 ${
                      section === item.id ? 'bg-[#2563EB] text-white' : 'text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={onSwitchToCitizen}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white/10 text-xs font-medium text-white flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4 text-[#14B8A6]" />
                Passenger App
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open operations menu"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-[#102B4E] truncate">
              Operations <span className="text-slate-400 mx-1">/</span> {sectionLabel}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Global Search */}
            <div className="hidden md:block relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (section === 'overview' && e.target.value.trim()) {
                    setSection('reports');
                  }
                }}
                placeholder="Search ID or station..."
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F3F6FA] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="Toggle priority alerts"
                className="relative min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
              >
                <Bell className="w-4 h-4" />
                {kpis.highPriority > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                    {kpis.highPriority}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-lg p-4 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-[#102B4E]">
                      Priority Escalations ({priorityQueue.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  {priorityQueue.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      No unresolved critical or high priority alerts.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {priorityQueue.slice(0, 5).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            openReportEditor(r);
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-[#F3F6FA] hover:bg-blue-50 transition-colors"
                        >
                          <div className="flex items-center justify-between text-xs font-mono font-semibold text-[#102B4E]">
                            <span>{r.complaintId}</span>
                            <PriorityText priority={r.priority} />
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5 truncate">
                            {r.station} — {r.category}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Officer Profile */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/avatar_officer_profile_1796188151438.jpg"
                  alt="Demonstration Officer Portrait"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#102B4E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  DO
                </div>
              )}
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-[#102B4E] leading-tight">
                  {user ? user.displayName || 'Demo Officer' : 'Demo Officer'}
                </p>
                <p className="text-[11px] text-slate-500 leading-tight">
                  {isOfficerAdmin ? 'Verified Admin' : user ? 'Sandbox View' : 'Sign in needed'}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {/* Status / Error Banners */}
          {actionBanner && (
            <div className="p-3.5 rounded-xl bg-teal-50 border border-[#14B8A6]/40 text-xs sm:text-sm text-[#0F766E] flex items-center justify-between">
              <span>{actionBanner}</span>
              <button type="button" onClick={() => setActionBanner(null)} className="text-xs underline">
                Dismiss
              </button>
            </div>
          )}
          {actionError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 flex items-center justify-between">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError(null)} className="text-xs underline">
                Dismiss
              </button>
            </div>
          )}

          {/* Unauthenticated Gate */}
          {!user ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-xl mx-auto text-center my-8">
              <div className="w-12 h-12 rounded-2xl bg-[#102B4E] text-white flex items-center justify-center mx-auto mb-4">
                <LayoutDashboard className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-[#102B4E] mb-2">
                Sign in to Operations Control
              </h2>
              <p className="text-sm text-slate-600 mb-6">
                Connect your Google account to read Cloud Firestore reports, run Gemini duplicate clustering, and manage station workflows.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 inline-flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                Sign in with Google
              </button>
            </div>
          ) : loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              Loading live Cloud Firestore telemetry...
            </div>
          ) : reports.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-xl mx-auto text-center my-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F3F6FA] text-[#2563EB] flex items-center justify-center mx-auto mb-4">
                <Database className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-[#102B4E] mb-2">
                No Station Reports Stored Yet
              </h2>
              <p className="text-sm text-slate-600 mb-6">
                Submit a report from the Passenger App or seed 4 realistic Pune Metro station incidents (with sample photos) to explore the Operations Dashboard, Priority Queue, and Gemini Insights.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  type="button"
                  disabled={seedingSamples}
                  onClick={() => void handleSeedSamples()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {seedingSamples ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating Sample Reports...
                    </>
                  ) : (
                    <>
                      <Database className="w-4 h-4" />
                      Seed 4 Sample Station Reports
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onSwitchToCitizen}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
                >
                  Open Passenger App
                </button>
              </div>
            </div>
          ) : (
            <>
              {!isOfficerAdmin && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs text-[#102B4E] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Signed in as Passenger ({user.email}). Showing your submitted reports in sandbox preview. Full cross-passenger officer edits require the admin account.
                  </span>
                </div>
              )}

              {/* OVERVIEW */}
              {section === 'overview' && (
                <div className="space-y-5">
                  {/* KPI Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                      <p className="text-xs font-medium text-slate-500">Total Reports</p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#102B4E] mt-1">
                        {kpis.total}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Stored in Firestore</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                      <p className="text-xs font-medium text-slate-500">Pending & Active</p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#2563EB] mt-1">
                        {kpis.pending}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Awaiting resolution</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                      <p className="text-xs font-medium text-slate-500">High & Critical</p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-red-700 mt-1">
                        {kpis.highPriority}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Priority queue open</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
                      <p className="text-xs font-medium text-slate-500">Resolved</p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0F766E] mt-1">
                        {kpis.resolved}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Completed & closed</p>
                    </div>
                  </div>

                  {/* Main Panel: Category Distribution + Line Split */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className="text-base font-bold text-[#102B4E]">
                            Category Distribution
                          </h3>
                          <p className="text-xs text-slate-500">
                            Issue volume by station infrastructure category
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSection('insights')}
                          className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                        >
                          Station Insights →
                        </button>
                      </div>

                      <div className="space-y-3">
                        {categoryBreakdown.map((item) => {
                          const pct = Math.round((item.count / Math.max(1, kpis.total)) * 100);
                          return (
                            <div key={item.name} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-slate-800">{item.name}</span>
                                <span className="font-mono tabular-nums text-slate-600">
                                  {item.count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#F3F6FA] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#2563EB]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
                      <div>
                        <h3 className="text-base font-bold text-[#102B4E] mb-1">
                          Corridor Breakdown
                        </h3>
                        <p className="text-xs text-slate-500 mb-4">
                          Reports segmented by Pune Metro line
                        </p>

                        <div className="space-y-3">
                          {(
                            [
                              ['Purple Line', 'PCMC Bhavan – Swargate', 'bg-[#7E22CE]'],
                              ['Aqua Line', 'Vanaz – Ramwadi', 'bg-[#14B8A6]'],
                              ['Interchange', 'Civil Court Hub', 'bg-[#102B4E]'],
                            ] as const
                          ).map(([lineName, routeDesc, barColor]) => {
                            const count = lineBreakdown[lineName];
                            const pct = Math.round((count / Math.max(1, kpis.total)) * 100);
                            return (
                              <div
                                key={lineName}
                                className="p-3 rounded-xl bg-[#F3F6FA] border border-slate-200"
                              >
                                <div className="flex items-center justify-between text-xs mb-1">
                                  <span className="font-semibold text-[#102B4E]">{lineName}</span>
                                  <span className="font-mono tabular-nums font-semibold text-slate-700">
                                    {count} reports
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 mb-2">{routeDesc}</p>
                                <div className="h-1.5 rounded-full bg-white overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${barColor}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Priority Queue + Recent Activity */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-base font-bold text-[#102B4E]">
                          Priority Queue (Critical & High)
                        </h3>
                        <button
                          type="button"
                          onClick={() => setSection('priority-queue')}
                          className="text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          View All →
                        </button>
                      </div>

                      {priorityQueue.length === 0 ? (
                        <p className="text-sm text-slate-500 py-4">
                          All critical and high-priority issues have been resolved.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {priorityQueue.slice(0, 4).map((r) => (
                            <div
                              key={r.id}
                              className="py-3 flex items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs mb-0.5">
                                  <span className="font-mono font-semibold tabular-nums text-[#102B4E]">
                                    {r.complaintId}
                                  </span>
                                  <span aria-hidden="true" className="text-slate-300">·</span>
                                  <PriorityText priority={r.priority} />
                                </div>
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {r.station} — {r.aiSummary}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => openReportEditor(r)}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F3F6FA] hover:bg-slate-200 text-xs font-semibold text-[#102B4E] whitespace-nowrap shrink-0"
                              >
                                Review
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5">
                      <h3 className="text-base font-bold text-[#102B4E] mb-4">Recent Activity</h3>
                      <div className="divide-y divide-slate-100">
                        {reports.slice(0, 5).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => openReportEditor(r)}
                            className="w-full py-2.5 text-left hover:bg-[#F3F6FA] px-2 -mx-2 rounded-lg transition-colors flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#102B4E] truncate">
                                {r.station} · {r.category}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                                {r.complaintId} · {new Date(r.updatedAt).toLocaleString()}
                              </p>
                            </div>
                            <StatusText status={r.status} />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* REPORTS TABLE */}
              {section === 'reports' && (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-[#102B4E]">
                          All Station Reports ({filteredReports.length})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Filter by station, category, priority, or workflow status
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setStationFilter('All');
                          setCategoryFilter('All');
                          setPriorityFilter('All');
                          setStatusFilter('All');
                          setSearchQuery('');
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        Reset Filters
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <select
                        value={stationFilter}
                        onChange={(e) => setStationFilter(e.target.value)}
                        aria-label="Filter by station"
                        className="h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs text-slate-800"
                      >
                        <option value="All">All Stations</option>
                        {PUNE_METRO_STATIONS.map((s) => (
                          <option key={s.id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        aria-label="Filter by category"
                        className="h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs text-slate-800"
                      >
                        <option value="All">All Categories</option>
                        {ISSUE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>

                      <select
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                        aria-label="Filter by priority"
                        className="h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs text-slate-800"
                      >
                        <option value="All">All Priorities</option>
                        {ISSUE_PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>

                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Filter by status"
                        className="h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs text-slate-800"
                      >
                        <option value="All">All Statuses</option>
                        {ISSUE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {filteredReports.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      <Filter className="w-5 h-5 mx-auto mb-2 text-slate-400" />
                      No reports match your active filters.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-[#F3F6FA] text-[11px] font-semibold text-slate-600">
                            <th className="py-3 px-4">ID</th>
                            <th className="py-3 px-4">Station</th>
                            <th className="py-3 px-4">Category</th>
                            <th className="py-3 px-4">Priority</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Summary</th>
                            <th className="py-3 px-4 text-right">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {filteredReports.map((r) => (
                            <tr
                              key={r.id}
                              onClick={() => openReportEditor(r)}
                              className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                            >
                              <td className="py-3 px-4 font-mono tabular-nums font-semibold text-[#2563EB] whitespace-nowrap">
                                {r.complaintId}
                              </td>
                              <td className="py-3 px-4 font-medium text-[#102B4E] whitespace-nowrap">
                                {r.station}
                              </td>
                              <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                                {r.category}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <PriorityText priority={r.priority} />
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <StatusText status={r.status} />
                              </td>
                              <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                                {r.aiSummary}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                                {new Date(r.createdAt).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* PRIORITY QUEUE */}
              {section === 'priority-queue' && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-[#102B4E]">
                      Critical & High Priority Dispatch Queue ({priorityQueue.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Unresolved issues with passenger safety or accessibility implications
                    </p>
                  </div>

                  {priorityQueue.length === 0 ? (
                    <p className="text-sm text-slate-500 py-6 text-center">
                      No open Critical or High priority reports.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {priorityQueue.map((r) => (
                        <div
                          key={r.id}
                          className="p-4 rounded-xl bg-[#F3F6FA] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-semibold tabular-nums text-[#102B4E]">
                                {r.complaintId}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <PriorityText priority={r.priority} />
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <StatusText status={r.status} />
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="text-slate-600">{r.station}</span>
                            </div>
                            <p className="text-sm font-semibold text-slate-900">{r.aiSummary}</p>
                            <p className="text-xs text-amber-800">
                              Safety implication: {r.aiSafetyImplication}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => openReportEditor(r)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap shrink-0"
                          >
                            Update Status
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* DUPLICATE REVIEW */}
              {section === 'duplicates' && (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-[#102B4E]">
                        Potential Duplicate Report Identification
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Use Gemini semantic clustering to identify multiple passenger reports describing the same station outage or hazard.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={scanningDups || reports.length < 2}
                      onClick={() => void handleRunDuplicateScan()}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs sm:text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      {scanningDups ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Scanning Reports...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          Scan Reports with Gemini
                        </>
                      )}
                    </button>
                  </div>

                  {dupClusters.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
                      Click &ldquo;Scan Reports with Gemini&rdquo; to analyze {reports.length} stored reports for overlapping incidents.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {dupClusters.map((cluster, idx) => (
                        <div
                          key={idx}
                          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs text-slate-500">
                              <span className="font-semibold text-[#102B4E] text-sm mr-2">
                                {cluster.station}
                              </span>
                              Confidence: <strong className="text-[#2563EB]">{cluster.confidenceLabel}</strong>
                            </div>
                            <span className="text-xs font-mono tabular-nums text-[#102B4E]">
                              Primary: {cluster.primaryComplaintId}
                            </span>
                          </div>
                          <p className="text-sm text-slate-700">{cluster.reason}</p>
                          <p className="text-xs text-slate-600">
                            Recommended Action: {cluster.recommendedAction}
                          </p>
                          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                            <span className="text-xs text-slate-500">Related IDs:</span>
                            {cluster.duplicateComplaintIds.map((dupId) => (
                              <button
                                key={dupId}
                                type="button"
                                onClick={() => void handleLinkDuplicate(dupId, cluster.primaryComplaintId)}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F3F6FA] hover:bg-blue-50 border border-slate-200 text-xs font-mono font-semibold text-[#102B4E]"
                              >
                                Link {dupId} → {cluster.primaryComplaintId}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* INSIGHTS */}
              {section === 'insights' && (
                <div className="space-y-5">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-[#102B4E]">
                        Station & Operations Analytics
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Station hotspot counts derived from Cloud Firestore plus Gemini operational synthesis.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={generatingInsights}
                      onClick={() => void handleGenerateInsights()}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#102B4E] text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      {generatingInsights ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Synthesizing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-[#14B8A6]" />
                          Generate Gemini Insights
                        </>
                      )}
                    </button>
                  </div>

                  {/* Station Volume Breakdown */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5">
                    <h4 className="text-sm font-bold text-[#102B4E] mb-3">
                      Reports by Station
                    </h4>
                    <div className="space-y-2.5">
                      {stationBreakdown.map((item) => {
                        const pct = Math.round((item.count / Math.max(1, reports.length)) * 100);
                        return (
                          <div key={item.station} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800">{item.station}</span>
                              <span className="font-mono tabular-nums text-slate-600">
                                {item.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#F3F6FA] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#14B8A6]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {insights && (
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                      <div>
                        <h4 className="text-sm font-bold text-[#102B4E] mb-1">
                          Gemini Executive Summary
                        </h4>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {insights.executiveSummary}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-900">
                        <strong>Accessibility Alert:</strong> {insights.accessibilityAlert}
                      </div>

                      <div>
                        <h4 className="text-sm font-bold text-[#102B4E] mb-2">
                          Recommended Maintenance Actions
                        </h4>
                        <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                          {insights.recommendedActions.map((act, i) => (
                            <li key={i}>{act}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Report Triage & Update Modal Drawer */}
      {activeReport && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setActiveReport(null)}
          />
          <div className="relative w-full max-w-lg bg-white h-full overflow-y-auto shadow-xl z-10 p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono font-semibold tabular-nums text-[#2563EB]">
                  {activeReport.complaintId} · {activeReport.line}
                </p>
                <h3 className="text-lg font-bold text-[#102B4E] mt-0.5">
                  {activeReport.station}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveReport(null)}
                aria-label="Close report drawer"
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeReport.imageThumbnail && (
              <img
                src={activeReport.imageThumbnail}
                alt={`Evidence at ${activeReport.station}`}
                referrerPolicy="no-referrer"
                className="w-full h-48 object-cover rounded-xl border border-slate-200"
              />
            )}

            <div className="p-4 rounded-xl bg-[#F3F6FA] border border-slate-200 space-y-2">
              <p className="text-xs font-semibold text-[#102B4E]">Gemini Summary</p>
              <p className="text-sm text-slate-800">{activeReport.aiSummary}</p>
              <p className="text-xs text-amber-800 pt-1">
                Safety Impact: {activeReport.aiSafetyImplication}
              </p>
              <p className="text-xs text-slate-500 pt-1">
                Passenger Original: &ldquo;{activeReport.description}&rdquo;
              </p>
            </div>

            <form onSubmit={handleSaveOfficerUpdate} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as IssueStatus)}
                    className="w-full h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs sm:text-sm text-slate-900"
                  >
                    {ISSUE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as IssuePriority)}
                    className="w-full h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs sm:text-sm text-slate-900"
                  >
                    {ISSUE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as IssueCategory)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs sm:text-sm text-slate-900"
                >
                  {ISSUE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Officer Notes (Visible to Passenger)
                </label>
                <textarea
                  rows={3}
                  value={editOfficerNotes}
                  onChange={(e) => setEditOfficerNotes(e.target.value)}
                  placeholder="e.g., Maintenance team dispatched to inspect ES-2A drive belt..."
                  maxLength={1500}
                  className="w-full p-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs sm:text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Timeline Update Note (Optional)
                </label>
                <input
                  type="text"
                  value={timelineNote}
                  onChange={(e) => setTimelineNote(e.target.value)}
                  placeholder="Logged action for passenger tracking timeline..."
                  maxLength={600}
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs sm:text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Linked Duplicate Complaint ID (Optional)
                </label>
                <input
                  type="text"
                  value={editDuplicateOf}
                  onChange={(e) => setEditDuplicateOf(e.target.value)}
                  placeholder="e.g., MS-2026-1001"
                  maxLength={64}
                  className="w-full h-10 px-3 rounded-xl bg-[#F3F6FA] border border-slate-200 text-xs font-mono text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={savingUpdate}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {savingUpdate ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving to Firestore...
                  </>
                ) : (
                  'Save Officer Update'
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
