import { useState, useEffect } from 'react';
import { Card, Button } from '../../components/ui/Common';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States';
import { safeFetch, downloadFile, fetchBlob } from '../../lib/fetchUtils';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { FileSearch, Download, Archive } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export function AllReports() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<string>('ALL');
  const [sortField, setSortField] = useState<'date' | 'name'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReports, setSelectedReports] = useState<Set<string>>(new Set());
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [isBulkExporting, setIsBulkExporting] = useState(false);

  const fetchReports = async () => {
    setLoading(true);
    setError(null);
    try {
        console.log('[Admin] Fetching all reports...');
        const data = await safeFetch('/api/admin/reports');
        console.log('[Admin] Reports loaded');
        setReports(data);
    } catch (e: any) {
        console.error('Failed to load reports', e);
        setError(e.message || 'Error occurred while loading reports.');
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleReview = async (id: string, currentStatus: string) => {
     if (currentStatus === 'REVIEWED') return;
     try {
       await safeFetch(`/api/reports/${id}/review`, { method: 'PATCH' });
       toast.success('Marked as reviewed');
       // Refresh list silently
       const data = await safeFetch('/api/admin/reports');
       setReports(data);
     } catch(e: any) {
       toast.error(e.message || 'Error updating status');
     }
  };

  const handleBulkReview = async () => {
     if (selectedReports.size === 0) return;
     
     setIsBulkLoading(true);
     try {
       for (const id of selectedReports) {
          const report = reports.find(r => r.id === id);
          if (report && report.status !== 'REVIEWED') {
             await safeFetch(`/api/reports/${id}/review`, { method: 'PATCH' });
          }
       }
       toast.success(`Marked ${selectedReports.size} reports as reviewed`);
       setSelectedReports(new Set());
       // Refresh list
       const data = await safeFetch('/api/admin/reports');
       setReports(data);
     } catch (e: any) {
       toast.error(e.message || 'Error executing bulk review');
     } finally {
       setIsBulkLoading(false);
     }
  };

  const handleBatchExportPDF = async () => {
    if (selectedReports.size === 0) return;
    
    setIsBulkExporting(true);
    const toastId = toast.loading(`Exporting ${selectedReports.size} PDFs...`);
    
    try {
      const zip = new JSZip();
      
      for (const id of selectedReports) {
        const report = reports.find(r => r.id === id);
        if (report) {
          try {
            const blob = await fetchBlob(`/api/reports/export-pdf?id=${id}`);
            const filename = `${report.student?.name?.replace(/[^a-z0-9]/gi, '_') || 'Student'}_Report_${new Date(report.submittedAt || report.createdAt).toLocaleDateString().replace(/\//g, '-')}.pdf`;
            zip.file(filename, blob);
          } catch (e) {
            console.error(`Failed to fetch PDF for report ${id}`, e);
          }
        }
      }
      
      const content = await zip.generateAsync({ type: 'blob' });
      saveAs(content, `Batch_Export_Reports_${new Date().toLocaleDateString().replace(/\//g, '-')}.zip`);
      toast.success('Batch export successful!', { id: toastId });
    } catch (e: any) {
      toast.error(e.message || 'Batch export failed', { id: toastId });
    } finally {
      setIsBulkExporting(false);
    }
  };

  const handleExportPDF = async (id: string) => {
    try {
      await downloadFile(`/api/reports/export-pdf?id=${id}`, `Report_${id}.pdf`);
    } catch (e: any) {
      toast.error(e.message || 'Export failed');
    }
  };

  const handleExportCSV = () => {
     if (reports.length === 0) {
        toast.error('No reports to export');
        return;
     }
     
     // basic csv generation
     const headers = ['Report ID', 'Student Name', 'Status', 'Submitted At', 'CycleName'];
     const rows = reports.map(r => {
        return [
           r.id,
           r.student?.name || 'N/A',
           r.status || 'N/A',
           new Date(r.submittedAt || r.createdAt).toISOString(),
           r.cycle?.name || 'N/A'
        ].map(v => `"${v}"`).join(',');
     });
     
     const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
     const encodedUri = encodeURI(csvContent);
     const link = document.createElement("a");
     link.setAttribute("href", encodedUri);
     link.setAttribute("download", "all_reports_export.csv");
     document.body.appendChild(link);
     link.click();
     document.body.removeChild(link);
  };

  if (loading) return <LoadingState message="Loading global reports..." className="min-h-[400px]" />;
  if (error) return <ErrorState message={error} onRetry={fetchReports} className="min-h-[400px]" />;

  const getSortedReports = () => {
    let filtered = filterMode === 'ALL' ? reports : reports.filter(r => r.status === filterMode);
    
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(r => r.student?.name?.toLowerCase().includes(q));
    }
    
    return filtered.sort((a, b) => {
      if (sortField === 'name') {
        const nameA = a.student?.name || '';
        const nameB = b.student?.name || '';
        return sortOrder === 'asc' ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      } else {
        const dateA = new Date(a.createdAt || a.submittedAt || 0).getTime();
        const dateB = new Date(b.createdAt || b.submittedAt || 0).getTime();
        return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
      }
    });
  };

  const visibleReports = getSortedReports();

  return (
    <div className="space-y-6">
       <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 border-b border-gray-100 dark:border-gray-800 pb-4">
         <div>
            <h1 className="text-2xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">All Reports</h1>
            <p className="text-gray-600 dark:text-gray-300 text-xs uppercase tracking-widest mt-1">Cross-Pathways Repository</p>
         </div>
         <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV} className="text-xs h-9 bg-white dark:bg-gray-900 shadow-sm border-gray-200 dark:border-gray-700">
                <Download className="w-3.5 h-3.5 mr-2" />
                Download CSV
            </Button>
         </div>
       </div>

       <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 pt-2">
         <div className="flex flex-col xl:flex-row gap-4 items-start xl:items-center w-full justify-between">
             <div className="relative w-full sm:w-auto">
                <input 
                  type="text" 
                  placeholder="Search student..." 
                  className="pl-8 pr-3 py-1.5 text-xs font-bold bg-[#F5F5F5] dark:bg-gray-800 border-none rounded-lg focus:ring-2 focus:ring-brand-orange-500 outline-none w-full sm:w-auto"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
                <FileSearch className="w-3.5 h-3.5 text-gray-600 dark:text-gray-300 absolute left-2.5 top-1/2 -translate-y-1/2" />
             </div>
             <div className="flex gap-2 items-center bg-[#F5F5F5] dark:bg-gray-800 p-1 rounded-lg">
                <span className="text-xs font-bold text-gray-600 dark:text-gray-300 px-2">Sort by:</span>
                <select 
                   className="text-xs font-bold bg-transparent border-none focus:ring-0 cursor-pointer"
                   value={sortField}
                   onChange={e => setSortField(e.target.value as 'name' | 'date')}
                >
                   <option value="date">Date</option>
                   <option value="name">Name</option>
                </select>
                <button 
                   onClick={() => setSortOrder(o => o === 'asc' ? 'desc' : 'asc')} 
                   className="text-xs px-2 py-1 bg-white dark:bg-gray-900 rounded shadow text-[#0A0A0A] dark:text-white font-bold"
                >
                   {sortOrder === 'asc' ? '↑ Asc' : '↓ Desc'}
                </button>
             </div>
             <div className="flex flex-wrap gap-2 w-full sm:w-auto bg-[#F5F5F5] dark:bg-gray-800 p-1 rounded-lg">
                <button onClick={() => setFilterMode('ALL')} className={`px-4 py-2 text-xs font-bold rounded-md transition-all ${filterMode === 'ALL' ? 'bg-white dark:bg-gray-900 shadow text-[#0A0A0A] dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>All</button>
                <button onClick={() => setFilterMode('DRAFT')} className={`px-4 py-2 text-xs font-bold rounded-md transition-all ${filterMode === 'DRAFT' ? 'bg-white dark:bg-gray-900 shadow text-[#0A0A0A] dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>Drafts</button>
                <button onClick={() => setFilterMode('SUBMITTED')} className={`px-4 py-2 text-xs font-bold rounded-md transition-all ${filterMode === 'SUBMITTED' ? 'bg-white dark:bg-gray-900 shadow text-[#0A0A0A] dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>Needs Review</button>
                <button onClick={() => setFilterMode('REVIEWED')} className={`px-4 py-2 text-xs font-bold rounded-md transition-all ${filterMode === 'REVIEWED' ? 'bg-white dark:bg-gray-900 shadow text-[#0A0A0A] dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>Reviewed</button>
             </div>
         </div>
       </div>

       {visibleReports.length > 0 && (
         <div className="flex items-center justify-between bg-white dark:bg-gray-900 p-3 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center gap-3">
               <input 
                 type="checkbox" 
                 className="w-4 h-4 rounded border-gray-300 dark:border-gray-700 text-brand-orange-500 focus:ring-brand-orange-500"
                 checked={selectedReports.size === visibleReports.length && visibleReports.length > 0}
                 onChange={e => {
                    if (e.target.checked) {
                       setSelectedReports(new Set(visibleReports.map(r => r.id)));
                    } else {
                       setSelectedReports(new Set());
                    }
                 }}
               />
               <span className="text-sm font-bold text-gray-700 dark:text-gray-300">{selectedReports.size} selected</span>
            </div>
            {selectedReports.size > 0 && (
               <div className="flex gap-2">
                 <Button 
                   onClick={handleBulkReview} 
                   disabled={isBulkLoading}
                   className="bg-brand-orange-500 hover:bg-brand-orange-600 text-white text-xs h-8 px-4 border-none shadow-sm"
                 >
                   {isBulkLoading ? 'Processing...' : 'Mark as Reviewed'}
                 </Button>
                 <Button 
                   onClick={handleBatchExportPDF} 
                   disabled={isBulkExporting}
                   variant="outline"
                   className="text-xs h-8 px-4 shadow-sm flex items-center gap-2"
                 >
                   <Archive className="w-3.5 h-3.5" />
                   {isBulkExporting ? 'Zipping...' : 'Batch Export PDFs'}
                 </Button>
               </div>
            )}
         </div>
       )}
       
       <div className="space-y-4">
          {visibleReports.map((r: any) => (
            <Card key={r.id} className={`p-5 flex flex-col md:flex-row md:justify-between md:items-center gap-4 transition-all ${selectedReports.has(r.id) ? 'ring-2 ring-brand-orange-500 bg-orange-50/10' : ''}`}>
               <div className="flex items-start gap-4">
                  <div className="mt-1">
                     <input 
                        type="checkbox" 
                        className="w-4 h-4 rounded border-gray-300 dark:border-gray-700 text-brand-orange-500 focus:ring-brand-orange-500"
                        checked={selectedReports.has(r.id)}
                        onChange={(e) => {
                           const newSet = new Set(selectedReports);
                           if (e.target.checked) newSet.add(r.id);
                           else newSet.delete(r.id);
                           setSelectedReports(newSet);
                        }}
                     />
                  </div>
                  <div>
                    <p className="font-bold text-[#0A0A0A] dark:text-white">{r.student?.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs text-gray-600 dark:text-gray-300">{new Date(r.submittedAt).toLocaleDateString()}</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${r.status === 'REVIEWED' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                           {r.status}
                        </span>
                        <p className="text-xs text-gray-600 dark:text-gray-300 ml-2">Cycle: {r.cycle?.name}</p>
                    </div>
                  </div>
               </div>
               <div className="flex gap-2 w-full md:w-auto">
                 <Link to={`/admin/reports/${r.id}`} className="w-full md:w-auto">
                    <Button variant="outline" className="text-xs px-3 h-8 bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 w-full md:w-auto">Review Detail</Button>
                 </Link>
                 <Button variant="outline" className="text-xs px-3 h-8" onClick={() => handleExportPDF(r.id)}>PDF</Button>
               </div>
            </Card>
          ))}
          {visibleReports.length === 0 && (
            <EmptyState 
              title="No reports found" 
              message={filterMode === 'ALL' ? "No reports have been submitted to the system yet." : `No reports found with status: ${filterMode}`}
              icon={FileSearch}
              className="py-12"
            />
          )}
       </div>
    </div>
  );
}
