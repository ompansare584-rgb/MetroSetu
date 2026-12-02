import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { PUNE_METRO_STATIONS } from '../data/puneMetroData';
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  LanguageCode,
  MetroLine,
  MetroReport,
  ReportTimelineEvent,
} from '../types/metro';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ompansare584@gmail.com';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function sanitizeComplaintId(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
  return cleaned.length >= 4 ? cleaned : `MS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
}

function getStationLine(stationName: string): MetroLine {
  const found = PUNE_METRO_STATIONS.find((s) => s.name === stationName);
  return found ? found.line : 'Purple Line';
}

export async function checkIsOfficerAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified || !db) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    console.warn('Admin check completed:', adminPath, error instanceof Error ? error.message : '');
    return false;
  }
}

export async function upsertUserProfile(
  user: User,
  preferredLanguage: LanguageCode,
  homeStation?: string
): Promise<void> {
  if (!db) {
    throw new Error('Firebase is not configured. Set VITE_FIREBASE_API_KEY in environment variables.');
  }
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const safeName = (user.displayName || 'Pune Metro Passenger').trim().slice(0, 120) || 'Passenger';
    const safeHome = (homeStation || '').trim().slice(0, 100);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: sanitizeId(user.uid),
        displayName: safeName,
        preferredLanguage,
        ...(safeHome ? { homeStation: safeHome } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: safeName,
        preferredLanguage,
        ...(safeHome ? { homeStation: safeHome } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreateReportInput {
  station: string;
  category: IssueCategory;
  priority: IssuePriority;
  language: LanguageCode;
  description: string;
  aiSummary: string;
  aiSafetyImplication: string;
  aiSuggestedCategory: string;
  aiSuggestedPriority: IssuePriority;
  keywords: string[];
  hasImage: boolean;
  imageThumbnail: string;
}

export async function createMetroReport(input: CreateReportInput): Promise<{ id: string; complaintId: string }> {
  if (!auth || !db) {
    throw new Error('Firebase is not configured. Set VITE_FIREBASE_API_KEY in environment variables.');
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to submit and track your report.');
  }

  const reportId = sanitizeId(`rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const eventId = sanitizeId(`evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const complaintId = sanitizeComplaintId(
    `MS-2026-${String(Math.floor(1000 + Math.random() * 8999))}`
  );
  const path = `reports/${reportId}`;

  const safeKeywords = (input.keywords || [])
    .slice(0, 8)
    .map((k) => String(k).trim().slice(0, 40))
    .filter(Boolean);

  const safeThumbnail = (input.imageThumbnail || '').slice(0, 175000);
  const safeStation = input.station.trim().slice(0, 100);
  const safeDesc = input.description.trim().slice(0, 2000);
  const safeReporterName = (user.displayName || 'Pune Metro Passenger').trim().slice(0, 120) || 'Passenger';

  const reportPayload = {
    complaintId,
    reporterUid: sanitizeId(user.uid),
    reporterName: safeReporterName,
    station: safeStation,
    line: getStationLine(safeStation),
    category: ISSUE_CATEGORIES.includes(input.category) ? input.category : 'Other',
    priority: ISSUE_PRIORITIES.includes(input.priority) ? input.priority : 'Medium',
    status: 'Submitted' as IssueStatus,
    language: input.language,
    description: safeDesc.length >= 5 ? safeDesc : `${safeDesc} (issue)`,
    aiSummary: (input.aiSummary || safeDesc).trim().slice(0, 600),
    aiSafetyImplication: (input.aiSafetyImplication || 'Pending engineering review.').trim().slice(0, 400),
    aiSuggestedCategory: (input.aiSuggestedCategory || input.category).trim().slice(0, 80),
    aiSuggestedPriority: ISSUE_PRIORITIES.includes(input.aiSuggestedPriority)
      ? input.aiSuggestedPriority
      : 'Medium',
    keywords: safeKeywords,
    hasImage: Boolean(input.hasImage),
    imageThumbnail: safeThumbnail,
    duplicateOfId: '',
    officerNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const timelinePayload = {
    reportId,
    reporterUid: sanitizeId(user.uid),
    status: 'Submitted' as IssueStatus,
    note: `Report registered at ${safeStation} via MetroSetu.`,
    actorRole: 'passenger' as const,
    actorName: safeReporterName,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reports', reportId), reportPayload);
    batch.set(doc(db, 'reports', reportId, 'timeline', eventId), timelinePayload);
    await batch.commit();
    return { id: reportId, complaintId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeReports(
  userId: string,
  isAdmin: boolean,
  onData: (reports: MetroReport[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  const path = 'reports';
  const q = isAdmin
    ? query(collection(db, 'reports'), orderBy('createdAt', 'desc'))
    : query(collection(db, 'reports'), where('reporterUid', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: MetroReport[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          complaintId: String(data.complaintId || ''),
          reporterUid: String(data.reporterUid || ''),
          reporterName: String(data.reporterName || 'Passenger'),
          station: String(data.station || ''),
          line: (data.line as MetroLine) || 'Purple Line',
          category: (data.category as IssueCategory) || 'Other',
          priority: (data.priority as IssuePriority) || 'Medium',
          status: (data.status as IssueStatus) || 'Submitted',
          language: (data.language as LanguageCode) || 'en',
          description: String(data.description || ''),
          aiSummary: String(data.aiSummary || ''),
          aiSafetyImplication: String(data.aiSafetyImplication || ''),
          aiSuggestedCategory: String(data.aiSuggestedCategory || ''),
          aiSuggestedPriority: (data.aiSuggestedPriority as IssuePriority) || 'Medium',
          keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
          hasImage: Boolean(data.hasImage),
          imageThumbnail: String(data.imageThumbnail || ''),
          duplicateOfId: String(data.duplicateOfId || ''),
          officerNotes: String(data.officerNotes || ''),
          createdAt: toMillis(data.createdAt),
          updatedAt: toMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
      }
    }
  );
}

export function subscribeReportTimeline(
  reportId: string,
  onData: (events: ReportTimelineEvent[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  const path = `reports/${reportId}/timeline`;
  const q = query(collection(db, 'reports', reportId, 'timeline'), orderBy('createdAt', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReportTimelineEvent[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          reportId: String(data.reportId || reportId),
          reporterUid: String(data.reporterUid || ''),
          status: (data.status as IssueStatus) || 'Submitted',
          note: String(data.note || ''),
          actorRole: data.actorRole === 'officer' ? 'officer' : 'passenger',
          actorName: String(data.actorName || 'Station Officer'),
          createdAt: toMillis(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
      }
    }
  );
}

export interface OfficerUpdatePayload {
  report: MetroReport;
  status: IssueStatus;
  priority: IssuePriority;
  category: IssueCategory;
  officerNotes: string;
  duplicateOfId: string;
  timelineNote?: string;
}

export async function updateReportByOfficer(payload: OfficerUpdatePayload): Promise<void> {
  if (!auth || !db) {
    throw new Error('Firebase is not configured. Set VITE_FIREBASE_API_KEY in environment variables.');
  }
  const user = auth.currentUser;
  if (!user) throw new Error('Officer sign-in required.');

  const { report, status, priority, category, officerNotes, duplicateOfId, timelineNote } = payload;
  const path = `reports/${report.id}`;

  const safeStatus = ISSUE_STATUSES.includes(status) ? status : report.status;
  const safePriority = ISSUE_PRIORITIES.includes(priority) ? priority : report.priority;
  const safeCategory = ISSUE_CATEGORIES.includes(category) ? category : report.category;
  const safeNotes = officerNotes.trim().slice(0, 1500);
  const safeDup = duplicateOfId.trim().slice(0, 64);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'reports', report.id), {
      status: safeStatus,
      priority: safePriority,
      category: safeCategory,
      officerNotes: safeNotes,
      duplicateOfId: safeDup,
      updatedAt: serverTimestamp(),
    });

    const noteText =
      (timelineNote || '').trim().slice(0, 600) ||
      `Status updated to ${safeStatus} (${safePriority} priority).`;

    const eventId = sanitizeId(`evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    batch.set(doc(db, 'reports', report.id, 'timeline', eventId), {
      reportId: report.id,
      reporterUid: report.reporterUid,
      status: safeStatus,
      note: noteText,
      actorRole: 'officer',
      actorName: (user.displayName || 'Operations Officer').trim().slice(0, 120),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedSampleReportsForDemo(): Promise<number> {
  if (!auth || !db) {
    throw new Error('Firebase is not configured. Set VITE_FIREBASE_API_KEY in environment variables.');
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google first to store sample reports in Firestore.');
  }

  const samples: Array<Omit<CreateReportInput, 'language'> & { language: LanguageCode }> = [
    {
      station: 'Civil Court (Interchange)',
      category: 'Escalator & Stairs',
      priority: 'High',
      language: 'en',
      description: 'Downward escalator ES-2A connecting concourse to Purple Line underground platform is cordoned off and not moving during morning rush.',
      aiSummary: 'Concourse-to-Purple-Line escalator ES-2A out of service at Civil Court Interchange during peak commute.',
      aiSafetyImplication: 'Increased stair crowding and difficulty for elderly passengers transferring lines.',
      aiSuggestedCategory: 'Escalator & Stairs',
      aiSuggestedPriority: 'High',
      keywords: ['escalator', 'civil court', 'interchange', 'concourse'],
      hasImage: true,
      imageThumbnail: '/src/assets/images/sample_escalator_issue_1796188152071.jpg',
    },
    {
      station: 'Shivajinagar',
      category: 'Signage & Announcements',
      priority: 'Medium',
      language: 'mr',
      description: 'प्लॅटफॉर्म २ वरील डिजिटल आगमन फलक (LED display) अस्पष्ट दिसत आहे आणि पुढच्या ट्रेनची वेळ नीट वाचता येत नाही.',
      aiSummary: 'Platform 2 digital arrival LED board is partially dimmed, making train countdown times difficult to read.',
      aiSafetyImplication: 'Passenger confusion and platform crowding near display boards.',
      aiSuggestedCategory: 'Signage & Announcements',
      aiSuggestedPriority: 'Medium',
      keywords: ['led display', 'signage', 'shivajinagar', 'platform 2'],
      hasImage: true,
      imageThumbnail: '/src/assets/images/sample_signage_issue_1796188153101.jpg',
    },
    {
      station: 'Ruby Hall Clinic',
      category: 'Accessibility & Lifts',
      priority: 'Critical',
      language: 'hi',
      description: 'अस्पताल प्रवेश द्वार के पास वाली मुख्य लिफ्ट अचानक रुक गई है और अंदर अलार्म बज रहा है, व्हीलचेयर यात्रियों को परेशानी हो रही है।',
      aiSummary: 'Primary hospital-side elevator at Ruby Hall Clinic stalled with active alarm, impacting wheelchair and patient access.',
      aiSafetyImplication: 'Critical accessibility barrier for hospital patients and wheelchair users.',
      aiSuggestedCategory: 'Accessibility & Lifts',
      aiSuggestedPriority: 'Critical',
      keywords: ['lift', 'wheelchair', 'ruby hall', 'accessibility'],
      hasImage: false,
      imageThumbnail: '',
    },
    {
      station: 'Civil Court (Interchange)',
      category: 'Escalator & Stairs',
      priority: 'High',
      language: 'en',
      description: 'Escalator going down to Purple Line platform at Civil Court has yellow cones blocking entry since 9 AM.',
      aiSummary: 'Duplicate passenger report confirming Civil Court Purple Line downward escalator remains blocked.',
      aiSafetyImplication: 'Foot-traffic bottleneck at central interchange stairs.',
      aiSuggestedCategory: 'Escalator & Stairs',
      aiSuggestedPriority: 'High',
      keywords: ['escalator', 'purple line', 'civil court', 'blocked'],
      hasImage: false,
      imageThumbnail: '',
    },
  ];

  let created = 0;
  for (const s of samples) {
    await createMetroReport(s);
    created += 1;
  }
  return created;
}
