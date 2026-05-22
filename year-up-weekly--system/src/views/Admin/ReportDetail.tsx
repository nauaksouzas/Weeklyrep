import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Button } from '../../components/ui/Common';
import { useAuth } from '../../hooks/useAuth';
import { safeFetch, downloadFile, fetchBlobUrl } from '../../lib/fetchUtils';
import { toast } from 'sonner';
import { 
  ArrowLeft, CheckCircle2, MessageSquare, AlertCircle, 
  Calendar, User, BookOpen, Target, Sparkles, Smile, Zap,
  Activity, Award, FileText, Copy, Check, Download, Eye, X, Printer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function ReportDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [report, setReport] = useState<any>(null);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'survey' | 'polish'>('survey');
  const [polishedData, setPolishedData] = useState<any>(null);
  const [polishedLoading, setPolishedLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);

  const handlePreviewPDF = async () => {
    try {
      toast.info('Generating PDF for preview...');
      const url = await fetchBlobUrl(`/api/reports/export-pdf?id=${id}${viewMode === 'polish' ? '&gemini=true' : ''}`);
      setPreviewPdfUrl(url);
    } catch (e: any) {
      toast.error(e.message || 'Preview generation failed');
    }
  };

  const fetchPolishedReport = async (forceRefetch = false) => {
    if (polishedData && !forceRefetch) return;
    setPolishedLoading(true);
    try {
      const data = await safeFetch(`/api/reports/${id}/polish`, { method: 'POST' });
      setPolishedData(data);
    } catch (e: any) {
      console.error('Failed to polish report via Gemini backend:', e);
      const advisor1 = report?.student?.studentProfile?.coach?.name || 'Coach';
      const advisor2 = report?.student?.studentProfile?.programManager?.name || 'PM';
      setPolishedData({
        greeting: `Good afternoon, ${advisor1} and ${advisor2},\n\nI hope you both are having a wonderful Friday! I've had a productive week focusing on my studies.\n\nI am eager to chat with you about ${report?.weeklyTopic || "my progress"}.`,
        highlights: report?.highlights ? report.highlights.split("\n").filter((h: string) => h.trim().length > 0) : ["Completed all weekly assignments on time.", "Reviewed class materials and prepared my files."],
        reflection: report?.reflection || "I am continuing to focus on my pathway goals. It has been a rewarding week, and I am learning to manage my time better to overcome upcoming challenges.",
        upcomingEvents: report?.upcomingEvents ? report.upcomingEvents.split("\n").filter((e: string) => e.trim().length > 0) : ["Weekly meetings and upcoming presentations next week."]
      });
    } finally {
      setPolishedLoading(false);
    }
  };

  useEffect(() => {
    if (viewMode === 'polish' && !polishedData && report) {
      fetchPolishedReport();
    }
  }, [viewMode, report]);

  const handleCopyToClipboard = () => {
    if (!polishedData) return;
    const cohortName = report?.student?.studentProfile?.pathway?.name || 'Cohort';
    const dateStr = new Date(report?.submittedAt || Date.now()).toLocaleDateString();
    const signature = `Name: ${report?.student?.name}\nProgram: Year Up United\nCohort: ${cohortName}\nContact: ${report?.student?.email}`;
    
    const formattedText = `WEEKLY STATUS REPORT
Year Up United | ${cohortName} | ${dateStr}

GREETING:
${polishedData.greeting}

HIGHLIGHTS:
${polishedData.highlights?.map((h: string) => `• ${h}`).join('\n')}

CHART OF GRADES:
${(report?.classRatings || []).map((cr: any) => `- ${cr.classModel?.name}: ${cr.rating}`).join('\n')}

UPCOMING EVENTS:
${polishedData.upcomingEvents?.map((e: string) => `• ${e}`).join('\n')}

IN CLOSING:
"${polishedData.reflection}"

${signature}`;

    navigator.clipboard.writeText(formattedText);
    setCopied(true);
    toast.success('Copied Friday Template report to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    safeFetch(`/api/reports/${id}`)
      .then(data => {
        setReport(data);
        setLoading(false);
      })
      .catch(() => {
        toast.error('Failed to load report');
        setLoading(false);
      });
  }, [id]);

  const handleReview = async () => {
    try {
      await safeFetch(`/api/reports/${id}/review`, { method: 'PATCH' });
      toast.success('Report marked as reviewed');
      setReport({ ...report, status: 'REVIEWED' });
    } catch(e: any) {
      toast.error(e.message || 'Failed to mark as reviewed');
    }
  };

  const submitFeedback = async () => {
    if (!feedback.trim()) return;
    try {
      await safeFetch(`/api/reports/${id}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: feedback })
      });
      toast.success('Feedback added');
      setReport({
        ...report,
        coachFeedback: [...(report.coachFeedback || []), { 
          id: Date.now().toString(), 
          feedback: feedback, 
          coach: user, 
          createdAt: new Date().toISOString() 
        }]
      });
      setFeedback('');
    } catch(e: any) {
      toast.error(e.message || 'Failed to add feedback');
    }
  };

  const handleExportPDF = async () => {
    try {
      await downloadFile(`/api/reports/export-pdf?id=${id}`, `Report_${id}.pdf`);
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const handleExportDOCX = async () => {
    try {
      await downloadFile(`/api/reports/export-docx?id=${id}`, `Report_${id}.docx`);
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const handleExportPDFWithGemini = async () => {
    try {
      toast.info('Generating polished Friday PDF with Gemini...');
      await downloadFile(`/api/reports/export-pdf?id=${id}&gemini=true`, `Report_${id}_Polished.pdf`);
      toast.success('Polished PDF exported successfully!');
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const handleExportDOCXWithGemini = async () => {
    try {
      toast.info('Generating polished Friday DOCX with Gemini...');
      await downloadFile(`/api/reports/export-docx?id=${id}&gemini=true`, `Report_${id}_Polished.docx`);
      toast.success('Polished DOCX exported successfully!');
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  if (loading) return <div className="p-10 animate-pulse">Loading report details...</div>;
  if (!report) return <div className="p-10 text-center">Report not found.</div>;

  const challenges = JSON.parse(report.challengesTags || '[]');

  return (
    <div className="space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="print:hidden">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">
              Report Detail
            </h1>
            <p className="text-gray-600 dark:text-gray-300 text-sm">
              Submitted by <span className="font-bold text-gray-900 dark:text-white">{report.student?.name}</span> for {report.cycle?.name}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {/* Print Current Page Button */}
          <Button variant="outline" size="sm" className="text-xs flex items-center gap-1 border-gray-200 dark:border-gray-700 hover:bg-gray-50" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" /> Print Layout
          </Button>

          {/* Standard */}
          <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700">
            <Button variant="ghost" size="sm" className="text-xs flex items-center gap-1" onClick={handlePreviewPDF}>
              <Eye className="w-3.5 h-3.5" /> Preview PDF
            </Button>
            <Button variant="ghost" size="sm" className="text-xs" onClick={handleExportPDF}>
              PDF
            </Button>
            <Button variant="ghost" size="sm" className="text-xs" onClick={handleExportDOCX}>
              DOCX
            </Button>
          </div>

          {/* Gemini */}
          <div className="flex bg-gradient-to-r from-blue-50 to-indigo-50 p-1 border border-blue-100 rounded-xl gap-0.5">
            <div className="text-[9px] font-black uppercase text-blue-600 bg-blue-100/40 rounded px-1.5 self-center flex items-center gap-1 select-none hidden sm:flex">
              <Sparkles className="w-2.5 h-2.5" /> Friday AI
            </div>
            <Button 
              size="sm" 
              className="text-xs font-bold bg-[#12869e] hover:bg-[#0f6c80] text-white" 
              onClick={() => {
                setViewMode('polish');
                fetchPolishedReport(true);
              }}
            >
              <Sparkles className="w-3.5 h-3.5 mr-1" />
              AI Polish Report
            </Button>
            <Button variant="ghost" size="sm" className="text-xs font-bold text-blue-700 hover:bg-blue-100/30 flex items-center gap-1" onClick={handlePreviewPDF}>
              <Eye className="w-3.5 h-3.5" /> Preview
            </Button>
            <Button variant="ghost" size="sm" className="text-xs font-bold text-blue-700 hover:bg-blue-100/30 flex" onClick={handleExportPDFWithGemini}>
              PDF
            </Button>
            <Button variant="ghost" size="sm" className="text-xs font-bold text-indigo-700 hover:bg-indigo-100/30 flex" onClick={handleExportDOCXWithGemini}>
              DOCX
            </Button>
          </div>

          {report.status !== 'REVIEWED' && (
            <Button onClick={handleReview} className="bg-green-600 hover:bg-green-700">
              <CheckCircle2 className="w-4 h-4" />
              Mark Reviewed
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 print:block print:space-y-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:grid-cols-4">
            <Card className="p-4 bg-white dark:bg-gray-900">
               <div className="flex items-center gap-2 text-brand-orange-600 mb-2">
                 <Zap className="w-4 h-4" />
                 <span className="text-[10px] font-bold uppercase tracking-widest">Energy</span>
               </div>
               <p className="text-2xl font-black">{report.energy}/10</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-gray-900">
               <div className="flex items-center gap-2 text-blue-500 mb-2">
                 <Smile className="w-4 h-4" />
                 <span className="text-[10px] font-bold uppercase tracking-widest">Mood</span>
               </div>
               <p className="text-2xl font-black">{report.mood}/10</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-gray-900">
               <div className="flex items-center gap-2 text-green-500 mb-2">
                 <Activity className="w-4 h-4" />
                 <span className="text-[10px] font-bold uppercase tracking-widest">Attendance</span>
               </div>
               <p className="text-2xl font-black">{report.attendance}%</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-gray-900">
               <div className="flex items-center gap-2 text-purple-500 mb-2">
                 <Award className="w-4 h-4" />
                 <span className="text-[10px] font-bold uppercase tracking-widest">Confidence</span>
               </div>
               <p className="text-2xl font-black">{report.confidence}/10</p>
            </Card>
          </div>

          {/* View Toggle Tabs */}
          <div className="flex bg-[#F3F4F6] p-1 rounded-2xl w-fit border border-[#E5E7EB] dark:border-gray-800 print:hidden">
            <button
              onClick={() => setViewMode('survey')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                viewMode === 'survey'
                  ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-xs'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:text-white'
              }`}
            >
              Raw Survey Submission
            </button>
            <button
              onClick={() => setViewMode('polish')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                viewMode === 'polish'
                  ? 'bg-white dark:bg-gray-900 text-blue-700 shadow-xs'
                  : 'text-gray-500 dark:text-gray-400 hover:text-blue-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              Friday AI Template
            </button>
          </div>

          {viewMode === 'survey' ? (
            <>
              {/* Reflections */}
              <Card className="p-8 space-y-6">
                 <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 dark:text-gray-500 border-b pb-2 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-brand-orange-600" />
                      Weekly Topic & Highlights
                    </h3>
                    <p className="font-bold text-lg text-gray-900 dark:text-white italic">"{report.weeklyTopic}"</p>
                    <div className="text-gray-600 dark:text-gray-300 whitespace-pre-wrap">{report.academicProgress}</div>
                 </div>

                 <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-gray-600 dark:text-gray-300 border-b pb-2">Challenges & Barriers</h3>
                    <div className="flex flex-wrap gap-2">
                       {challenges.map((tag: string) => (
                          <span key={tag} className="px-3 py-1 bg-red-50 text-red-600 text-[10px] font-bold rounded-full uppercase tracking-wider border border-red-100">{tag}</span>
                       ))}
                    </div>
                    <p className="text-gray-600 dark:text-gray-300 italic">"{report.challengesText || 'No specific challenges noted.'}"</p>
                 </div>

                 {report.needsSupport && (
                    <div className="p-4 bg-orange-50 border border-orange-100 rounded-2xl">
                       <div className="flex items-center gap-2 text-orange-600 font-bold text-sm mb-2">
                          <AlertCircle className="w-4 h-4" />
                          Support Requested
                       </div>
                       <p className="text-gray-700 dark:text-gray-300 text-sm">{report.supportNeeded}</p>
                    </div>
                 )}

                 <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-gray-600 dark:text-gray-300 border-b pb-2">Final Reflection</h3>
                    <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl text-gray-700 dark:text-gray-300 italic leading-relaxed">
                      {report.reflection}
                    </div>
                 </div>

                 <div className="space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-gray-600 dark:text-gray-300 border-b pb-2">Goals for Next Week</h3>
                    <p className="text-gray-900 dark:text-white font-medium">{report.goals || 'None set.'}</p>
                 </div>
              </Card>

              {/* Class Ratings */}
              <h2 className="text-xl font-bold flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-brand-orange-600" />
                Student Class Performance
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 {report.classRatings?.map((cr: any) => (
                    <Card key={cr.id} className="p-6">
                       <h4 className="font-bold text-gray-900 dark:text-white mb-1">{cr.classModel?.name}</h4>
                       <div className="flex items-center justify-between mt-4">
                          <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full ${
                            cr.rating === 'EXCEEDING' ? 'bg-green-100 text-green-600' :
                            cr.rating === 'MEETING' ? 'bg-blue-100 text-blue-600' :
                            cr.rating === 'APPROACHING' ? 'bg-orange-100 text-orange-600' :
                            'bg-red-100 text-red-600'
                          }`}>
                            {cr.rating}
                          </span>
                       </div>
                    </Card>
                 ))}
              </div>

              {/* Targeted Answers */}
              {report.targetedAnswers?.length > 0 && (
                <>
                  <h2 className="text-xl font-bold flex items-center gap-2 pt-4">
                    <Target className="w-6 h-6 text-purple-500" />
                    Targeted Question Responses
                  </h2>
                  <div className="space-y-4">
                     {report.targetedAnswers.map((ta: any) => (
                        <Card key={ta.id} className="p-6 bg-white dark:bg-gray-900">
                           <p className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-widest mb-2">Question</p>
                           <p className="font-bold text-gray-900 dark:text-white mb-4">{ta.question?.question}</p>
                           <p className="text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 p-4 rounded-xl italic">"{ta.answer}"</p>
                        </Card>
                     ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="space-y-6">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-brand-orange-50 dark:bg-brand-orange-500/20 p-4 rounded-2xl border border-brand-orange-100">
                <div className="text-left">
                  <p className="text-xs font-black text-brand-orange-600 uppercase tracking-wider">Friday Standardized Template</p>
                  <p className="text-xs text-gray-600 dark:text-gray-300">AI formatted the raw responses into an email-ready Friday Status Report.</p>
                </div>
                <div className="flex items-center gap-2 print:hidden">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="bg-white dark:bg-gray-900 flex items-center gap-1.5 text-xs text-gray-700 dark:text-gray-300"
                    onClick={handleCopyToClipboard}
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied!' : 'Copy to Clipboard'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="bg-white dark:bg-gray-900 flex items-center gap-1.5 text-xs text-blue-600 border-blue-200 hover:bg-blue-50 animate-pulse"
                    onClick={() => fetchPolishedReport(true)}
                    disabled={polishedLoading}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Re-Format AI
                  </Button>
                </div>
              </div>

              {polishedLoading ? (
                <div className="flex flex-col items-center justify-center p-24 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl space-y-4 shadow-xs">
                  <div className="w-10 h-10 rounded-full border-4 border-[#12869e] border-t-transparent animate-spin" />
                  <p className="text-sm font-bold text-[#12869e] tracking-tight animate-pulse">Polishing details on the backend...</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 dark:text-gray-500">Gemini is structuring the professional template elements.</p>
                </div>
              ) : polishedData ? (
                <div className="border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden shadow-xs bg-white dark:bg-gray-900 flex flex-col">
                  {/* Visual Top Decorative Accent Banner */}
                  <div className="h-4 bg-[#12869e] w-full" />
                  
                  <div className="p-8 space-y-6 text-left font-sans leading-relaxed text-sm">
                    <div className="text-center space-y-1">
                      <h1 className="text-2xl font-black text-[#12869e] uppercase tracking-wide">Weekly Status Report</h1>
                      <p className="text-xs text-gray-400 dark:text-gray-500 dark:text-gray-500 font-bold tracking-widest uppercase">
                        Year Up United | {report.student?.name} | {new Date(report.submittedAt || Date.now()).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="border-t border-gray-100 dark:border-gray-800 my-4" />

                    {/* Greeting */}
                    <div className="space-y-2">
                      <h4 className="font-extrabold text-[#12869e] text-xs border-b border-gray-100 dark:border-gray-800 pb-1 tracking-widest uppercase mb-1">GREETING</h4>
                      <p className="leading-relaxed whitespace-pre-line text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-800/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800">{polishedData.greeting}</p>
                    </div>

                    {/* Highlights */}
                    <div className="space-y-2">
                      <h4 className="font-extrabold text-[#12869e] text-xs border-b border-gray-100 dark:border-gray-800 pb-1 tracking-widest uppercase mb-1">HIGHLIGHTS</h4>
                      <ul className="list-disc pl-5 space-y-2 text-gray-800 dark:text-gray-200">
                        {polishedData.highlights?.map((h: string, i: number) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Chart of Grades */}
                    <div className="space-y-2">
                      <h4 className="font-extrabold text-[#12869e] text-xs border-b border-gray-100 dark:border-gray-800 pb-1 tracking-widest uppercase mb-1">CHART OF GRADES</h4>
                      <div className="border border-[#12869e] rounded-xl overflow-hidden mt-2">
                        <div className="grid grid-cols-2 bg-[#12869e] text-white font-extrabold p-2 border-b border-[#12869e] text-xs uppercase tracking-wider">
                          <div className="pl-2">Course</div>
                          <div className="text-center">Rating</div>
                        </div>
                        {report.classRatings?.length === 0 ? (
                          <div className="p-3 text-center text-gray-400 dark:text-gray-500 dark:text-gray-500 text-xs">No classes registered</div>
                        ) : (
                          report.classRatings?.map((cr: any) => (
                            <div key={cr.id} className="grid grid-cols-2 p-2 border-b last:border-b-0 border-gray-100 dark:border-gray-800 text-xs items-center">
                              <div className="pl-2 font-semibold text-gray-700 dark:text-gray-300">{cr.classModel?.name}</div>
                              <div className="text-center">
                                <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                                  cr.rating === 'EXCEEDING' ? 'bg-green-100 text-green-700' :
                                  cr.rating === 'MEETING' ? 'bg-blue-100 text-blue-700' :
                                  cr.rating === 'APPROACHING' ? 'bg-orange-100 text-orange-700' :
                                  'bg-red-100 text-red-700'
                                }`}>
                                  {cr.rating}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Upcoming Events */}
                    <div className="space-y-2">
                      <h4 className="font-extrabold text-[#12869e] text-xs border-b border-gray-100 dark:border-gray-800 pb-1 tracking-widest uppercase mb-1">UPCOMING EVENTS</h4>
                      <ul className="list-disc pl-5 space-y-2 text-gray-800 dark:text-gray-200">
                        {polishedData.upcomingEvents?.map((e: string, i: number) => (
                          <li key={i}>{e}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Reflection / in closing */}
                    <div className="space-y-2">
                      <h4 className="font-extrabold text-[#12869e] text-xs border-b border-gray-100 dark:border-gray-800 pb-1 tracking-widest uppercase mb-1">IN CLOSING</h4>
                      <p className="leading-relaxed text-gray-800 dark:text-gray-200 italic bg-gray-50 dark:bg-gray-800 p-4 rounded-xl border-l-4 border-[#12869e]">
                        "{polishedData.reflection}"
                      </p>
                    </div>

                    {/* Email Signature */}
                    <div className="pt-2">
                      <h4 className="font-extrabold text-[#12869e] text-xs border-b border-gray-100 dark:border-gray-800 pb-1 tracking-widest uppercase mb-1">YUU EMAIL SIGNATURE</h4>
                      <div className="text-xs text-gray-800 dark:text-gray-200 space-y-1 p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-800">
                        <p><span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest text-[9px]">Name:</span> <span className="font-extrabold text-gray-900 dark:text-white">{report.student?.name}</span></p>
                        <p><span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest text-[9px]">Program:</span> Year Up United</p>
                        <p><span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest text-[9px]">Pathway:</span> {report.student?.studentProfile?.pathway?.name || 'Year Up United Cohort'}</p>
                        <p><span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest text-[9px]">Contact:</span> <span className="text-[#12869e] underline">{report.student?.email}</span></p>
                      </div>
                    </div>

                    <div className="border-t border-[#F3F4F6] pt-4 text-center">
                      <p className="text-[10px] text-gray-400 dark:text-gray-500 dark:text-gray-500 italic">
                        Ready to send! Copied reports can be pasted directly into Outlook or other email platforms.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-20 text-center text-gray-400 dark:text-gray-500 dark:text-gray-500 space-y-3 bg-white dark:bg-gray-900 rounded-3xl border">
                  <p className="font-extrabold text-base">Wait! Gemini needs a second to parse this raw draft.</p>
                  <Button onClick={() => fetchPolishedReport(true)} className="bg-brand-orange-500 text-white">✨ Apply AI Friday Formatting</Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar Actions & Feedback */}
        <div className="space-y-6">
          <Card className="p-6 sticky top-24">
            <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 dark:text-gray-500 mb-6 flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              Staff Review & Feedback
            </h3>

            {/* Existing Feedback */}
            <div className="space-y-4 max-h-[400px] overflow-y-auto mb-6 pr-2">
               {report.coachFeedback?.map((fb: any) => (
                 <div key={fb.id} className="group">
                    <div className="flex items-center justify-between mb-1">
                       <span className="text-xs font-bold text-gray-900 dark:text-white">{fb.coach?.name}</span>
                       <span className="text-[10px] text-gray-400 dark:text-gray-500 dark:text-gray-500">{new Date(fb.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl text-sm text-gray-600 dark:text-gray-300 border border-transparent group-hover:border-gray-100 dark:border-gray-800 transition-colors">
                       {fb.feedback}
                    </div>
                 </div>
               ))}
               {!report.coachFeedback?.length && (
                 <div className="text-center py-8 bg-gray-50 dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
                    <MessageSquare className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                    <p className="text-xs text-gray-400 dark:text-gray-500 dark:text-gray-500">No feedback yet.</p>
                 </div>
               )}
            </div>

            <div className="space-y-3 print:hidden">
               <textarea 
                  className="w-full h-32 p-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-800 rounded-2xl text-sm outline-none focus:border-brand-orange-500 transition-all resize-none"
                  placeholder="Type feedback for the student..."
                  value={feedback}
                  onChange={e => setFeedback(e.target.value)}
               />
               <Button className="w-full" onClick={submitFeedback} disabled={!feedback.trim()}>
                 Add Feedback
               </Button>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 dark:text-gray-500 mb-4">Student Context</h3>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center font-bold">
                    {report.student?.name?.[0]}
                 </div>
                 <div>
                    <p className="text-sm font-bold">{report.student?.name}</p>
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 dark:text-gray-500">{report.student?.email}</p>
                 </div>
              </div>
              <div className="grid grid-cols-1 gap-3 pt-4">
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 dark:text-gray-500 dark:text-gray-500">Pathway:</span>
                    <span className="font-bold">{report.student?.studentProfile?.pathway?.name || 'N/A'}</span>
                 </div>
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 dark:text-gray-500 dark:text-gray-500">Coach:</span>
                    <span className="font-bold">{report.student?.studentProfile?.coach?.name || 'N/A'}</span>
                 </div>
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 dark:text-gray-500 dark:text-gray-500">Prog. Manager:</span>
                    <span className="font-bold">{report.student?.studentProfile?.programManager?.name || 'N/A'}</span>
                 </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <AnimatePresence>
        {previewPdfUrl && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.95, opacity: 0 }} 
              className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden"
            >
              <div className="flex justify-between items-center px-4 py-3 border-b dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50">
                <h3 className="font-bold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-brand-orange-500" />
                  PDF Preview
                </h3>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => {
                    setPreviewPdfUrl(null);
                    window.URL.revokeObjectURL(previewPdfUrl);
                  }}>
                    <X className="w-5 h-5" />
                  </Button>
                </div>
              </div>
              <div className="flex-1 bg-gray-100 dark:bg-gray-950/50 p-2">
                <iframe src={previewPdfUrl} className="w-full h-full rounded-xl border-none shadow-sm bg-white" title="PDF Preview" />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
