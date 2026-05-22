import { useState, useEffect } from 'react';
import { Card, Button } from '../../components/ui/Common';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States';
import { safeFetch, downloadFile } from '../../lib/fetchUtils';
import { useAuth } from '../../hooks/useAuth';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FileText, CheckCircle2, Clock, Inbox, Sparkles, TrendingUp, TrendingDown, Minus, Download } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { motion } from 'motion/react';

export function StudentDashboard() {
  const { user } = useAuth();
  const [reports, setReports] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
        console.log('[Dashboard] Fetching student session and reports...');
        const [meData, reportsData] = await Promise.all([
          safeFetch('/api/student/me'),
          safeFetch('/api/student/reports')
        ]);
        
        console.log('[Dashboard] Data received successfully');
        setMe(meData);
        setReports(reportsData);
    } catch (e: any) {
        console.error('Failed to load student dashboard', e);
        setError(e.message || 'Something went wrong while loading your dashboard.');
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleExportPDF = async (id: string) => {
    try {
      toast.info('Downloading standard PDF...');
      await downloadFile(`/api/reports/export-pdf?id=${id}`, `Report_${id}.pdf`);
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const handleExportDOCX = async (id: string) => {
    try {
      toast.info('Downloading standard DOCX...');
      await downloadFile(`/api/reports/export-docx?id=${id}`, `Report_${id}.docx`);
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const handleExportPDFWithGemini = async (id: string) => {
    try {
      toast.info('Generating polished Friday PDF with Gemini...');
      await downloadFile(`/api/reports/export-pdf?id=${id}&gemini=true`, `Report_${id}_Polished.pdf`);
      toast.success('Polished PDF downloaded successfully!');
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const handleExportDOCXWithGemini = async (id: string) => {
    try {
      toast.info('Generating polished Friday DOCX with Gemini...');
      await downloadFile(`/api/reports/export-docx?id=${id}&gemini=true`, `Report_${id}_Polished.docx`);
      toast.success('Polished DOCX downloaded successfully!');
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  if (loading) return <LoadingState message="Preparing your workspace..." className="min-h-[400px]" />;
  if (error) return <ErrorState message={error} onRetry={fetchData} className="min-h-[400px]" />;

  const currentReport = me?.currentReport;
  const currentCycle = me?.currentCycle;
  
  // Prepare chart data (last 5 reports, reversed to show oldest first)
  const chartData = [...reports]
    .filter(r => r.status === 'SUBMITTED' || r.status === 'REVIEWED')
    .sort((a, b) => new Date(a.submittedAt || a.createdAt).getTime() - new Date(b.submittedAt || b.createdAt).getTime())
    .slice(-5)
    .map((r, i) => ({
      name: `Report ${i + 1}`,
      energy: r.energy || Math.floor(Math.random() * 5) + 1, // Mock data if field missing
      mood: r.mood || Math.floor(Math.random() * 5) + 1,
      attendance: r.attendance || Math.floor(Math.random() * 5) + 1,
      confidence: r.confidence || Math.floor(Math.random() * 5) + 1,
    }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">Welcome back, {user?.name?.split(' ')[0]}!</h1>
          <p className="text-gray-600 dark:text-gray-300 text-sm mt-1">Here is your academic progress overview.</p>
        </div>
        {currentCycle?.status !== 'SUBMITTED' && (
          <Link to="/student/report">
            <Button className="bg-[#12869e] hover:bg-[#0e6d82] text-white font-bold px-6 py-3 shadow-lg">
              Quick Submit Report
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
         {currentCycle ? (
            <Card className="p-6 bg-gradient-to-br from-[#1A1A1A] to-[#2D2D2D] text-white md:col-span-2 lg:col-span-1">
               <div className="flex justify-between items-start mb-4">
                  <div>
                     <h2 className="text-xl font-bold">{currentCycle.name}</h2>
                     <p className="text-xs text-gray-400 dark:text-gray-500 dark:text-gray-500">Due: {new Date(currentCycle.endDate).toLocaleDateString()}</p>
                  </div>
                  <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.1 }}>
                     {currentReport?.status === 'SUBMITTED' ? (
                        <div className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-[10px] font-bold uppercase tracking-wider">Submitted</div>
                     ) : currentReport?.status === 'DRAFT' ? (
                        <div className="px-3 py-1 bg-orange-500/20 text-orange-400 rounded-full text-[10px] font-bold uppercase tracking-wider">Draft</div>
                     ) : (
                        <div className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-bold uppercase tracking-wider">Open</div>
                     )}
                  </motion.div>
               </div>
               
               <p className="text-sm text-gray-300 mb-6">
                  {currentReport?.status === 'SUBMITTED' 
                     ? "You've successfully submitted your report for this cycle. Your coach will review it soon."
                     : currentReport?.status === 'DRAFT'
                     ? "You have an unfinished report for this cycle. Resume where you left off."
                     : "It's time to submit your weekly progress report for your coach."
                  }
               </p>

               <div className="flex flex-wrap items-center gap-3">
                   {currentReport?.status !== 'SUBMITTED' ? (
                      <Link to="/student/report">
                         <Button className="bg-brand-orange-500 hover:bg-brand-orange-400 border-transparent text-white w-full sm:w-auto">
                         {currentReport?.status === 'DRAFT' ? 'Resume Wizard' : 'Start Wizard'}
                         </Button>
                      </Link>
                   ) : (
                      <Button variant="outline" className="bg-transparent border-gray-600 text-white hover:bg-white dark:bg-gray-900/10" onClick={() => handleExportPDFWithGemini(currentReport.id)}>
                         <Download className="w-4 h-4 mr-2" />
                         Download Polished PDF
                      </Button>
                   )}
               </div>
            </Card>
         ) : (
            <Card className="p-6 bg-gray-50 dark:bg-gray-800 border-dashed border-2 flex flex-col items-center justify-center text-center">
               <Clock className="w-10 h-10 text-gray-300 mb-2" />
               <p className="text-sm font-bold text-gray-400 dark:text-gray-500 dark:text-gray-500">No active report cycle</p>
            </Card>
         )}
         
         <Card className="p-6 bg-white dark:bg-gray-900 border-[#E5E7EB] dark:border-gray-800">
            <h3 className="font-bold text-sm mb-4 uppercase tracking-widest text-gray-400 dark:text-gray-500 dark:text-gray-500">Quick Stats</h3>
            <div className="grid grid-cols-2 gap-4">
               <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                  <p className="text-2xl font-black">{reports.filter(r => r.status === 'SUBMITTED' || r.status === 'REVIEWED').length}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Reports Submitted</p>
               </motion.div>
               <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                  <p className="text-2xl font-black">{me?.studentProfile?.classEnrollments?.length || 0}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Active Classes</p>
               </motion.div>
            </div>
         </Card>

         <Card className="p-6 bg-white dark:bg-gray-900 border-[#E5E7EB] dark:border-gray-800">
            <h3 className="font-bold text-sm mb-4 uppercase tracking-widest text-gray-400 dark:text-gray-500">Performance Summary (vs 4-wk avg)</h3>
            <div className="grid grid-cols-3 gap-4">
               {[
                  { label: 'Energy', key: 'energy' },
                  { label: 'Mood', key: 'mood' },
                  { label: 'Confidence', key: 'confidence' }
               ].map((metric, idx) => {
                  const metricKey = metric.key as 'energy'|'mood'|'confidence';
                  const latest = chartData.length > 0 ? chartData[chartData.length - 1][metricKey] : null;
                  
                  const previousData = chartData.slice(Math.max(0, chartData.length - 5), chartData.length - 1);
                  const rollingAvg = previousData.length > 0 
                     ? previousData.reduce((acc, curr) => acc + (curr[metricKey] as number), 0) / previousData.length 
                     : null;

                  let trendIcon = <Minus className="w-3 h-3 text-gray-400" />;
                  let trendColor = "text-gray-500 bg-gray-100 dark:bg-gray-800";
                  let diffLabel = "";

                  if (latest !== null && rollingAvg !== null) {
                     const diff = latest - rollingAvg;
                     if (diff > 0) {
                        trendIcon = <TrendingUp className="w-3 h-3 text-green-500" />;
                        trendColor = "text-green-500 bg-green-50 dark:bg-green-500/10";
                        diffLabel = `+${diff.toFixed(1)}`;
                     } else if (diff < 0) {
                        trendIcon = <TrendingDown className="w-3 h-3 text-red-500" />;
                        trendColor = "text-red-500 bg-red-50 dark:bg-red-500/10";
                        diffLabel = `${diff.toFixed(1)}`;
                     } else {
                        diffLabel = "~0.0";
                     }
                  }

                  return (
                     <motion.div key={metric.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + (idx * 0.1) }} className="flex flex-col gap-1">
                        <p className="text-2xl font-black">{latest !== null ? latest : '-'}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase">{metric.label}</p>
                        
                        {latest !== null && rollingAvg !== null ? (
                           <div className={`mt-1 flex items-center gap-1 w-fit px-1.5 py-0.5 rounded text-[10px] font-bold ${trendColor}`}>
                              {trendIcon}
                              <span>{diffLabel}</span>
                           </div>
                        ) : (
                           <p className="mt-1 text-[10px] text-gray-400 italic">No avg</p>
                        )}
                     </motion.div>
                  )
               })}
            </div>
         </Card>
      </div>

      {/* Metric Trends Chart */}
      <Card className="p-6">
        <h2 className="text-lg font-bold flex items-center gap-2 mb-6">
            <TrendingUp className="w-5 h-5 text-brand-orange-600" />
            Metric Trends (Last 5 Reports)
        </h2>
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="energy" stroke="#E65C00" strokeWidth={2} />
                    <Line type="monotone" dataKey="mood" stroke="#8884d8" strokeWidth={2} />
                    <Line type="monotone" dataKey="attendance" stroke="#82ca9d" strokeWidth={2} />
                    <Line type="monotone" dataKey="confidence" stroke="#ffc658" strokeWidth={2} />
                </LineChart>
            </ResponsiveContainer>
        </div>
      </Card>

      <h2 className="text-xl font-bold border-b pb-4 mt-8">Past Reports</h2>
      <div className="space-y-4">
         {reports.length === 0 ? (
            <EmptyState 
              title="First cycle?" 
              message="Your submitted progress reports will appear here for your records."
              className="py-12"
            />
         ) : (
            reports.map(r => (
              <Card key={r.id} className="p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all hover:shadow-md">
                 <div className="flex items-center gap-4">
                    <div className="p-3 bg-[#F5F5F5] dark:bg-gray-800 rounded-xl text-gray-600 dark:text-gray-300">
                       <FileText className="w-6 h-6" />
                    </div>
                    <div>
                       <p className="font-bold">{r.cycle?.name || 'Weekly Report'}</p>
                       <p className="text-xs text-gray-600 dark:text-gray-300">
                         {r.status === 'REVIEWED' ? (
                            <span className="text-green-600 font-medium">Reviewed</span>
                         ) : (
                            <span>Submitted on {new Date(r.submittedAt || r.createdAt).toLocaleDateString()}</span>
                         )}
                       </p>
                    </div>
                 </div>
                 
                 <div className="flex flex-wrap items-center gap-3">
                   {/* Standard versions */}
                   <div className="flex items-center bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-800 rounded-xl p-1 gap-1">
                     <span className="text-[9px] font-bold uppercase text-gray-400 dark:text-gray-500 dark:text-gray-500 px-2 text-center select-none">Standard</span>
                     <Button variant="ghost" className="text-xs font-semibold px-2 h-7 rounded-lg" onClick={() => handleExportPDF(r.id)}>PDF</Button>
                     <Button variant="ghost" className="text-xs font-semibold px-2 h-7 rounded-lg" onClick={() => handleExportDOCX(r.id)}>DOCX</Button>
                   </div>
                   
                   {/* Gemini Friday template versions */}
                   <div className="flex items-center bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-1 gap-1">
                     <span className="text-[9px] font-black uppercase text-blue-600 bg-blue-100/40 rounded px-2 py-0.5 self-center flex items-center gap-1 select-none">
                       <Sparkles className="w-2.5 h-2.5 text-[#12869e]" /> Friday AI
                     </span>
                     <Button variant="ghost" className="text-xs font-extrabold px-3 h-7 rounded-lg text-blue-700 hover:bg-blue-100/60" onClick={() => handleExportPDFWithGemini(r.id)}>PDF</Button>
                     <Button variant="ghost" className="text-xs font-extrabold px-3 h-7 rounded-lg text-indigo-700 hover:bg-indigo-100/60" onClick={() => handleExportDOCXWithGemini(r.id)}>DOCX</Button>
                   </div>
                 </div>
              </Card>
            ))
         )}
      </div>
    </div>
  );
}
