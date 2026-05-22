import { useState, useEffect } from 'react';
import { Card, Button, Input } from '../../components/ui/Common';
import { safeFetch } from '../../lib/fetchUtils';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export function Pathways() {
  const [pathways, setPathways] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const fetchPathways = async () => {
    try {
      const data = await safeFetch('/api/admin/pathways');
      setPathways(data);
    } catch (e: any) {
      console.error('Fetch Pathways Failed:', e);
    }
  };

  useEffect(() => {
    fetchPathways();
  }, []);

  const handleCreate = async (e: any) => {
    e.preventDefault();
    try {
      await safeFetch('/api/admin/pathways', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description })
      });
      toast.success('Pathway created');
      setName('');
      setDescription('');
      fetchPathways();
    } catch (e: any) {
      toast.error(e.message || 'Failed to create');
    }
  };

  const handleDeactivate = async (id: string, activeCount: number) => {
    if (activeCount > 0) {
        toast.error('Cannot deactivate pathway with active students');
        return;
    }
    try {
      await safeFetch(`/api/admin/pathways?id=${id}`, { method: 'DELETE' });
      toast.success('Pathway deactivated');
      fetchPathways();
    } catch (e: any) {
      toast.error(e.message || 'Error occurred');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">Pathways</h1>
          <p className="text-gray-600 dark:text-gray-300 text-xs uppercase tracking-widest mt-1">Manage Educational Tracks</p>
        </div>
      </div>
      
      <div className="flex flex-col lg:flex-row gap-6">
         <Card className="p-6 w-full lg:w-1/3 h-fit sticky top-24 border-[#E5E7EB] dark:border-gray-800">
             <h2 className="font-bold text-sm mb-4">Add Pathway</h2>
             <form onSubmit={handleCreate} className="space-y-4">
                 <Input label="Name" value={name} onChange={setName} required />
                 <Input label="Description" value={description} onChange={setDescription} />
                 <Button type="submit" className="w-full">Create</Button>
             </form>
         </Card>
      
         <div className="flex-1 space-y-4">
            {pathways.map(p => (
                <Card key={p.id} className="p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:shadow-md transition-shadow">
                    <div>
                        <h3 className="font-bold text-[#0A0A0A] dark:text-white">{p.name}</h3>
                        <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{p.description}</p>
                        <div className="flex gap-4 mt-3 text-xs font-medium text-gray-600 dark:text-gray-300">
                            <span>Students: {p.studentsCount}</span>
                            <span>Classes: {p.classesCount}</span>
                        </div>
                    </div>
                    <div>
                       <Button variant="outline" className="text-red-600 border-transparent hover:bg-red-50" onClick={() => handleDeactivate(p.id, p.studentsCount)}>
                          <Trash2 className="w-4 h-4" />
                       </Button>
                    </div>
                </Card>
            ))}
            {pathways.length === 0 && (
                <Card className="p-12 text-center text-gray-600 dark:text-gray-300">
                    <h3 className="font-medium text-gray-900 dark:text-white mb-1">No Pathways Yet</h3>
                    <p className="text-sm">Use the form to create your first pathway.</p>
                </Card>
            )}
         </div>
      </div>
    </div>
  );
}
