import { useState, useEffect, useMemo } from 'react';
import { Card, Button } from '../../components/ui/Common';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States';
import { safeFetch } from '../../lib/fetchUtils';
import { useAuth } from '../../hooks/useAuth';
import { Users, AlertTriangle, FileText, ArrowRight, Bell, TrendingUp, BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';

export function PMDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<any>({ students: [], alerts: [], reports: [], analytics: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
        console.log('[PM] Loading dashboard data...');
        const [dashData, reportsData, analyticsData] = await Promise.all([
          safeFetch('/api/pm/dashboard'),
          safeFetch('/api/pm/reports'),
          safeFetch('/api/pm/analytics')
        ]);
        
        console.log('[PM] Dashboard data received');
        setData({ ...dashData, reports: reportsData, analytics: analyticsData });
    } catch (e: any) {
        console.error('Failed to load PM dashboard', e);
        setError(e.message || 'Something went wrong while loading your dashboard.');
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const allClasses = useMemo(() => {
     const map = new Map();
     data.students.forEach((s: any) => {
        s.studentProfile?.classEnrollments?.forEach((ce: any) => {
           if (ce.class) map.set(ce.class.id, ce.class);
        });
     });
     return Array.from(map.values());
  }, [data.students]);

  const filteredStudents = useMemo(() => {
     if (selectedClassId === 'ALL') return data.students;
     return data.students.filter((s: any) => 
        s.studentProfile?.classEnrollments?.some((ce: any) => ce.class?.id === selectedClassId)
     );
  }, [data.students, selectedClassId]);

  if (loading) return <LoadingState message="Fetching PM insights..." className="min-h-[400px]" />;
  if (error) return <ErrorState message={error} onRetry={fetchData} className="min-h-[400px]" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">Program Manager</h1>
        <p className="text-gray-600 dark:text-gray-300 text-sm mt-1">Manage your active students and respond to critical alerts.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="p-6">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[#EFF6FF] text-[#2563EB] rounded-xl flex items-center justify-center">
                 <Users className="w-6 h-6" />
              </div>
              <div>
                 <p className="text-xs text-gray-600 dark:text-gray-300 uppercase tracking-widest font-bold">Students</p>
                 <p className="text-2xl font-black">{data.students.length}</p>
              </div>
           </div>
        </Card>
        
        <Card className="p-6">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[#FEF2F2] text-[#DC2626] rounded-xl flex items-center justify-center">
                 <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                 <p className="text-xs text-gray-600 dark:text-gray-300 uppercase tracking-widest font-bold">Alerts</p>
                 <p className="text-2xl font-black">{data.alerts.length}</p>
              </div>
           </div>
        </Card>

        <Card className="p-6">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-brand-orange-50 dark:bg-brand-orange-500/20 text-brand-orange-600 rounded-xl flex items-center justify-center">
                 <FileText className="w-6 h-6" />
              </div>
              <div>
                 <p className="text-xs text-gray-600 dark:text-gray-300 uppercase tracking-widest font-bold">Submitted</p>
                 <p className="text-2xl font-black">{data.reports.length}</p>
              </div>
           </div>
        </Card>

        <Card className="p-6">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[#F0FDF4] text-[#16A34A] rounded-xl flex items-center justify-center">
                 <FileText className="w-6 h-6" />
              </div>
              <div>
                 <p className="text-xs text-gray-600 dark:text-gray-300 uppercase tracking-widest font-bold">Reviewed</p>
                 <p className="text-2xl font-black">{data.reports.filter((r:any) => r.status === 'REVIEWED').length}</p>
              </div>
           </div>
        </Card>
      </div>

      {data.analytics && (
        <>
          <h2 className="text-xl font-bold border-b pb-4 mt-8 flex items-center gap-2">
             <TrendingUp className="w-6 h-6 text-[#12869e]" />
             Advanced Insights
          </h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
             <Card className="p-8">
                <h3 className="font-bold text-sm text-[#0A0A0A] dark:text-white border-b border-[#E5E7EB] dark:border-gray-800 pb-4 mb-6 flex flex-wrap items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-green-500" />
                    Performance Trends Over Time
                </h3>
                {data.analytics.performanceTrends && data.analytics.performanceTrends.length > 0 ? (
                   <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                         <LineChart data={data.analytics.performanceTrends}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="cycleName" />
                            <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} />
                            <RechartsTooltip />
                            <Legend />
                            <Line type="monotone" dataKey="energy" stroke="#E65C00" strokeWidth={2} />
                            <Line type="monotone" dataKey="mood" stroke="#8884d8" strokeWidth={2} />
                            <Line type="monotone" dataKey="attendance" stroke="#82ca9d" strokeWidth={2} />
                            <Line type="monotone" dataKey="confidence" stroke="#ffc658" strokeWidth={2} />
                         </LineChart>
                      </ResponsiveContainer>
                   </div>
                ) : (
                   <div className="py-20 text-center text-gray-300 text-xs italic">Insufficient data for performance trends</div>
                )}
             </Card>

             <Card className="p-8">
                <h3 className="font-bold text-sm text-[#0A0A0A] dark:text-white border-b border-[#E5E7EB] dark:border-gray-800 pb-4 mb-6 flex flex-wrap items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    Alert Types by Severity
                </h3>
                {data.analytics.alertSeverityDistribution && data.analytics.alertSeverityDistribution.length > 0 ? (
                   <div className="h-64 w-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                         <PieChart>
                            <Pie
                               data={data.analytics.alertSeverityDistribution}
                               dataKey="count"
                               nameKey="severity"
                               cx="50%"
                               cy="50%"
                               outerRadius={80}
                               fill="#8884d8"
                               label
                            >
                               {data.analytics.alertSeverityDistribution.map((entry: any, index: number) => {
                                  const colors = { LOW: '#10B981', MEDIUM: '#F59E0B', HIGH: '#EF4444', CRITICAL: '#991B1B' };
                                  return <Cell key={`cell-${index}`} fill={(colors as any)[entry.severity] || '#8884d8'} />;
                               })}
                            </Pie>
                            <RechartsTooltip />
                            <Legend />
                         </PieChart>
                      </ResponsiveContainer>
                   </div>
                ) : (
                   <div className="py-20 text-center text-gray-300 text-xs italic">No active alerts to display</div>
                )}
             </Card>

             <Card className="p-8 lg:col-span-2">
                <h3 className="font-bold text-sm text-[#0A0A0A] dark:text-white border-b border-[#E5E7EB] dark:border-gray-800 pb-4 mb-6 flex flex-wrap items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-blue-500" />
                    Student Engagement Heat Map by Class
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Average score based on ratings (4 = Exceeding, 3 = Meeting, 2 = Approaching, 1 = Beginning).</p>
                {data.analytics.heatMapData && data.analytics.heatMapData.length > 0 ? (
                   <div className="h-80 w-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                         <BarChart data={data.analytics.heatMapData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="className" tick={{fontSize: 10}} interval={0} angle={-45} textAnchor="end" height={80} />
                            <YAxis domain={[0, 4]} ticks={[1, 2, 3, 4]} />
                            <RechartsTooltip />
                            <Bar dataKey="score" fill="#12869e" radius={[4, 4, 0, 0]} />
                         </BarChart>
                      </ResponsiveContainer>
                   </div>
                ) : (
                   <div className="py-20 text-center text-gray-300 text-xs italic">No class rating data available</div>
                )}
             </Card>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="p-6">
           <div className="flex justify-between items-center border-b pb-4 mb-4">
              <h2 className="text-xl font-bold">Critical Alerts</h2>
              <Link to="/pm/alerts" className="text-xs text-brand-orange-600 font-bold hover:underline">View All</Link>
           </div>
           {data.alerts.length === 0 ? (
             <EmptyState 
               title="Clear Horizon" 
               message="No critical student alerts requiring your attention right now." 
               icon={Bell}
               className="py-12"
             />
           ) : (
             <div className="space-y-4">
               {data.alerts.map((a: any) => (
                 <div key={a.id} className="p-4 rounded-xl border border-red-200 bg-red-50 flex justify-between items-start">
                    <div>
                       <p className="font-bold text-red-700">{a.student.name}</p>
                       <p className="text-sm text-red-600">{a.description}</p>
                    </div>
                 </div>
               ))}
             </div>
           )}
        </Card>

        <Card className="p-6">
           <div className="flex justify-between items-center border-b pb-4 mb-4">
              <h2 className="text-xl font-bold">Recent Reports</h2>
              <Link to="/pm/reports" className="text-xs text-brand-orange-600 font-bold hover:underline">View All</Link>
           </div>
           <div className="space-y-3">
              {data.reports.slice(0, 5).map((r: any) => (
                <div key={r.id} className="p-4 border border-[#E5E7EB] dark:border-gray-800 rounded-xl bg-white dark:bg-gray-900 hover:border-[#D1D5DB] transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                   <div>
                      <p className="font-bold">{r.student?.name}</p>
                      <p className="text-xs text-gray-600 dark:text-gray-300">{new Date(r.submittedAt || r.createdAt).toLocaleDateString()} • {r.status}</p>
                   </div>
                   <Link to={`/pm/reports/${r.id}`}>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                   </Link>
                </div>
              ))}
              {data.reports.length === 0 && (
                <EmptyState 
                  title="No Reports" 
                  message="No student reports have been submitted for your cohorts yet." 
                  className="py-12"
                />
              )}
           </div>
        </Card>
         <Card className="p-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-4 mb-4 gap-4">
               <h2 className="text-xl font-bold">My Students</h2>
               {allClasses.length > 0 && (
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="h-9 px-3 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 rounded-xl text-sm outline-none focus:border-brand-orange-500"
                  >
                    <option value="ALL">All Classes</option>
                    {allClasses.map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
               )}
            </div>
            <div className="space-y-3">
               {filteredStudents.slice(0, 5).map((s: any) => (
                 <div key={s.id} className="p-4 border border-[#E5E7EB] dark:border-gray-800 rounded-xl bg-white dark:bg-gray-900 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div>
                       <p className="font-bold">{s.name}</p>
                       <p className="text-xs text-gray-600 dark:text-gray-300">
                         Pathway: {s.studentProfile?.pathway?.name || 'Unassigned'}
                       </p>
                    </div>
                 </div>
               ))}
               {filteredStudents.length === 0 && (
                 <EmptyState 
                   title="No Students" 
                   message={selectedClassId === 'ALL' ? "You have no assigned students." : "No students in this class."}
                 />
               )}
            </div>
         </Card>
      </div>
    </div>
  );
}
