export type LanguageCode = 'en' | 'hi' | 'mr';

export type MetroLine = 'Purple Line' | 'Aqua Line' | 'Interchange';

export const ISSUE_CATEGORIES = [
  'Accessibility & Lifts',
  'Escalator & Stairs',
  'Ticketing & AFC Gates',
  'Cleanliness & Washrooms',
  'Signage & Announcements',
  'Safety & Lighting',
  'Station Facilities',
  'Other',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const ISSUE_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export const ISSUE_STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Closed',
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export interface MetroReport {
  id: string;
  complaintId: string;
  reporterUid: string;
  reporterName: string;
  station: string;
  line: MetroLine;
  category: IssueCategory;
  priority: IssuePriority;
  status: IssueStatus;
  language: LanguageCode;
  description: string;
  aiSummary: string;
  aiSafetyImplication: string;
  aiSuggestedCategory: string;
  aiSuggestedPriority: IssuePriority;
  keywords: string[];
  hasImage: boolean;
  imageThumbnail: string;
  duplicateOfId: string;
  officerNotes: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReportTimelineEvent {
  id: string;
  reportId: string;
  reporterUid: string;
  status: IssueStatus;
  note: string;
  actorRole: 'passenger' | 'officer';
  actorName: string;
  createdAt: number;
}

export interface GeminiAnalysisResult {
  summary: string;
  suggestedCategory: IssueCategory;
  suggestedPriority: IssuePriority;
  safetyImplication: string;
  keywords: string[];
  localizedNote: string;
}

export interface DuplicateCluster {
  primaryComplaintId: string;
  duplicateComplaintIds: string[];
  station: string;
  reason: string;
  confidenceLabel: 'High' | 'Medium' | 'Low';
  recommendedAction: string;
}

export interface StationInsightResult {
  executiveSummary: string;
  topHotspots: Array<{
    station: string;
    issueCount: number;
    focusArea: string;
  }>;
  accessibilityAlert: string;
  recommendedActions: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  language: LanguageCode;
  timestamp: number;
}
