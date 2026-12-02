import React, { useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PUNE_METRO_STATIONS, UI_COPY } from '../../data/puneMetroData';
import { createMetroReport } from '../../services/reportService';
import {
  GeminiAnalysisResult,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  IssueCategory,
  IssuePriority,
  LanguageCode,
} from '../../types/metro';

interface ReportIssueViewProps {
  language: LanguageCode;
  user: User | null;
  onSignIn: () => Promise<void>;
  onReportSubmitted: (complaintId: string) => void;
}

async function compressImageFile(file: File): Promise<{ base64: string; mimeType: string; preview: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 760;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        resolve({
          base64: dataUrl.split(',')[1] || '',
          mimeType: 'image/jpeg',
          preview: dataUrl,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function loadLocalAssetAsBase64(assetUrl: string): Promise<{ base64: string; mimeType: string; preview: string }> {
  const response = await fetch(assetUrl);
  const blob = await response.blob();
  const file = new File([blob], 'sample.jpg', { type: blob.type || 'image/jpeg' });
  return compressImageFile(file);
}

export const ReportIssueView: React.FC<ReportIssueViewProps> = ({
  language,
  user,
  onSignIn,
  onReportSubmitted,
}) => {
  const copy = UI_COPY[language];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [station, setStation] = useState(PUNE_METRO_STATIONS[5].name); // Civil Court default
  const [category, setCategory] = useState<IssueCategory>('Escalator & Stairs');
  const [priority, setPriority] = useState<IssuePriority>('Medium');
  const [description, setDescription] = useState('');

  const [imageBase64, setImageBase64] = useState('');
  const [imageMimeType, setImageMimeType] = useState('image/jpeg');
  const [imagePreview, setImagePreview] = useState('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysis, setAnalysis] = useState<GeminiAnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedComplaintId, setSubmittedComplaintId] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageFile(file);
      setImageBase64(compressed.base64);
      setImageMimeType(compressed.mimeType);
      setImagePreview(compressed.preview);
      setAnalysis(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process photo.');
    }
  };

  const handleUseSamplePhoto = async (
    assetPath: string,
    sampleStation: string,
    sampleDescription: string
  ) => {
    setErrorMsg(null);
    try {
      const compressed = await loadLocalAssetAsBase64(assetPath);
      setStation(sampleStation);
      setDescription(sampleDescription);
      setImageBase64(compressed.base64);
      setImageMimeType(compressed.mimeType);
      setImagePreview(compressed.preview);
      setAnalysis(null);
    } catch {
      setErrorMsg('Could not load sample station image.');
    }
  };

  const handleAnalyzeWithGemini = async () => {
    if (description.trim().length < 5) {
      setErrorMsg('Please describe the station issue in at least 5 characters before analyzing.');
      return;
    }
    setErrorMsg(null);
    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/analyze-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: description.trim(),
          station,
          language,
          imageBase64: imageBase64 || undefined,
          imageMimeType: imageBase64 ? imageMimeType : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gemini analysis failed.');
      }
      setAnalysis(data);
      setCategory(data.suggestedCategory);
      setPriority(data.suggestedPriority);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not analyze issue.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMsg('Please sign in with Google below so your complaint ID is linked to your account.');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMsg('Please enter an issue description (minimum 5 characters).');
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const result = await createMetroReport({
        station,
        category,
        priority,
        language,
        description: description.trim(),
        aiSummary: analysis?.summary || description.trim(),
        aiSafetyImplication: analysis?.safetyImplication || 'Pending officer review.',
        aiSuggestedCategory: analysis?.suggestedCategory || category,
        aiSuggestedPriority: analysis?.suggestedPriority || priority,
        keywords: analysis?.keywords || [],
        hasImage: Boolean(imagePreview),
        imageThumbnail: imagePreview,
      });

      setSubmittedComplaintId(result.complaintId);
      setDescription('');
      setImageBase64('');
      setImagePreview('');
      setAnalysis(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedComplaintId) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 pb-28 sm:pb-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#14B8A6]/15 text-[#0F766E] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[#102B4E] mb-2">Report Registered</h2>
          <p className="text-sm text-slate-600 mb-5">
            Your station feedback has been saved to Cloud Firestore and queued for operations review.
          </p>
          <div className="bg-[#F3F6FA] border border-slate-200 rounded-xl p-4 mb-6">
            <p className="text-xs text-slate-500 mb-1">Unique Complaint ID</p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#102B4E]">
              {submittedComplaintId}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => onReportSubmitted(submittedComplaintId)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Track Report Status
            </button>
            <button
              type="button"
              onClick={() => setSubmittedComplaintId(null)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Submit Another Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 pb-28 sm:pb-12">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-[#102B4E]">{copy.reportTitle}</h2>
        <p className="text-sm text-slate-600 mt-1">
          Describe an infrastructure, cleanliness, ticketing, or accessibility issue in English, Hindi, or Marathi. Attach a photo for multimodal Gemini triage before submitting.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Station, Description, Photo */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div>
            <label htmlFor="report-station" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pune Metro Station
            </label>
            <select
              id="report-station"
              value={station}
              onChange={(e) => setStation(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {PUNE_METRO_STATIONS.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name} ({s.line})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-description" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Issue Description (English / हिन्दी / मराठी)
            </label>
            <textarea
              id="report-description"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (analysis) setAnalysis(null);
              }}
              placeholder="e.g., Concourse lift near Gate 2 is out of service, making platform access difficult for wheelchair passengers..."
              maxLength={2000}
              className="w-full p-3.5 rounded-xl bg-[#F3F6FA] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <div className="flex justify-between items-center mt-1.5 text-xs text-slate-500">
              <span>Minimum 5 characters</span>
              <span className="tabular-nums">{description.length} / 2000</span>
            </div>
          </div>

          {/* Photo Upload */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-700">Station Photo (Optional)</span>
              {!imagePreview && (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      void handleUseSamplePhoto(
                        '/src/assets/images/sample_escalator_issue_1796188152071.jpg',
                        'Civil Court (Interchange)',
                        'Downward escalator ES-2A at Civil Court concourse is cordoned off and stalled during rush hour.'
                      )
                    }
                    className="text-[#2563EB] hover:underline font-medium"
                  >
                    Use sample escalator photo
                  </button>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleUseSamplePhoto(
                        '/src/assets/images/sample_signage_issue_1796188153101.jpg',
                        'Shivajinagar',
                        'Platform arrival LED board shows dim glare and partial text visibility.'
                      )
                    }
                    className="text-[#2563EB] hover:underline font-medium"
                  >
                    Use sample signage photo
                  </button>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            {imagePreview ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={imagePreview}
                  alt="Selected station issue preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageBase64('');
                    setImagePreview('');
                    setAnalysis(null);
                  }}
                  aria-label="Remove attached photo"
                  className="absolute top-2.5 right-2.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900/80 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-900"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-6 px-4 rounded-xl border border-dashed border-slate-300 bg-[#F3F6FA] hover:border-[#2563EB] hover:bg-blue-50/40 transition-colors flex flex-col items-center justify-center gap-1.5 text-center"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-[#2563EB] flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-[#102B4E]">Tap to upload station photo</span>
                <span className="text-xs text-slate-500">JPEG, PNG or WebP — auto-compressed for fast upload</span>
              </button>
            )}
          </div>

          {/* Step 1 Action: Analyze with Gemini */}
          <button
            type="button"
            onClick={() => void handleAnalyzeWithGemini()}
            disabled={isAnalyzing || description.trim().length < 5}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#102B4E] text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing text & image with Gemini...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#14B8A6]" />
                Analyze with Gemini AI
              </>
            )}
          </button>
        </div>

        {/* Right Column: AI Review & Confirm Submission */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#102B4E]">Review & Confirm Details</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              You remain in control — review or adjust AI suggestions before submitting.
            </p>
          </div>

          {analysis && (
            <div className="p-4 rounded-xl bg-[#F3F6FA] border border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-[#102B4E]">
                <span>Gemini Issue Assessment</span>
                <span className="text-[#0F766E]">Ready for Review</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{analysis.summary}</p>
              {analysis.localizedNote && language !== 'en' && (
                <p className="text-xs text-[#102B4E] font-medium pt-1 border-t border-slate-200">
                  {analysis.localizedNote}
                </p>
              )}
              <div className="pt-2 border-t border-slate-200 flex items-start gap-2 text-xs text-amber-800">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                <span>{analysis.safetyImplication}</span>
              </div>
              {analysis.keywords.length > 0 && (
                <p className="text-xs text-slate-500 pt-1">
                  Keywords: {analysis.keywords.join(' · ')}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div>
              <label htmlFor="report-category" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Issue Category {analysis ? `(AI suggested: ${analysis.suggestedCategory})` : ''}
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-priority" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Priority Level {analysis ? `(AI suggested: ${analysis.suggestedPriority})` : ''}
              </label>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#F3F6FA] border border-slate-200 rounded-xl">
                {ISSUE_PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      priority === p
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!user ? (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-3">
              <p className="text-xs text-[#102B4E] leading-relaxed">
                Sign in with your Google account to save this report to Cloud Firestore and receive your trackable Complaint ID.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
              >
                Sign in with Google to Submit
              </button>
            </div>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting || description.trim().length < 5}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting Report...
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  Submit Report & Generate ID
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
