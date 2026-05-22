import { useState, useEffect } from 'react';
import { Card, Button, Input } from '../../components/ui/Common';
import { safeFetch } from '../../lib/fetchUtils';
import { Trash2, BookOpen, Filter, Calendar, User, ToggleLeft, ToggleRight, AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

export function Classes() {
  const [classes, setClasses] = useState<any[]>([]);
  const [pathways, setPathways] = useState<any[]>([]);
  
  const [name, setName] = useState('');
  const [pathwayId, setPathwayId] = useState('');
  const [schedule, setSchedule] = useState('');

  // Filtering states
  const [selectedPathwayFilter, setSelectedPathwayFilter] = useState('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('ALL');

  // Deactivation confirmation dialog state
  const [deactivatingClass, setDeactivatingClass] = useState<any>(null);

  const fetchData = async () => {
    try {
      const [cData, pData] = await Promise.all([
        safeFetch('/api/admin/classes'),
        safeFetch('/api/admin/pathways')
      ]);
      setClasses(cData);
      setPathways(pData);
      if (pData.length > 0 && !pathwayId) setPathwayId(pData[0].id);
    } catch (e: any) {
      console.error('Fetch Data Failed:', e);
      toast.error('Failed to load class data');
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = async (e: any) => {
    e.preventDefault();
    if (!pathwayId) return toast.error('Pathway is required');
    
    try {
      await safeFetch('/api/admin/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name, 
          pathwayId, 
          schedule,
          status: 'ACTIVE'
        })
      });
      toast.success('Class created successfully!');
      setName('');
      setSchedule('');
      fetchData();
    } catch (e: any) {
      toast.error(e.message || 'Failed to create class');
    }
  };

  const handleToggleStatus = async (cls: any) => {
    if (cls.status === 'ACTIVE' || cls.isActive) {
      // Show confirmation dialog before deactivating
      setDeactivatingClass(cls);
    } else {
      // Toggle to ACTIVE immediately
      try {
        await safeFetch(`/api/admin/classes/${cls.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'ACTIVE' })
        });
        toast.success(`Class "${cls.name}" is now Active`);
        fetchData();
      } catch (e: any) {
        toast.error(e.message || 'Failed to activate class');
      }
    }
  };

  const confirmDeactivation = async () => {
    if (!deactivatingClass) return;
    try {
      await safeFetch(`/api/admin/classes/${deactivatingClass.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'INACTIVE' })
      });
      toast.success(`Class "${deactivatingClass.name}" deactivated successfully`);
      setDeactivatingClass(null);
      fetchData();
    } catch (e: any) {
      toast.error(e.message || 'Failed to deactivate class');
    }
  };

  // Filter logic
  const filteredClasses = classes.filter(c => {
    const matchesPathway = selectedPathwayFilter === 'ALL' || c.pathwayId === selectedPathwayFilter;
    const isClassActive = c.status === 'ACTIVE' || c.isActive;
    const matchesStatus = selectedStatusFilter === 'ALL' || 
      (selectedStatusFilter === 'ACTIVE' && isClassActive) || 
      (selectedStatusFilter === 'INACTIVE' && !isClassActive);
    return matchesPathway && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 md:px-0">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-100 dark:border-gray-800 pb-5">
        <div>
          <h1 className="text-3xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">Classes</h1>
          <p className="text-gray-600 dark:text-gray-300 text-sm mt-1">Configure pathways, active catalogs, and schedules.</p>
        </div>
      </div>

      {pathways.length === 0 ? (
        <Card className="p-12 text-center text-gray-600 dark:text-gray-300 max-w-lg mx-auto mt-8 shadow-sm">
          <BookOpen className="w-12 h-12 mx-auto text-gray-300 mb-3" />
          <h3 className="font-bold text-gray-900 dark:text-white text-lg mb-1">No Pathways Found</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Please create an academic Pathway first before managing classes.</p>
        </Card>
      ) : (
        <div className="flex flex-col lg:flex-row gap-8">
          
          {/* Left panel - Add Class form */}
          <div className="w-full lg:w-1/3">
            <Card className="p-6 bg-white dark:bg-gray-900 border border-[#E5E7EB] dark:border-gray-800 shadow-sm sticky top-24">
              <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-3 mb-4">
                <BookOpen className="w-5 h-5 text-brand-orange-600" />
                <h2 className="font-bold text-base text-gray-900 dark:text-white">Add New Class</h2>
              </div>
              <form onSubmit={handleCreate} className="space-y-4">
                <Input label="Class Name" value={name} onChange={setName} placeholder="e.g. Intro to Cybersecurity" required />
                
                <div>
                  <label className="block text-[10px] font-extrabold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-1.5">Pathway Roster</label>
                  <select 
                    className="w-full h-11 px-3 border border-[#E5E7EB] dark:border-gray-800 rounded-xl bg-gray-50 dark:bg-gray-800 focus:bg-white dark:bg-gray-900 focus:ring-2 focus:ring-brand-orange-500 focus:border-transparent text-sm font-medium transition-all" 
                    value={pathwayId} 
                    onChange={e => setPathwayId(e.target.value)} 
                    required
                  >
                    {pathways.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>

                <Input 
                  label="Schedule / Timings" 
                  value={schedule} 
                  onChange={setSchedule} 
                  placeholder="e.g. Mon/Wed 10:00 AM - 12:00 PM" 
                />

                <Button type="submit" className="w-full bg-brand-orange-500 hover:bg-brand-orange-400 text-white py-2.5 rounded-xl font-bold transition-all shadow-sm">
                  Create Class
                </Button>
              </form>
            </Card>
          </div>
          
          {/* Right panel - Class catalog & Filters */}
          <div className="flex-1 space-y-6">
            
            {/* Elegant Horizontal Toolbar with Filter controls */}
            <Card className="p-4 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300 font-bold text-xs uppercase tracking-wider">
                <Filter className="w-4 h-4 text-gray-400 dark:text-gray-500 dark:text-gray-500" />
                <span>Filters</span>
              </div>
              
              <div className="flex flex-wrap items-center gap-3">
                {/* Pathway filter */}
                <div>
                  <select 
                    className="h-9 px-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-orange-500"
                    value={selectedPathwayFilter}
                    onChange={e => setSelectedPathwayFilter(e.target.value)}
                  >
                    <option value="ALL">All Pathways</option>
                    {pathways.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                {/* Status filter */}
                <div>
                  <select 
                    className="h-9 px-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-900 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-orange-500"
                    value={selectedStatusFilter}
                    onChange={e => setSelectedStatusFilter(e.target.value)}
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="ACTIVE">Active Only</option>
                    <option value="INACTIVE">Inactive Only</option>
                  </select>
                </div>
              </div>
            </Card>

            {/* Class Cards Grid */}
            <div className="space-y-4">
              {filteredClasses.map(c => {
                const isClassActive = c.status === 'ACTIVE' || c.isActive;
                return (
                  <Card 
                    key={c.id} 
                    className={`p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all hover:shadow-md border ${
                      isClassActive ? 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900' : 'border-dashed border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 opacity-80'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-extrabold text-[#0A0A0A] dark:text-white text-base">{c.name}</h3>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${
                          isClassActive ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-rose-50 text-rose-700 border border-rose-100'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isClassActive ? 'bg-green-500' : 'bg-rose-500'}`} />
                          {isClassActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-xs text-brand-orange-600 font-bold uppercase tracking-wider">{c.pathway?.name}</p>
                      
                      {/* Premium Human Schedule Layout */}
                      <div className="grid grid-cols-1 gap-x-6 gap-y-1 pt-3 text-xs text-gray-600 dark:text-gray-300 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500 dark:text-gray-500" />
                          <span>Schedule: <strong className="text-gray-900 dark:text-white">{c.schedule || 'Not scheduled'}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Actions menu: toggle active-inactive or prompt dialog */}
                    <div className="flex items-center gap-3 self-end md:self-auto pt-2 md:pt-0">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleToggleStatus(c)}
                        className={`text-xs font-bold py-1.5 px-3.5 h-9 rounded-xl flex items-center gap-1.5 transition-all ${
                          isClassActive 
                            ? 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:bg-gray-800' 
                            : 'bg-green-600 hover:bg-green-700 text-white border-transparent'
                        }`}
                      >
                        {isClassActive ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            Activate
                          </>
                        )}
                      </Button>
                    </div>
                  </Card>
                );
              })}

              {filteredClasses.length === 0 && (
                <Card className="p-16 text-center border-dashed border-2 border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                  <BookOpen className="w-10 h-10 mx-auto text-gray-300 mb-3" />
                  <p className="text-sm font-bold text-gray-500 dark:text-gray-400">No matching classes found</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 dark:text-gray-500 mt-1">Try resetting your pathway/status filters or add a new class.</p>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation deactivation modal */}
      {deactivatingClass && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <Card className="w-full max-w-md p-6 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 max-h-[90vh] overflow-y-auto transform scale-100 transition-all">
            <div className="flex items-center gap-3 text-amber-600 mb-4">
              <div className="p-2.5 bg-amber-50 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-gray-900 dark:text-white">Confirm Class Deactivation</h3>
            </div>
            
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Are you sure you want to change the status of class <span className="font-bold text-gray-900 dark:text-white">"{deactivatingClass.name}"</span> to <span className="font-bold text-rose-600">INACTIVE</span>? 
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500 dark:text-gray-500 mt-2">
              This will hide the class from student active reporting selections until reactivated.
            </p>

            <div className="flex justify-end items-center gap-3 mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
              <Button 
                variant="outline" 
                className="text-xs font-bold px-4 py-2 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl"
                onClick={() => setDeactivatingClass(null)}
              >
                Cancel
              </Button>
              <Button 
                className="text-xs font-bold px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white border-transparent rounded-xl shadow-sm"
                onClick={confirmDeactivation}
              >
                Permanently Deactivate
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
