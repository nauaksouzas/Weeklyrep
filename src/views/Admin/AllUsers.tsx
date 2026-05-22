import { useState, useEffect } from 'react';
import { Card, Button, Input } from '../../components/ui/Common';
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States';
import { safeFetch } from '../../lib/fetchUtils';
import { Search, UserPlus, ChevronDown, Copy, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../hooks/useAuth';

export function AllUsers() {
  const { user } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteRole, setInviteRole] = useState(user?.role === 'ADMIN' ? 'ADMIN' : 'COACH');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  const handleDeleteUser = async (id: string) => {
    try {
      console.log(`[Admin] Permanently deleting user account: ${id}`);
      await safeFetch(`/api/admin/users/${id}`, {
        method: 'DELETE'
      });
      toast.success('Account permanently deleted');
      setConfirmingDeleteId(null);
      fetchUsers();
    } catch (err: any) {
      console.error('[Admin] Delete user error:', err);
      toast.error(err.message || 'Failed to delete user');
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
        console.log('[Admin] Fetching user directory...');
        const data = await safeFetch('/api/admin/users');
        console.log('[Admin] Directory loaded');
        setUsers(data);
    } catch (e: any) {
        console.error('Failed to load users', e);
        setError(e.message || 'Something went wrong while fetching user directory.');
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleInvite = async (e: any) => {
    e.preventDefault();
    try {
      console.log(`[Admin] Registering user: ${inviteEmail} as ${inviteRole}`);
      await safeFetch('/api/admin/register-staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail, name: inviteName, password: invitePassword, role: inviteRole })
      });
      toast.success(`${inviteRole.replace('_', ' ')} registered`);
      setInviteEmail('');
      setInviteName('');
      setInvitePassword('');
      fetchUsers();
    } catch (err: any) {
      console.error('[Admin] Register error:', err);
      toast.error(err.message || 'Failed to register');
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const isActive = newStatus === 'ACTIVE';
    try {
      console.log(`[Admin] Updating user status: ${id} to ${newStatus}`);
      await safeFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive })
      });
      toast.success(`User marked ${newStatus}`);
      fetchUsers();
    } catch (err: any) {
      console.error('[Admin] Update status error:', err);
      toast.error(err.message || 'Failed to update status');
    }
  };

  const roles = ['ALL', 'PROGRAM_MANAGER', 'COACH', 'STUDENT'];

  const filtered = users.filter(u => 
    (filter === 'ALL' || u.role === filter) &&
    (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
           <h1 className="text-2xl font-black font-display tracking-tight text-[#0A0A0A] dark:text-white">All Users</h1>
           <p className="text-gray-600 dark:text-gray-300 text-xs uppercase tracking-widest mt-1">Directory</p>
        </div>
        <Button 
          onClick={() => {
            navigator.clipboard.writeText(`${window.location.origin}/signup`);
            toast.success('Student signup URL copied to clipboard!');
          }}
          className="flex items-center gap-2"
        >
          <Copy className="w-4 h-4" />
          Copy Student Signup Link
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
          <Card className="p-6 w-full md:w-1/3 h-fit border-[#E5E7EB] dark:border-gray-800">
             <h2 className="font-bold text-[#0A0A0A] dark:text-white mb-2">Register Staff</h2>
             <p className="text-xs text-gray-600 dark:text-gray-300 mb-4">Coaches are created by Program Managers. Students self-register through the signup link.</p>
             <form onSubmit={handleInvite} className="space-y-3">
                 <div className="space-y-1">
                   <label className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider">Role</label>
                   <div className="relative">
                     <select 
                       className="w-full px-4 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-gray-800 bg-white dark:bg-gray-900 text-sm outline-none focus:border-[#0A0A0A] transition-all appearance-none"
                       value={inviteRole}
                       onChange={e => setInviteRole(e.target.value)}
                     >
                       {user?.role === 'ADMIN' && <option value="ADMIN">Admin</option>}
                       {user?.role === 'ADMIN' && <option value="PROGRAM_MANAGER">Program Manager</option>}
                       <option value="COACH">Coach</option>
                     </select>
                     <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400 absolute right-4 top-3 pointer-events-none" />
                   </div>
                 </div>
                 <Input label="Name" value={inviteName} onChange={setInviteName} required />
                 <Input type="email" label="Email" value={inviteEmail} onChange={setInviteEmail} required />
                 <Input type="password" label="Password" value={invitePassword} onChange={setInvitePassword} required minLength={6} />
                 <Button type="submit" className="w-full">Register {inviteRole.replace('_', ' ').toLowerCase()}</Button>
             </form>
          </Card>

          <div className="flex-1 space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-center bg-white dark:bg-gray-900 p-2 rounded-xl shadow-sm border border-[#E5E7EB] dark:border-gray-800">
                 <div className="flex-1 flex items-center px-4">
                   <Search className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-2" />
                   <input 
                     className="w-full h-10 outline-none text-sm placeholder:text-gray-500 dark:text-gray-400"
                     placeholder="Search by name or email..."
                     value={search}
                     onChange={e => setSearch(e.target.value)}
                   />
                 </div>
                 <div className="flex w-full sm:w-auto bg-[#F5F5F5] dark:bg-gray-800 rounded-lg p-1 overflow-x-auto hide-scrollbar">
                    {roles.map(r => (
                      <button 
                        key={r}
                        onClick={() => setFilter(r)}
                        className={`whitespace-nowrap px-4 py-2 text-xs font-bold rounded-md transition-all ${filter === r ? 'bg-white dark:bg-gray-900 shadow-sm text-[#0A0A0A] dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}
                      >
                        {r.replace('_', ' ')}
                      </button>
                    ))}
                 </div>
              </div>
        
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {loading ? (
                    <div className="col-span-full">
                        <LoadingState message="Loading directory..." className="py-24" />
                    </div>
                ) : error ? (
                    <div className="col-span-full">
                        <ErrorState message={error} onRetry={fetchUsers} className="py-24" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="col-span-full">
                        <EmptyState 
                          title="No users found" 
                          message={search ? `No users matching "${search}" in ${filter}` : `No users assigned to the role: ${filter}`}
                          icon={UserPlus}
                          className="py-24 bg-gray-50 dark:bg-gray-800 rounded-[2.5rem] border border-dashed border-gray-200 dark:border-gray-700"
                        />
                    </div>
                ) : (
                    filtered.map(u => (
                      <Card key={u.id} className="p-5 hover:shadow-md transition-shadow">
                         <div className="flex flex-col xl:flex-row justify-between items-start mb-4 gap-4">
                             <div className="flex items-center gap-4 w-full">
                                 <div className="w-10 h-10 shrink-0 rounded-full bg-brand-orange-50 dark:bg-brand-orange-500/20 text-brand-orange-600 flex items-center justify-center font-black text-lg overflow-hidden">
                                   {u.avatarUrl ? (
                                      <img src={u.avatarUrl} alt={u.name} className="w-full h-full object-cover" />
                                   ) : (
                                      u.name[0]?.toUpperCase()
                                   )}
                                 </div>
                                 <div className="min-w-0 flex-1">
                                   <p className="font-bold text-[#0A0A0A] dark:text-white truncate">{u.name}</p>
                                   <p className="text-xs text-gray-600 dark:text-gray-300 truncate">{u.email}</p>
                                 </div>
                             </div>
                             <div className="flex flex-wrap gap-2 items-center xl:shrink-0 w-full xl:w-auto">
                                 <Button variant="outline" className="text-[10px] h-7 px-2" onClick={() => handleToggleStatus(u.id, u.accountStatus)}>
                                    {u.accountStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                                 </Button>
                                 
                                 {user?.id !== u.id && (user?.role === 'ADMIN' || (user?.role === 'PROGRAM_MANAGER' && u.role !== 'ADMIN' && u.role !== 'PROGRAM_MANAGER')) && (
                                    confirmingDeleteId === u.id ? (
                                       <div className="flex bg-red-50 border border-red-200 rounded-lg p-1 items-center gap-1">
                                          <span className="text-[9px] font-black text-red-600 px-1 select-none">Confirm?</span>
                                          <Button 
                                             variant="outline" 
                                             className="text-[9px] h-6 px-1.5 bg-red-600 text-white hover:bg-red-700 hover:text-white border-transparent"
                                             onClick={() => handleDeleteUser(u.id)}
                                          >
                                             Delete
                                          </Button>
                                          <Button 
                                             variant="ghost" 
                                             className="text-[9px] h-6 px-1.5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:bg-gray-800 whitespace-nowrap"
                                             onClick={() => setConfirmingDeleteId(null)}
                                          >
                                             Cancel
                                          </Button>
                                       </div>
                                    ) : (
                                       <Button 
                                          variant="outline" 
                                          className="text-[10px] h-7 px-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 flex items-center gap-1 whitespace-nowrap"
                                          onClick={() => setConfirmingDeleteId(u.id)}
                                       >
                                          <Trash2 className="w-3 h-3" />
                                          Delete
                                       </Button>
                                    )
                                 )}
                             </div>
                         </div>
                         <div className="flex justify-between items-center pt-4 border-t border-[#E5E7EB] dark:border-gray-800">
                             <span className="text-[10px] uppercase font-bold tracking-widest text-gray-600 dark:text-gray-300">{u.role.replace('_', ' ')}</span>
                             {u.accountStatus === 'ACTIVE' && <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-emerald-50 text-emerald-600">Active</span>}
                             {u.accountStatus === 'INACTIVE' && <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-red-50 text-red-600">Inactive</span>}
                             {u.accountStatus === 'INVITED' && <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-orange-50 text-orange-600">Invited</span>}
                         </div>
                      </Card>
                    ))
                )}
              </div>
          </div>
      </div>
    </div>
  );
}
