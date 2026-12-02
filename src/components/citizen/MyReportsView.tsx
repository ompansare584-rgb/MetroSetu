import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  FileSearch,
  MapPin,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { subscribeReportTimeline } from '../../services/reportService';
import { IssueStatus, MetroReport, ReportTimelineEvent } from '../../types/metro';

interface MyReportsViewProps {
  user: User | null;
  reports: MetroReport[];
  loading: boolean;
  initialSelectedComplaintId?: string | null;
  onSignIn: () => Promise<void>;
  onGoToReport: () => void;
}

function StatusIcon({ status }: { status: IssueStatus }) {
  if (status === 'Resolved' || status === 'Closed') {
    return <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />;
  }
  if (status === 'In Progress') {
    return <Wrench className="w-4 h-4 text-[#2563EB] shrink-0" />;
  }
  if (status === 'Under Review') {
    return <FileSearch className="w-4 h-4 text-amber-600 shrink-0" />;
  }
  return <Clock className="w-4 h-4 text-slate-500 shrink-0" />;
}

export const MyReportsView: React.FC<MyReportsViewProps> = ({
  user,
  reports,
  loading,
  initialSelectedComplaintId,
  onSignIn,
  onGoToReport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<ReportTimelineEvent[]>([]);

  useEffect(() => {
    if (initialSelectedComplaintId && reports.length > 0) {
      const match = reports.find((r) => r.complaintId === initialSelectedComplaintId);
      if (match) setSelectedReportId(match.id);
    } else if (!selectedReportId && reports.length > 0) {
      setSelectedReportId(reports[0].id);
    }
  }, [initialSelectedComplaintId, reports, selectedReportId]);

  useEffect(() => {
    if (!selectedReportId || !user) {
      setTimeline([]);
      return;
    }
    const unsub = subscribeReportTimeline(
      selectedReportId,
      (events) => setTimeline(events),
      (err) => console.error('Timeline listener:', err.message)
    );
    return () => unsub();
  }, [selectedReportId, user]);

  const filteredReports = reports.filter((r) => {
    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.complaintId.toLowerCase().includes(q) ||
      r.station.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const selectedReport = reports.find((r) => r.id === selectedReportId) || null;

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 pb-28">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#102B4E]/10 text-[#102B4E] flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#102B4E] mb-2">Track Your Station Reports</h2>
          <p className="text-sm text-slate-600 mb-6">
            Sign in with Google to view your submitted Complaint IDs, officer progress notes, and live status timelines.
          </p>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-28 sm:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-bold text-[#102B4E]">My Reports</h2>
          <p className="text-sm text-slate-600">
            Track submitted complaint IDs and station action updates.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ID (MS-2026-...) or station"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4">
        {['All', 'Submitted', 'Under Review', 'In Progress', 'Resolved'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === st
                ? 'bg-[#102B4E] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          Loading your reports from Cloud Firestore...
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <p className="text-base font-semibold text-[#102B4E] mb-1">No reports found</p>
          <p className="text-sm text-slate-500 mb-5">
            {reports.length === 0
              ? 'You have not submitted any Pune Metro station reports yet.'
              : 'No reports match your current search or filter.'}
          </p>
          <button
            type="button"
            onClick={onGoToReport}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Report an Issue
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Reports List */}
          <div className="lg:col-span-5 space-y-3">
            {filteredReports.map((report) => {
              const isSelected = report.id === selectedReportId;
              return (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => setSelectedReportId(report.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                    isSelected
                      ? 'bg-white border-[#2563EB] ring-1 ring-[#2563EB]'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-mono font-semibold tabular-nums text-[#102B4E]">
                      {report.complaintId}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <StatusIcon status={report.status} />
                      {report.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 line-clamp-1 mb-1">
                    {report.station} — {report.category}
                  </p>
                  <p className="text-xs text-slate-500 line-clamp-2 mb-2">{report.aiSummary}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span>{report.priority} priority</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(report.createdAt).toLocaleDateString()}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail & Tracking Timeline */}
          {selectedReport && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-mono font-semibold tabular-nums text-[#2563EB]">
                      {selectedReport.complaintId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedReport.line}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(selectedReport.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-[#102B4E] flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#2563EB] shrink-0" />
                    {selectedReport.station}
                  </h3>
                </div>

                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102B4E]">
                  <StatusIcon status={selectedReport.status} />
                  <span>{selectedReport.status}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1">Passenger Description</p>
                  <p className="text-sm text-slate-800 leading-relaxed">{selectedReport.description}</p>
                </div>

                <div className="p-4 rounded-xl bg-[#F3F6FA] border border-slate-200 space-y-1.5">
                  <p className="text-xs font-semibold text-[#102B4E]">Gemini Structured Summary</p>
                  <p className="text-sm text-slate-700">{selectedReport.aiSummary}</p>
                  <p className="text-xs text-slate-600 pt-1">
                    Impact: {selectedReport.aiSafetyImplication}
                  </p>
                </div>

                {selectedReport.imageThumbnail && (
                  <div>
                    <p className="text-xs font-semibold text-slate-500 mb-1.5">Submitted Photo</p>
                    <img
                      src={selectedReport.imageThumbnail}
                      alt={`Station issue at ${selectedReport.station}`}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-56 object-cover rounded-xl border border-slate-200"
                    />
                  </div>
                )}

                {selectedReport.officerNotes && (
                  <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200">
                    <p className="text-xs font-semibold text-[#102B4E] mb-1">Operations Officer Note</p>
                    <p className="text-sm text-slate-800">{selectedReport.officerNotes}</p>
                  </div>
                )}
              </div>

              {/* Chronological Timeline */}
              <div className="pt-3 border-t border-slate-100">
                <h4 className="text-sm font-bold text-[#102B4E] mb-3">Tracking Timeline</h4>
                <div className="space-y-3">
                  {timeline.length === 0 ? (
                    <div className="flex items-start gap-3">
                      <StatusIcon status={selectedReport.status} />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{selectedReport.status}</p>
                        <p className="text-xs text-slate-500">
                          Registered on {new Date(selectedReport.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ) : (
                    timeline.map((evt) => (
                      <div key={evt.id} className="flex items-start gap-3 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                        <div className="mt-0.5">
                          <StatusIcon status={evt.status} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#102B4E]">{evt.status}</span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {new Date(evt.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 mt-0.5">{evt.note}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {evt.actorRole === 'officer' ? 'Operations' : 'Passenger'} · {evt.actorName}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
