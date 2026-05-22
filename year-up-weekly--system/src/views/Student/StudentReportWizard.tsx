import { useState, useEffect, useRef } from 'react';
import { Card, Button, Input } from '../../components/ui/Common';
import { useAuth } from '../../hooks/useAuth';
import { safeFetch, downloadFile } from '../../lib/fetchUtils';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { Sparkles, FileText, Download, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import SignatureCanvas from 'react-signature-canvas';

export function StudentReportWizard() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [showAutoSaved, setShowAutoSaved] = useState(false);
  const [fetching, setFetching] = useState(true);
  const { user } = useAuth();
  const [classes, setClasses] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  
  const [formData, setFormData] = useState({
    energy: 5, mood: 5, attendance: 100, confidence: 5,
    weeklyTopic: '',
    highlights: '',
    academicProgress: '',
    classExperience: '',
    events: '',
    upcomingEvents: '',
    challengesTags: [] as string[],
    challengesText: '',
    needsSupport: false,
    supportNeeded: '',
    reflection: '',
    goals: '',
    studentSignature: ''
  });

  const [classRatings, setClassRatings] = useState<Record<string, string>>({});
  const [targetedAnswers, setTargetedAnswers] = useState<Record<string, string>>({});
  
  const [aiPolished, setAiPolished] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [tempReportId, setTempReportId] = useState<string | null>(null);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  
  const signaturePadRef = useRef<SignatureCanvas | null>(null);

  const handlePreviewPDF = async () => {
    if (!tempReportId) return;
    try {
      toast.info('Generating PDF for preview...');
      // Safe to fetch through safeFetch Blob but we must import it
      import('../../lib/fetchUtils').then(async ({ fetchBlobUrl }) => {
          const url = await fetchBlobUrl(`/api/reports/export-pdf?id=${tempReportId}&gemini=true`);
          setPreviewPdfUrl(url);
      });
    } catch (e: any) {
      toast.error(e.message || 'Preview generation failed');
    }
  };

  const initialLoadDone = useRef(false);

  useEffect(() => {
    const init = async () => {
      try {
        console.log('[Wizard] Initializing report data...');
        const [meData, classesData, questionsData] = await Promise.all([
          safeFetch('/api/student/me'),
          safeFetch('/api/student/classes'),
          safeFetch('/api/targeted-questions')
        ]);
        
        console.log('[Wizard] Base data loaded');
        setClasses(classesData);
        setQuestions(questionsData);
        
        if (meData.currentReport) {
            const report = meData.currentReport;
            setTempReportId(report.id);
            setFormData({
                energy: report.energy ?? 5,
                mood: report.mood ?? 5,
                attendance: report.attendance ?? 100,
                confidence: report.confidence ?? 5,
                weeklyTopic: report.weeklyTopic || '',
                highlights: report.highlights || '',
                academicProgress: report.academicProgress || '',
                classExperience: report.classExperience || '',
                events: report.events || '',
                upcomingEvents: report.upcomingEvents || '',
                challengesTags: JSON.parse(report.challengesTags || '[]'),
                challengesText: report.challengesText || '',
                needsSupport: report.needsSupport ?? false,
                supportNeeded: report.supportNeeded || '',
                reflection: report.reflection || '',
                goals: report.goals || ''
            });

            // Fetch existing answers if it's a draft
            if (report.status === 'DRAFT') {
                console.log('[Wizard] Resuming draft report...');
                const fullReport = await safeFetch(`/api/reports/${report.id}`);
                console.log('[Wizard] Draft data retrieved');
                const ratings: Record<string, string> = {};
                fullReport.classRatings?.forEach((r: any) => ratings[r.classId] = r.rating);
                setClassRatings(ratings);
                
                const answers: Record<string, string> = {};
                fullReport.targetedAnswers?.forEach((a: any) => answers[a.questionId] = a.answer);
                setTargetedAnswers(answers);
            }
        }
      } catch (e) {
          console.error('[Wizard] Init error:', e);
          toast.error('Failed to load report data');
      } finally {
          setFetching(false);
          setTimeout(() => { initialLoadDone.current = true; }, 1000);
      }
    };
    init();
  }, []);

  const handleNext = () => setStep(s => s + 1);
  const handleBack = () => setStep(s => s - 1);

  const generateAIVersion = async () => {
    setAiLoading(true);
    try {
      console.log('[Wizard] Saving draft context and requesting Gemini polish...');
      const payload = {
        ...formData,
        status: 'DRAFT',
        challengesTags: JSON.stringify(formData.challengesTags),
        classRatings: Object.entries(classRatings).map(([classId, rating]) => ({ classId, rating })),
        targetedAnswers: Object.entries(targetedAnswers).map(([questionId, answer]) => ({ questionId, answer }))
      };
      
      const resData = await safeFetch('/api/reports', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (resData && resData.id) {
         setTempReportId(resData.id);
         
         const polishRes = await safeFetch('/api/reports/polish-draft', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
         });
         
         setAiPolished(polishRes);
         toast.success('Successfully formatted Friday template text with Gemini!');
      }
    } catch (e: any) {
      console.error('Failed to generate AI polish:', e);
      toast.error('Gemini formatting failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleStep7Next = async () => {
     handleNext();
     await generateAIVersion();
  };

  const downloadAIPdf = async () => {
    if (!tempReportId) return;
    try {
      toast.info('Generating polished Friday PDF...');
      await downloadFile(`/api/reports/export-pdf?id=${tempReportId}&gemini=true`, `Weekly_Report_${tempReportId}_Polished.pdf`);
      toast.success('Polished PDF downloaded successfully!');
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const downloadAIDocx = async () => {
    if (!tempReportId) return;
    try {
      toast.info('Generating polished Friday DOCX...');
      await downloadFile(`/api/reports/export-docx?id=${tempReportId}&gemini=true`, `Weekly_Report_${tempReportId}_Polished.docx`);
      toast.success('Polished DOCX downloaded successfully!');
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const saveReport = async (status: 'DRAFT' | 'SUBMITTED', isAutoSave = false) => {
    if (isAutoSave) {
        setIsAutoSaving(true);
    } else {
        setLoading(true);
    }
    
    try {
      let finalSignature = formData.studentSignature;
      if (status === 'SUBMITTED' && showConfirmSubmit && signaturePadRef.current) {
         if (signaturePadRef.current.isEmpty()) {
            throw new Error('Please sign the report before submitting.');
         }
         finalSignature = signaturePadRef.current.toDataURL();
         setFormData(f => ({ ...f, studentSignature: finalSignature }));
      }

      console.log(`[Wizard] Saving report with status: ${status} (autoSave: ${isAutoSave})`);
      const payload = {
        ...formData,
        status,
        studentSignature: finalSignature,
        challengesTags: JSON.stringify(formData.challengesTags),
        classRatings: Object.entries(classRatings).map(([classId, rating]) => ({ classId, rating })),
        targetedAnswers: Object.entries(targetedAnswers).map(([questionId, answer]) => ({ questionId, answer }))
      };
      
      const resData = await safeFetch('/api/reports', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      console.log('[Wizard] Report saved successfully');
      if (status === 'SUBMITTED') {
        setShowConfirmSubmit(false);
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: ['#E65C00', '#12869e', '#ffffff'] });
        toast.success('Report submitted successfully!');
        setTimeout(() => { window.location.href = '/student'; }, 2000);
      } else {
        if (isAutoSave) {
            setShowAutoSaved(true);
            setTimeout(() => setShowAutoSaved(false), 3000);
        } else {
            toast.success('Draft saved successfully');
        }
      }
    } catch(e: any) {
      console.error('[Wizard] Save error:', e);
      if (!isAutoSave) {
         toast.error(e.message || 'Failed to save report');
      }
    } finally {
      if (isAutoSave) {
          setIsAutoSaving(false);
      } else {
          setLoading(false);
      }
    }
  };

  useEffect(() => {
     if (!initialLoadDone.current) return;
     
     const timer = setTimeout(() => {
        saveReport('DRAFT', true);
     }, 5000);
     
     return () => clearTimeout(timer);
  }, [formData, classRatings, targetedAnswers]);

  if (fetching) return <div className="flex items-center justify-center p-20 text-gray-500 dark:text-gray-400 font-medium">Loading report wizard...</div>;

  const performanceLabels = ['EXCEEDING', 'MEETING', 'APPROACHING', 'BEGINNING'];

  return (
    <div className="max-w-5xl mx-auto py-8 px-4">
      <div className="mb-6 flex justify-between items-start">
         <div>
            <h1 className="text-3xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">Weekly Report</h1>
            <p className="text-gray-600 dark:text-gray-300 text-sm mt-1 mb-2">Reflect on your progress and share updates with your coach.</p>
         </div>
         {step < 8 && (
            <Button variant="outline" size="sm" onClick={() => saveReport('DRAFT')} disabled={loading}>
               {loading ? 'Saving...' : 'Save Draft'}
            </Button>
         )}
      </div>

      {/* 8 Step indicators */}
      <div className="flex gap-2 mb-8 hidden md:flex">
         {[1,2,3,4,5,6,7,8].map(s => (
            <div key={s} className="flex-1">
               <div className={`h-2 rounded-full ${step >= s ? 'bg-brand-orange-500' : 'bg-[#E5E7EB]'}`} />
               <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 dark:text-gray-500 mt-1 uppercase text-center">Step {s}</p>
            </div>
         ))}
      </div>

      <div className="flex md:hidden justify-between text-xs font-bold text-gray-400 dark:text-gray-500 dark:text-gray-500 mb-4 bg-gray-50 dark:bg-gray-800 p-2 rounded-lg">
         <span>Step {step} of 8</span>
         <span className="text-brand-orange-600 uppercase">Progress: {Math.round((step / 8) * 100)}%</span>
      </div>

      <Card className="p-6 md:p-8 bg-white dark:bg-gray-900 min-h-[400px]">
         <AnimatePresence mode="wait">
            {step === 1 && (
               <motion.div key="s1" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <h2 className="text-xl font-bold border-b pb-4">Check-In</h2>
                  <div className="space-y-4">
                     <div>
                        <label className="text-sm font-bold block mb-2">Energy this week (1-10)</label>
                        <input type="range" min="1" max="10" value={formData.energy} onChange={e => setFormData(f => ({...f, energy: Number(e.target.value)}))} className="w-full accent-[#FF7A00]" />
                        <div className="text-center font-bold text-brand-orange-600">{formData.energy}</div>
                     </div>
                     <div>
                        <label className="text-sm font-bold block mb-2">Mood (1-10)</label>
                        <input type="range" min="1" max="10" value={formData.mood} onChange={e => setFormData(f => ({...f, mood: Number(e.target.value)}))} className="w-full accent-[#FF7A00]" />
                        <div className="text-center font-bold text-brand-orange-600">{formData.mood}</div>
                     </div>
                     <Input label="What's the main thing you want to discuss with your coach this week?" value={formData.weeklyTopic} onChange={v => setFormData(f => ({...f, weeklyTopic: v}))} required />
                  </div>
                  <div className="flex justify-end pt-4"><Button onClick={handleNext}>Next Step</Button></div>
               </motion.div>
            )}

            {step === 2 && (
               <motion.div key="s2" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <h2 className="text-xl font-bold border-b pb-4">Classes Performance</h2>
                  {classes.length === 0 ? (
                    <div className="p-10 text-center text-gray-500 dark:text-gray-400">No enrolled classes found.</div>
                  ) : (
                    <div className="space-y-8">
                       {classes.map(c => (
                          <div key={c.id} className="p-4 border rounded-xl">
                              <h3 className="font-bold mb-4">{c.name}</h3>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                 {performanceLabels.map(l => (
                                    <button 
                                      key={l} 
                                      onClick={() => setClassRatings(r => ({...r, [c.id]: l}))}
                                      className={`p-2 text-xs font-bold rounded-lg border-2 transition-all ${classRatings[c.id] === l ? 'border-brand-orange-500 bg-brand-orange-50 dark:bg-brand-orange-500/20 text-brand-orange-600' : 'border-transparent bg-[#F5F5F5] dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-[#E5E7EB]'}`}
                                    >
                                       {l}
                                    </button>
                                 ))}
                              </div>
                          </div>
                       ))}
                    </div>
                  )}
                  <div className="flex justify-between pt-4">
                     <Button variant="outline" onClick={handleBack}>Back</Button>
                     <Button onClick={handleNext} disabled={classes.length > 0 && Object.keys(classRatings).length !== classes.length}>Next Step</Button>
                  </div>
               </motion.div>
            )}

            {step === 3 && (
               <motion.div key="s3" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <h2 className="text-xl font-bold border-b pb-4">Targeted Questions</h2>
                  {questions.length === 0 ? (
                    <div className="p-10 text-center text-gray-500 dark:text-gray-400">No specific questions for you this cycle.</div>
                  ) : (
                    <div className="space-y-6">
                       {questions.map(q => (
                          <div key={q.id}>
                             <label className="text-sm font-bold block mb-2">{q.question}</label>
                             <textarea 
                                 className="w-full h-24 p-3 bg-[#F5F5F5] dark:bg-gray-800 border border-[#E5E7EB] dark:border-gray-800 rounded-xl outline-none" 
                                 value={targetedAnswers[q.id] || ''} 
                                 onChange={e => setTargetedAnswers(prev => ({...prev, [q.id]: e.target.value}))}
                             />
                          </div>
                       ))}
                    </div>
                  )}
                  <div className="flex justify-between pt-4">
                     <Button variant="outline" onClick={handleBack}>Back</Button>
                     <Button onClick={handleNext}>Next Step</Button>
                  </div>
               </motion.div>
            )}
            
            {step === 4 && (
               <motion.div key="s4" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <h2 className="text-xl font-bold border-b pb-4">Progress & Events</h2>
                  <Input label="What did you work on or learn this week? (Raw highlights)" value={formData.academicProgress} onChange={v => setFormData(f => ({...f, academicProgress: v}))} />
                  <Input label="What major topics/accomplishments should go in your report highlights?" value={formData.highlights} onChange={v => setFormData(f => ({...f, highlights: v}))} />
                  <Input label="What upcoming events, deadlines, or meetings should advisors know about?" value={formData.upcomingEvents} onChange={v => setFormData(f => ({...f, upcomingEvents: v}))} required />
                  <div className="flex justify-between pt-4">
                     <Button variant="outline" onClick={handleBack}>Back</Button>
                     <Button onClick={handleNext}>Next Step</Button>
                  </div>
               </motion.div>
            )}

            {step === 5 && (
               <motion.div key="s5" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <h2 className="text-xl font-bold border-b pb-4">Challenges</h2>
                  <div className="flex flex-wrap gap-2">
                     {['Academic', 'Personal', 'Health', 'Time Management', 'Financial', 'Technology'].map(tag => (
                        <button 
                           key={tag}
                           type="button"
                           onClick={() => setFormData(f => ({
                              ...f, 
                              challengesTags: f.challengesTags.includes(tag) ? f.challengesTags.filter(t => t !== tag) : [...f.challengesTags, tag]
                           }))}
                           className={`px-4 py-2 rounded-full text-sm font-bold border ${formData.challengesTags.includes(tag) ? 'bg-[#16A34A] text-white border-[#16A34A]' : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 hover:bg-[#F5F5F5] dark:bg-gray-800'}`}
                        >
                           {tag}
                        </button>
                     ))}
                  </div>
                  <Input label="Describe any specific challenges" value={formData.challengesText} onChange={v => setFormData(f => ({...f, challengesText: v}))} />
                  <div className="flex justify-between pt-4">
                     <Button variant="outline" onClick={handleBack}>Back</Button>
                     <Button onClick={handleNext}>Next Step</Button>
                  </div>
               </motion.div>
            )}

            {step === 6 && (
               <motion.div key="s6" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <h2 className="text-xl font-bold border-b pb-4">Support</h2>
                  <div className="flex items-center gap-4 p-4 border rounded-xl">
                     <input type="checkbox" className="w-5 h-5 accent-[#FF7A00]" checked={formData.needsSupport} onChange={e => setFormData(f => ({...f, needsSupport: e.target.checked}))} />
                     <span className="font-bold border-0 bg-transparent">I need support from my coach or PM this week.</span>
                  </div>
                  {formData.needsSupport && (
                     <Input label="What kind of support do you need?" value={formData.supportNeeded} onChange={v => setFormData(f => ({...f, supportNeeded: v}))} required />
                  )}
                  <div className="flex justify-between pt-4">
                     <Button variant="outline" onClick={handleBack}>Back</Button>
                     <Button onClick={handleNext}>Next Step</Button>
                  </div>
               </motion.div>
            )}

            {step === 7 && (
               <motion.div key="s7" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <h2 className="text-xl font-bold border-b pb-4">Goals & Reflection</h2>
                  <div className="space-y-4">
                    <div>
                        <label className="text-sm font-bold mb-2 block">Write your closing reflection in 3-5 raw sentences.</label>
                        <textarea className="w-full h-32 p-3 bg-[#F5F5F5] dark:bg-gray-800 border border-[#E5E7EB] dark:border-gray-800 rounded-xl outline-none" value={formData.reflection} onChange={e => setFormData(f => ({...f, reflection: e.target.value}))} required />
                    </div>
                    <Input label="Goals for next week" value={formData.goals} onChange={v => setFormData(f => ({...f, goals: v}))} />
                  </div>
                  <div className="flex justify-between pt-4">
                     <Button variant="outline" onClick={handleBack}>Back</Button>
                     <Button onClick={handleStep7Next} className="bg-brand-orange-500 text-white">
                        Review Professional Friday Template
                     </Button>
                  </div>
               </motion.div>
            )}

            {step === 8 && (
               <motion.div key="s8" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-6">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b pb-4">
                     <div>
                        <h2 className="text-xl font-bold flex items-center gap-2 text-gray-900 dark:text-white">
                           <Sparkles className="w-5 h-5 text-brand-orange-600" />
                           Year Up United - Friday Template Preview
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Directly converted by Gemini into the classic official formatting scheme.</p>
                     </div>
                     <Button 
                       onClick={generateAIVersion} 
                       disabled={aiLoading} 
                       className="bg-[#12869e] hover:bg-[#0f6f82] text-white text-xs font-bold py-1 px-4 h-9 rounded-xl flex items-center gap-2 ml-auto"
                     >
                        <Sparkles className="w-3.5 h-3.5" />
                        {aiLoading ? 'Perfecting...' : 'Re-Polish with Gemini'}
                     </Button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-4">
                     {/* Left: Standard raw sidebar tracker */}
                     <div className="lg:col-span-4 p-5 bg-gray-50 dark:bg-gray-800 rounded-2xl space-y-4 max-h-[550px] overflow-y-auto border border-gray-100 dark:border-gray-800">
                        <h3 className="font-bold text-xs text-gray-400 dark:text-gray-500 dark:text-gray-500 uppercase tracking-widest border-b pb-2 mb-2">Original Inputs</h3>
                        <div>
                           <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Weekly Topic</p>
                           <p className="text-sm font-semibold">{formData.weeklyTopic || 'No topic specified'}</p>
                        </div>
                        <div>
                           <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Highlights Notes</p>
                           <p className="text-xs whitespace-pre-wrap text-gray-600 dark:text-gray-300">{formData.highlights || 'None written yet'}</p>
                        </div>
                        <div>
                           <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Reflection Note</p>
                           <p className="text-xs text-gray-600 dark:text-gray-300 italic">"{formData.reflection || 'No reflection'}"</p>
                        </div>
                        <div>
                           <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Upcoming Deadlines</p>
                           <p className="text-xs text-gray-600 dark:text-gray-300">{formData.upcomingEvents || 'None'}</p>
                        </div>
                     </div>

                     {/* Right: Gorgeous, pristine Year Up Friday template visual clone! */}
                     <div className="lg:col-span-8 p-0 border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden shadow-xl bg-white dark:bg-gray-900 flex flex-col">
                        <div className="h-4 bg-[#12869e] w-full" />
                        
                        <div className="p-6 space-y-6 text-left max-h-[550px] overflow-y-auto font-sans leading-relaxed">
                           <div className="text-center space-y-1">
                              <h1 className="text-2xl font-black text-[#12869e] uppercase tracking-wide">Weekly Status Report</h1>
                              <p className="text-xs text-gray-500 dark:text-gray-400 font-bold tracking-widest uppercase">Year Up United | {user?.name} | {new Date().toLocaleDateString()}</p>
                           </div>

                           <div className="border-t border-gray-100 dark:border-gray-800 my-4" />

                           {aiLoading ? (
                              <div className="flex flex-col items-center justify-center py-20 space-y-4">
                                 <div className="w-10 h-10 rounded-full border-4 border-[#12869e] border-t-transparent animate-spin" />
                                 <p className="text-sm font-bold text-[#12869e]">Gemini is perfecting details to Friday standard...</p>
                              </div>
                           ) : aiPolished ? (
                              <div className="space-y-6 text-xs text-gray-700 dark:text-gray-300">
                                 <div className="space-y-1">
                                    <h4 className="font-extrabold text-[#12869e] text-[10px] border-b-2 border-[#12869e] pb-1 tracking-widest uppercase mb-2">GREETING</h4>
                                    <p className="leading-relaxed whitespace-pre-line text-gray-800 dark:text-gray-200">{aiPolished.greeting}</p>
                                 </div>

                                 <div className="space-y-1">
                                    <h4 className="font-extrabold text-[#12869e] text-[10px] border-b-2 border-[#12869e] pb-1 tracking-widest uppercase mb-2">HIGHLIGHTS</h4>
                                    <ul className="list-disc pl-5 space-y-1.5 text-gray-800 dark:text-gray-200">
                                       {aiPolished.highlights?.map((h: string, i: number) => (
                                          <li key={i}>{h}</li>
                                       ))}
                                    </ul>
                                 </div>

                                 <div className="space-y-1">
                                    <h4 className="font-extrabold text-[#12869e] text-[10px] border-b-2 border-[#12869e] pb-1 tracking-widest uppercase mb-2">CHART OF GRADES</h4>
                                    <p className="text-[10px] text-gray-500 dark:text-gray-400 font-bold mb-2">As of: {new Date().toLocaleDateString()}</p>
                                    <div className="border border-[#12869e] rounded-xl overflow-hidden mt-2">
                                       <div className="grid grid-cols-2 bg-[#12869e] text-white font-extrabold p-2 border-b border-[#12869e] text-[10px] uppercase tracking-wider">
                                          <div className="pl-2">Course</div>
                                          <div className="text-center">Rating</div>
                                       </div>
                                       {classes.length === 0 ? (
                                         <div className="p-3 text-center text-gray-400 dark:text-gray-500 dark:text-gray-500">No classes enrolled</div>
                                       ) : (
                                         classes.map(c => (
                                            <div key={c.id} className="grid grid-cols-2 p-2 border-b last:border-b-0 border-gray-100 dark:border-gray-800 items-center">
                                               <div className="pl-2 font-semibold text-gray-800 dark:text-gray-200">{c.name}</div>
                                               <div className="text-center font-black">
                                                  <span className={`px-2 py-0.5 rounded-full text-[9px] ${
                                                    classRatings[c.id] === 'EXCEEDING' ? 'bg-green-100 text-green-700' :
                                                    classRatings[c.id] === 'MEETING' ? 'bg-blue-100 text-blue-700' :
                                                    classRatings[c.id] === 'APPROACHING' ? 'bg-orange-100 text-orange-700' :
                                                    'bg-red-100 text-red-700'
                                                  }`}>
                                                     {classRatings[c.id] || 'MEETING'}
                                                  </span>
                                               </div>
                                            </div>
                                         ))
                                       )}
                                    </div>
                                 </div>

                                 <div className="space-y-1">
                                    <h4 className="font-extrabold text-[#12869e] text-[10px] border-b-2 border-[#12869e] pb-1 tracking-widest uppercase mb-2">UPCOMING EVENTS</h4>
                                    <ul className="list-disc pl-5 space-y-1.5 text-gray-800 dark:text-gray-200">
                                       {aiPolished.upcomingEvents?.map((e: string, i: number) => (
                                          <li key={i}>{e}</li>
                                       ))}
                                    </ul>
                                 </div>

                                 <div className="space-y-1">
                                    <h4 className="font-extrabold text-[#12869e] text-[10px] border-b-2 border-[#12869e] pb-1 tracking-widest uppercase mb-2">IN CLOSING</h4>
                                    <p className="leading-relaxed text-gray-800 dark:text-gray-200 italic bg-gray-50 dark:bg-gray-800 p-3 rounded-xl border-l-4 border-[#12869e]">"{aiPolished.reflection}"</p>
                                 </div>

                                 <div className="pt-2">
                                    <h4 className="font-extrabold text-[#12869e] text-[10px] border-b-2 border-[#12869e] pb-1 tracking-widest uppercase mb-2">YOUR YUU EMAIL SIGNATURE</h4>
                                    <div className="text-gray-800 dark:text-gray-200 space-y-1 p-2 bg-gray-50 dark:bg-gray-800 rounded-xl mt-2 border border-gray-100 dark:border-gray-800">
                                       <p><span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-[9px]">Name:</span> <span className="font-bold">{user?.name}</span></p>
                                       <p><span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-[9px]">Program:</span> Year Up United</p>
                                       <p><span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-[9px]">Contact:</span> {user?.email}</p>
                                    </div>
                                 </div>
                              </div>
                           ) : (
                              <div className="p-20 text-center text-gray-400 dark:text-gray-500 dark:text-gray-500 space-y-3">
                                 <p className="font-bold text-base">Wait! Gemini needs a second to parse your raw draft.</p>
                                 <Button onClick={generateAIVersion} className="bg-brand-orange-500 hover:bg-brand-orange-400 text-white">✨ Load Friday Format</Button>
                              </div>
                           )}
                           
                           <div className="border-t border-gray-100 dark:border-gray-800 pt-4 text-center">
                              <p className="text-[9px] text-gray-400 dark:text-gray-500 dark:text-gray-500 italic">
                                 Remember to send your weekly status report every Friday. Keep it professional, thoughtful, and on time!
                              </p>
                           </div>
                        </div>
                     </div>
                  </div>

                  {/* Dual Download Option panel */}
                  {aiPolished && (
                     <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-2xl border border-blue-100">
                        <div className="text-left w-full">
                           <p className="text-sm font-black text-gray-800 dark:text-gray-200">Twin Download Formats Available</p>
                           <p className="text-xs text-gray-500 dark:text-gray-400">Export the Gemini-polished Friday Template version of your report.</p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                           <Button variant="outline" size="sm" className="bg-white dark:bg-gray-900 flex items-center justify-center gap-2" onClick={handlePreviewPDF}>
                              <Download className="w-4 h-4 text-[#12869e]" />
                              Preview PDF
                           </Button>
                           <Button variant="outline" size="sm" className="bg-white dark:bg-gray-900 flex items-center justify-center gap-2" onClick={downloadAIPdf}>
                              <Download className="w-4 h-4 text-[#12869e]" />
                              Export PDF
                           </Button>
                           <Button variant="outline" size="sm" className="bg-white dark:bg-gray-900 flex items-center justify-center gap-2" onClick={downloadAIDocx}>
                              <FileText className="w-4 h-4 text-indigo-600" />
                              Export DOCX
                           </Button>
                        </div>
                     </div>
                  )}

                  <div className="flex justify-between pt-6 border-t mt-8">
                     <Button variant="outline" onClick={handleBack}>Back</Button>
                     <Button onClick={() => setShowConfirmSubmit(true)} disabled={loading} className="bg-brand-orange-500 hover:bg-brand-orange-400 text-white">
                        {loading ? 'Submitting...' : 'Submit & Exit Wizard'}
                     </Button>
                  </div>
               </motion.div>
            )}
         </AnimatePresence>
      </Card>

      {/* Confirmation Modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6">
              <h3 className="text-xl font-bold mb-2">Confirm Submission</h3>
              <p className="text-gray-600 dark:text-gray-300 text-sm mb-4">
                Please sign below to confirm your report. Once submitted, your coach will be notified and you won't be able to edit it further.
              </p>
              
              <div className="mb-6">
                <label className="block text-sm font-bold mb-2 text-gray-700 dark:text-gray-300">Digital Signature</label>
                <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800">
                  <SignatureCanvas 
                    ref={signaturePadRef} 
                    canvasProps={{ className: 'w-full h-32 rounded-xl cursor-crosshair' }} 
                    penColor="black"
                  />
                </div>
                <div className="flex justify-end mt-2">
                  <button type="button" onClick={() => signaturePadRef.current?.clear()} className="text-xs text-gray-500 hover:text-brand-orange-500 font-bold">Clear Signature</button>
                </div>
              </div>

              <div className="flex gap-3 justify-end mt-4">
                <Button variant="outline" onClick={() => setShowConfirmSubmit(false)} disabled={loading}>
                  Cancel
                </Button>
                <Button 
                  className="bg-brand-orange-500 hover:bg-brand-orange-600 text-white" 
                  disabled={loading}
                  onClick={() => {
                    saveReport('SUBMITTED');
                  }}
                >
                  {loading ? 'Submitting...' : 'Sign & Submit Report'}
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Auto-save Indicator */}
      <AnimatePresence>
        {showAutoSaved && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg px-4 py-2.5 rounded-full"
          >
            <CheckCircle2 className="w-5 h-5 text-green-500" />
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Draft auto-saved</span>
          </motion.div>
        )}
      </AnimatePresence>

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
                    Close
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
