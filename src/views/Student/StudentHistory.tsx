import { useState, useEffect, useMemo } from 'react';
import { Card, Button } from '../../components/ui/Common';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States';
import { safeFetch } from '../../lib/fetchUtils';
import { FileText, ArrowRight, Filter } from 'lucide-react';
import { Link } from 'react-router-dom';

export function StudentHistory() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Filter/Sort State
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUBMITTED' | 'REVIEWED'>('ALL');
  const [sortOrder, setSortOrder] = useState<'NEWEST' | 'OLDEST'>('NEWEST');

  const fetchReports = async () => {
    setLoading(true);
    setError(null);
    try {
        const data = await safeFetch('/api/student/reports');
        setReports(data.filter((r: any) => r.status === 'SUBMITTED' || r.status === 'REVIEWED'));
    } catch (e: any) {
        setError(e.message || 'Error occurred while loading history.');
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const filteredReports = useMemo(() => {
    let result = [...reports];
    
    // Status Filter
    if (statusFilter !== 'ALL') {
      result = result.filter(r => r.status === statusFilter);
    }
    
    // Sorting
    result.sort((a, b) => {
      const dateA = new Date(a.submittedAt || a.createdAt).getTime();
      const dateB = new Date(b.submittedAt || b.createdAt).getTime();
      return sortOrder === 'NEWEST' ? dateB - dateA : dateA - dateB;
    });
    
    return result;
  }, [reports, statusFilter, sortOrder]);

  if (loading) return <LoadingState message="Loading report history..." className="min-h-[400px]" />;
  if (error) return <ErrorState message={error} onRetry={fetchReports} className="min-h-[400px]" />;

  return (
    <div className="space-y-6">
       <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
          <div>
             <h1 className="text-2xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">My Reports</h1>
             <p className="text-gray-600 dark:text-gray-300 text-sm mt-1">View your previously submitted reports and feedback.</p>
          </div>
          
          <div className="flex gap-2">
             <select 
               className="text-xs border border-[#E5E7EB] dark:border-gray-800 rounded-lg px-2 py-1.5 focus:outline-none"
               value={statusFilter}
               onChange={(e) => setStatusFilter(e.target.value as any)}
             >
                <option value="ALL">All Statuses</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="REVIEWED">Reviewed</option>
             </select>
             <select 
               className="text-xs border border-[#E5E7EB] dark:border-gray-800 rounded-lg px-2 py-1.5 focus:outline-none"
               value={sortOrder}
               onChange={(e) => setSortOrder(e.target.value as any)}
             >
                <option value="NEWEST">Newest First</option>
                <option value="OLDEST">Oldest First</option>
             </select>
          </div>
       </div>
       
       <div className="space-y-4">
          {filteredReports.map((r: any) => (
            <Card key={r.id} className="p-5 flex flex-col md:flex-row md:justify-between md:items-center gap-4">
               <div>
                  <h3 className="font-bold text-[#0A0A0A] dark:text-white">{r.cycle?.name || 'Unknown Cycle'}</h3>
                  <div className="flex items-center gap-2 mt-1">
                      <p className="text-xs text-gray-600 dark:text-gray-300">Submitted on {new Date(r.submittedAt || r.createdAt).toLocaleDateString()}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest ${r.status === 'REVIEWED' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                         {r.status}
                      </span>
                  </div>
               </div>
               <div className="flex gap-2 w-full md:w-auto">
                 <Link to={`/student/reports/${r.id}`} className="w-full">
                    <Button variant="outline" size="sm" className="w-full md:w-auto text-xs px-4 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:bg-gray-800 border-[#E5E7EB] dark:border-gray-800">
                       View Details <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                 </Link>
               </div>
            </Card>
          ))}
          {filteredReports.length === 0 && (
            <EmptyState 
              title="No reports match your filter" 
              message="Try adjusting the filters or sorting options."
              icon={Filter}
              className="py-12"
            />
          )}
       </div>
    </div>
  );
}
