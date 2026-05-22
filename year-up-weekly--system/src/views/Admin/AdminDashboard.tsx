import { useState, useEffect } from 'react';
import { Card, Button } from '../../components/ui/Common';
import { LoadingState, ErrorState } from '../../components/ui/States';
import { safeFetch } from '../../lib/fetchUtils';
import { motion } from 'motion/react';
import { Users, FileText, Activity, Bell, Calendar, BookOpen, Target, Sparkles, AlertTriangle, TrendingUp, BarChart3, Bot, TerminalSquare, Zap, Monitor, Tablet, Smartphone } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell, BarChart, Bar, AreaChart, Area } from 'recharts';
import { useAuth } from '../../hooks/useAuth';
import { EchoTrackAiAgent } from './EchoTrackAiAgent';

export function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heatmapMode, setHeatmapMode] = useState<'engagement' | 'academic'>('engagement');
  
  const { user } = useAuth();
  
  const isKauan = user?.name?.toLowerCase().includes('kauan') || user?.email?.toLowerCase().includes('kauan');

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
        console.log('[Admin] Fetching Global Analytics...');
        const json = await safeFetch('/api/admin/analytics');
        console.log('[Admin] Analytics loaded');
        setData(json);
    } catch (e: any) {
        console.error('Failed to load admin analytics', e);
        setError(e.message || 'Something went wrong while loading analytics.');
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) return <LoadingState message="Aggregating global analytics..." className="min-h-[400px]" />;
  if (error) return <ErrorState message={error} onRetry={fetchData} className="min-h-[400px]" />;
  if (!data) return null;
  
  return (
    <div className="space-y-6 pb-24 mx-auto w-full pt-4 max-w-[1600px]">
      {/* Top Row: Welcome + Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        <Card className="p-6 lg:col-span-5 xl:col-span-4 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col justify-center min-h-[140px]">
           <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">Welcome, {user?.name || 'Admin'}</h1>
           <div className="mt-3 flex items-center gap-2 text-xs font-bold text-orange-600 bg-orange-50 w-fit px-3 py-1.5 rounded-lg border border-orange-100">
              <BookOpen className="w-4 h-4" />
              <span>Root Access</span>
           </div>
        </Card>
        
        <Card className="p-2 lg:col-span-7 xl:col-span-8 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] min-h-[140px]">
          <div className="flex flex-col sm:flex-row h-full">
             <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6 border-b sm:border-b-0 sm:border-r border-gray-100 dark:border-gray-800 group hover:bg-gray-50 dark:bg-gray-800 transition-colors sm:rounded-l-3xl">
                 <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 font-bold mb-2 text-xs sm:text-sm">
                     <div className="w-6 h-6 rounded-md bg-orange-100 flex items-center justify-center text-orange-600"><Users className="w-3 h-3" /></div>
                     Active Students
                 </div>
                 <p className="text-2xl sm:text-4xl font-black text-gray-900 dark:text-white">{data.totalActiveUsers || 0}</p>
             </div>
             <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6 border-b sm:border-b-0 sm:border-r border-gray-100 dark:border-gray-800 group hover:bg-gray-50 dark:bg-gray-800 transition-colors">
                 <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 font-bold mb-2 text-xs sm:text-sm">
                     <div className="w-6 h-6 rounded-md bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300"><FileText className="w-3 h-3" /></div>
                     Submissions
                 </div>
                 <p className="text-2xl sm:text-4xl font-black text-gray-900 dark:text-white">{data.submittedReportsThisCycle || 0}</p>
             </div>
             <div className="flex-1 flex flex-col justify-center items-center p-4 sm:p-6 group hover:bg-gray-50 dark:bg-gray-800 transition-colors sm:rounded-r-3xl">
                 <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 font-bold mb-2 text-xs sm:text-sm">
                     <div className="w-6 h-6 rounded-md bg-green-100 flex items-center justify-center text-green-600"><BookOpen className="w-3 h-3" /></div>
                     Mapped Classes
                 </div>
                 <p className="text-2xl sm:text-4xl font-black text-gray-900 dark:text-white">{data.totalClasses || 0}</p>
             </div>
          </div>
        </Card>
      </div>

      {isKauan && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
           <EchoTrackAiAgent user={user} />
        </motion.div>
      )}

      {/* Middle Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
         {/* Graphics of performance */}
         <Card className="p-6 md:p-8 xl:col-span-8 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] h-[400px] flex flex-col">
            <h2 className="text-lg md:text-xl font-black text-gray-900 dark:text-white tracking-tight mb-6">Graphics of performance</h2>
            <div className="flex flex-col md:flex-row gap-8 flex-1 w-full min-h-0">
               {/* Area chart */}
               <div className="flex-1 flex flex-col min-w-0">
                  <p className="text-center text-gray-500 dark:text-gray-400 font-medium text-xs md:text-sm mb-4">Submission Volume Trend</p>
                  <div className="flex-1 w-full min-h-0">
                     <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.submissionTrend || []}>
                            <defs>
                              <linearGradient id="colorSub" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#E65C00" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#E65C00" stopOpacity={0.1}/>
                              </linearGradient>
                            </defs>
                            <XAxis dataKey="date" hide />
                            <YAxis hide />
                            <RechartsTooltip />
                            <Area type="monotone" dataKey="count" stroke="#E65C00" fillOpacity={1} fill="url(#colorSub)" strokeWidth={2} />
                        </AreaChart>
                     </ResponsiveContainer>
                  </div>
               </div>
               
               {/* Bar chart */}
               <div className="flex-1 flex flex-col min-w-0">
                  <p className="text-center text-gray-500 dark:text-gray-400 font-medium text-xs md:text-sm mb-4">Class Performance Distribution</p>
                  <div className="flex-1 w-full min-h-0">
                     <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={Object.entries(data.classPerformance?.overall || {}).map(([k,v]) => ({name: k.replace('_', ' ').slice(0,5), value: v}))}>
                           <XAxis dataKey="name" tick={{fontSize: 10, fill: '#6B7280', fontWeight: 'bold'}} interval={0} axisLine={false} tickLine={false} />
                           <YAxis hide />
                           <RechartsTooltip cursor={{fill: '#f3f4f6'}} />
                           <Bar dataKey="value" fill="#E65C00" radius={[4, 4, 0, 0]} maxBarSize={30} />
                        </BarChart>
                     </ResponsiveContainer>
                  </div>
               </div>
            </div>
         </Card>

         {/* Calendar block */}
         <Card className="p-6 md:p-8 xl:col-span-4 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] h-[400px] flex flex-col text-sm">
            <div className="bg-[#f9fafb] rounded-2xl p-4 md:p-6 shadow-[inset_0_2px_4px_rgba(0,0,0,0.02)] mb-6 flex-1 flex flex-col min-h-[220px]">
               <div className="flex items-center justify-center mb-4">
                  <div className="flex gap-1.5 justify-center pb-3">
                      {[1,2,3,4,5,6,7,8].map(i => <div key={i} className="w-1.5 h-1.5 rounded-full bg-gray-300"></div>)}
                  </div>
               </div>
               <h3 className="text-center font-black text-gray-900 dark:text-white mb-4 text-base">{new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}</h3>
               <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-black text-gray-400 dark:text-gray-500 dark:text-gray-500 mb-2">
                  <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
               </div>
               <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-gray-700 dark:text-gray-300 flex-1 content-start">
                  <div className="py-1 text-gray-300">29</div>
                  <div className="py-1 text-gray-300">30</div>
                  <div className="py-1">1</div>
                  <div className="py-1">2</div>
                  <div className="py-1 text-orange-600 font-bold bg-orange-100 rounded-full ring-1 ring-orange-200 shadow-sm flex justify-center items-center">3</div>
                  <div className="py-1">4</div>
                  <div className="py-1">5</div>
                  <div className="py-1">6</div><div className="py-1">7</div><div className="py-1">8</div><div className="py-1">9</div><div className="py-1">10</div><div className="py-1">11</div><div className="py-1">12</div>
                  <div className="py-1">13</div><div className="py-1">14</div><div className="py-1 shadow-[0_0_0_2px_#FF7A00] rounded-full font-bold flex justify-center items-center text-orange-600 bg-white dark:bg-gray-900">15</div><div className="py-1">16</div><div className="py-1">17</div><div className="py-1">18</div><div className="py-1">19</div>
               </div>
            </div>
            
            <div className="mt-auto">
               <h3 className="font-black text-gray-900 dark:text-white text-base">Next 5 events</h3>
               <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 font-medium truncate">
                  Meeting; System Check
               </div>
            </div>
         </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 w-full">
         {/* Summary */}
         <Card className="p-6 md:p-8 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[200px]">
            <div>
               <h3 className="text-lg font-black text-gray-900 dark:text-white mb-6 tracking-tight">Cycle record summary</h3>
               <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300 font-medium mb-4">
                   <span className="px-3 py-1.5 bg-brand-orange-500 text-white rounded-xl font-bold text-xs leading-none shadow-sm">Status</span>
                   <span>Status: <span className="text-green-600 font-bold ml-1">Active</span></span>
               </div>
               <p className="text-gray-500 dark:text-gray-400 text-xs mt-4">Metrics update periodically based on system usage</p>
            </div>
            <div className="mt-6">
               <Button className="w-full bg-brand-orange-500 text-white hover:bg-brand-orange-600 hover:shadow-md transition-all border-none font-bold text-sm px-6 py-2.5 rounded-xl">View Details</Button>
            </div>
         </Card>

         {/* Tickets */}
         <Card className="p-6 md:p-8 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col min-h-[200px]">
            <h3 className="text-lg font-black text-gray-900 dark:text-white mb-6 tracking-tight">system alerts</h3>
            <div className="space-y-4 flex-1">
               <div className="flex justify-between items-center text-xs sm:text-sm">
                   <span className="text-gray-500 dark:text-gray-400 font-medium w-16 shrink-0">ID-001</span>
                   <span className="text-gray-900 dark:text-white font-bold flex-1 truncate px-2">Submissions Processing</span>
                   <div className="flex items-center gap-2 shrink-0">
                       <span className="text-gray-500 dark:text-gray-400 text-[10px] sm:text-xs">Open</span>
                       <div className="w-2 h-2 rounded-full bg-orange-400 shadow-sm border border-orange-200"></div>
                   </div>
               </div>
               <div className="flex justify-between items-center text-xs sm:text-sm">
                   <span className="text-gray-500 dark:text-gray-400 font-medium w-16 shrink-0">ID-002</span>
                   <span className="text-gray-900 dark:text-white font-bold flex-1 truncate px-2">Missing Records</span>
                   <div className="flex items-center gap-2 shrink-0">
                       <span className="text-gray-400 dark:text-gray-500 dark:text-gray-500 text-[10px] sm:text-xs text-orange-500 font-bold italic">Critical</span>
                       <div className="w-2 h-2 rounded-full bg-red-500 shadow-sm border border-red-300"></div>
                   </div>
               </div>
               <div className="flex justify-between items-center text-xs sm:text-sm mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                   <span className="text-gray-900 dark:text-white font-bold flex-1">Alerts Resolved</span>
                   <div className="flex items-center gap-2 shrink-0">
                       <span className="text-gray-600 dark:text-gray-300 text-[10px] sm:text-xs font-bold">75% Complete</span>
                       <div className="w-2 h-2 rounded-full bg-red-600 shadow-sm border border-red-400"></div>
                   </div>
               </div>
            </div>
         </Card>

         {/* Classes */}
         <Card className="p-6 md:p-8 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col md:col-span-2 xl:col-span-1 min-h-[200px]">
            <h3 className="text-lg font-black text-gray-900 dark:text-white mb-6 tracking-tight">Active Classes</h3>
            <div className="space-y-5 flex-1 flex flex-col justify-center items-center text-gray-400 dark:text-gray-500 dark:text-gray-500 text-xs italic">
               No active classes available.
            </div>
         </Card>
      </div>

      <Card className="p-6 md:p-8 rounded-3xl bg-white dark:bg-gray-900 border-none shadow-[0_2px_10px_rgba(0,0,0,0.04)] mt-6">
         <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 border-b border-gray-100 dark:border-gray-800 pb-4">
             <div>
                <h3 className="text-lg md:text-xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-blue-500" />
                    Student Engagement Heat Map by Class
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Average score (4 = Exceeding, 3 = Meeting, 2 = Approaching, 1 = Beginning).</p>
             </div>
             <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
                 <button 
                     onClick={() => setHeatmapMode('engagement')}
                     className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${heatmapMode === 'engagement' ? 'bg-white dark:bg-gray-900 shadow text-blue-600' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:text-white'}`}
                 >
                     Engagement Score
                 </button>
                 <button 
                     onClick={() => setHeatmapMode('academic')}
                     className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${heatmapMode === 'academic' ? 'bg-white dark:bg-gray-900 shadow text-blue-600' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:text-white'}`}
                 >
                     Academic Score
                 </button>
             </div>
         </div>
         {data.heatMapData && data.heatMapData.length > 0 ? (
            <div className="h-[300px] w-full flex items-center justify-center">
               <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.heatMapData}>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} />
                     <XAxis dataKey="className" tick={{fontSize: 10, fill: '#6B7280', fontWeight: 'bold'}} interval={0} axisLine={false} tickLine={false} />
                     <YAxis domain={[0, 4]} ticks={[1, 2, 3, 4]} axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#6B7280'}} />
                     <RechartsTooltip cursor={{fill: '#f3f4f6'}} />
                     <Bar dataKey={heatmapMode === 'engagement' ? "score" : "academicScore"} fill="#12869e" radius={[4, 4, 0, 0]} maxBarSize={40}>
                         {
                           data.heatMapData.map((entry: any, index: number) => (
                             <Cell key={`cell-${index}`} fill={heatmapMode === 'engagement' ? '#12869e' : '#E65C00'} />
                           ))
                         }
                     </Bar>
                  </BarChart>
               </ResponsiveContainer>
            </div>
         ) : (
            <div className="py-20 text-center text-gray-300 text-xs italic font-medium bg-gray-50 dark:bg-gray-800 rounded-2xl">No class rating data available</div>
         )}
      </Card>
      
    </div>
  );
}
