import React, { useEffect, useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { safeFetch } from '../../lib/fetchUtils';
import { 
  LayoutDashboard, Building2, UserCog, Layers, BookOpen, ArrowLeft,
  Users, Calendar, FileText, Target, BarChart3, ClipboardList, Settings, LogOut,
  GraduationCap, AlertTriangle, Bell, Sparkles, ChevronLeft, ChevronRight, Menu, X, Moon, Sun
} from 'lucide-react';
import { Logo } from '../../components/Logo';
import { ROLE_BADGE } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import { ProfileModal } from '../../components/ProfileModal';

function NotificationsMenu() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotes = async () => {
    try {
      const data = await safeFetch('/api/notifications');
      setNotifications(data);
      setUnreadCount(data.filter((n: any) => !n.isRead).length);
    } catch(e) {}
  };

  useEffect(() => {
    fetchNotes();
    const interval = setInterval(fetchNotes, 30000);
    return () => clearInterval(interval);
  }, []);

  const markRead = async (id: string, link: string) => {
    try {
      await safeFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      fetchNotes();
      if (link) window.location.href = link;
    } catch(e) {}
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setOpen(!open)}
        className="w-10 h-10 right-4 rounded-full hover:bg-gray-100 dark:bg-gray-800 flex items-center justify-center relative transition-colors"
      >
        <Bell className="w-5 h-5 text-gray-600 dark:text-gray-300" />
        {unreadCount > 0 && (
          <span className="absolute top-2 right-2 w-2 h-2 bg-brand-orange-500 rounded-full" />
        )}
      </button>

      {open && (
        <div className="absolute top-12 right-0 w-80 max-w-[320px] bg-white dark:bg-gray-900 border border-[#E5E7EB] dark:border-gray-800 rounded-xl shadow-xl z-50 overflow-hidden flex flex-col max-h-[400px]">
          <div className="p-4 border-b border-[#E5E7EB] dark:border-gray-800 shrink-0 bg-[#FAFAFA] dark:bg-gray-950">
             <h3 className="text-sm font-bold">Notifications</h3>
          </div>
          <div className="overflow-y-auto flex-1 max-h-[300px]">
             {notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-gray-500 dark:text-gray-400">No notifications</div>
             ) : (
                <div className="divide-y divide-[#E5E7EB]">
                   {notifications.map(n => (
                     <button
                       key={n.id}
                       onClick={() => markRead(n.id, n.link)}
                       className={`w-full text-left p-4 hover:bg-gray-50 dark:bg-gray-800 transition-colors ${!n.isRead ? 'bg-brand-orange-500/5 dark:bg-brand-orange-500/20' : ''}`}
                     >
                       <div className="flex gap-3">
                         <div className={`w-2 h-2 mt-1.5 rounded-full shrink-0 ${!n.isRead ? 'bg-brand-orange-500' : 'bg-transparent'}`} />
                         <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{n.title}</p>
                            <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-gray-400 dark:text-gray-500 dark:text-gray-500 mt-2 font-bold uppercase tracking-wider">{new Date(n.createdAt).toLocaleDateString()}</p>
                         </div>
                       </div>
                     </button>
                   ))}
                </div>
             )}
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardLayout() {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate('/login', { replace: true });
  }, [loading, user, navigate]);

  const [isMinimized, setIsMinimized] = useState(() => localStorage.getItem('sidebar_minimized') === 'true');
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { theme, toggleTheme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  useEffect(() => {
    localStorage.setItem('sidebar_minimized', String(isMinimized));
  }, [isMinimized]);

  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen bg-[#FAFAFA] dark:bg-gray-950">
      <div className="text-sm text-gray-500 dark:text-gray-400">Loading…</div>
    </div>
  );
  if (!user) return null;

  const getSidebarItems = () => {
    switch (user.role) {
      case 'ADMIN':
        return [
          { label: 'Dashboard',        href: '/admin',                    icon: LayoutDashboard },
          { label: 'Program Managers', href: '/admin/staff',              icon: Building2 },
          { label: 'All Users',        href: '/admin/users',              icon: UserCog },
          { label: 'Pathways',         href: '/admin/pathways',           icon: Layers },
          { label: 'Classes',          href: '/admin/classes',            icon: BookOpen },
          { label: 'Communities',      href: '/admin/communities',        icon: Users },
          { label: 'Report Cycles',    href: '/admin/cycles',             icon: Calendar },
          { label: 'All Reports',      href: '/admin/reports',            icon: FileText },
          { label: 'Questions',        href: '/admin/targeted-questions', icon: Target },
          { label: 'Analytics',        href: '/admin/analytics',          icon: BarChart3 },
          { label: 'Audit Logs',       href: '/admin/audit',              icon: ClipboardList },
          { label: 'Settings',         href: '/admin/settings',           icon: Settings },
        ];
      case 'PROGRAM_MANAGER':
        return [
          { label: 'Dashboard',        href: '/pm',                       icon: LayoutDashboard },
          { label: 'Users',            href: '/admin/users',              icon: UserCog },
          { label: 'Pathways',         href: '/admin/pathways',           icon: Layers },
          { label: 'Classes',          href: '/admin/classes',            icon: BookOpen },
          { label: 'Communities',      href: '/admin/communities',        icon: Users },
          { label: 'Report Cycles',    href: '/admin/cycles',             icon: Calendar },
          { label: 'All Reports',      href: '/admin/reports',            icon: FileText },
          { label: 'Questions',        href: '/admin/targeted-questions', icon: Target },
          { label: 'Analytics',        href: '/admin/analytics',          icon: BarChart3 },
        ];
      case 'COACH':
        return [
          { label: 'Dashboard',    href: '/coach',          icon: LayoutDashboard },
        ];
      case 'STUDENT':
        return [
          { label: 'Dashboard',      href: '/student',         icon: LayoutDashboard },
          { label: 'Weekly Report',  href: '/student/report',  icon: FileText },
          { label: 'Report History', href: '/student/history', icon: FileText },
        ];
      default: return [];
    }
  };

  const navItems = getSidebarItems();

  return (
    <div className="flex bg-[#FAFAFA] dark:bg-gray-950 min-h-screen">
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/25 backdrop-blur-xs z-40 md:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`print:hidden fixed inset-y-0 left-0 z-50 flex flex-col bg-white dark:bg-gray-900 border-r border-[#E5E7EB] dark:border-gray-800 transition-transform duration-300 ease-in-out md:translate-x-0 ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'} ${isMinimized ? 'w-[260px] md:w-[74px]' : 'w-[260px]'}`}>
        <div className={`h-16 flex items-center border-b border-[#E5E7EB] dark:border-gray-800 ${(isMinimized && !isMobileOpen) ? 'justify-center' : 'justify-between px-4'}`}>
          {!isMinimized || isMobileOpen ? (
            <>
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-9 h-9 rounded-xl bg-[#050505] flex items-center justify-center shrink-0">
                  <Logo className="w-5 h-5 text-white" />
                </div>
                <div className="flex flex-col whitespace-nowrap opacity-100 transition-opacity duration-300">
                  <span className="font-bold font-display text-sm leading-tight text-gray-900 dark:text-white">EchoTrack</span>
                  <span className="text-[9px] uppercase tracking-widest text-gray-600 dark:text-gray-300">KSP DOMINION</span>
                </div>
              </div>
              
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 dark:text-gray-500 hover:text-gray-600 dark:text-gray-300 transition-colors focus:outline-none hidden md:block"
                title="Minimize sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          ) : (
             <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#050505] hover:bg-[#1a1a1a] transition-colors focus:outline-none hidden md:flex"
                title="Expand sidebar"
              >
                <Logo className="w-5 h-5 text-white" />
              </button>
          )}

          <button
            onClick={() => setIsMobileOpen(false)}
            className={`p-1.5 rounded-lg hover:bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 dark:text-gray-500 hover:text-gray-600 dark:text-gray-300 transition-colors focus:outline-none md:hidden ${!isMobileOpen ? 'hidden' : ''}`}
            title="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.href;
            const linkMinimized = isMinimized && !isMobileOpen;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`flex items-center ${linkMinimized ? 'justify-center' : 'gap-3 px-3'} py-2.5 rounded-xl text-sm transition-all relative ${
                  isActive 
                    ? 'bg-brand-orange-50 dark:bg-brand-orange-500/20 text-brand-orange-600 font-medium' 
                    : 'text-gray-600 dark:text-gray-300 hover:bg-[#F5F5F5] dark:bg-gray-800 hover:text-[#0A0A0A] dark:text-white'
                }`}
                title={linkMinimized ? item.label : undefined}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                {!linkMinimized && <span className="whitespace-nowrap">{item.label}</span>}
                {isActive && !linkMinimized && (
                  <div className="absolute right-3 w-1.5 h-1.5 rounded-full bg-brand-orange-500" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E5E7EB] dark:border-gray-800">
          <button 
            onClick={logout}
            className={`w-full flex items-center ${(isMinimized && !isMobileOpen) ? 'justify-center' : 'gap-3 px-3'} py-2.5 rounded-xl text-sm text-gray-600 dark:text-gray-300 hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors`}
            title={(isMinimized && !isMobileOpen) ? "Sign Out" : undefined}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!(isMinimized && !isMobileOpen) && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`flex-1 flex flex-col min-h-screen min-w-0 transition-all duration-300 ease-in-out ml-0 print:ml-0 print:!w-full ${isMinimized ? 'md:ml-[74px]' : 'md:ml-[260px]'}`}>
        <header className="print:hidden h-16 flex items-center justify-between px-4 sm:px-8 border-b border-[#E5E7EB] dark:border-gray-800 bg-white dark:bg-gray-900 sticky top-0 z-40 gap-3">
           <div className="flex items-center gap-3">
             <button 
               onClick={() => setIsMobileOpen(!isMobileOpen)}
               className="p-2 -ml-1 rounded-xl text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:bg-gray-800 md:hidden transition-colors focus:outline-none"
               title="Open navigation"
             >
               <Menu className="w-5 h-5" />
             </button>

             {location.pathname.split('/').filter(Boolean).length > 1 && (
               <button 
                 onClick={() => navigate(-1)} 
                 className="flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-[#0A0A0A] dark:text-white transition-colors"
               >
                 <ArrowLeft className="w-4 h-4" />
                 <span className="hidden sm:inline">Back</span>
               </button>
             )}
           </div>
           
           <div className="flex items-center gap-4">
             <div className="hidden sm:flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700">
               <button
                 onClick={() => setTheme('light')}
                 className={`p-1.5 rounded-lg text-xs font-bold flex items-center transition-all ${!isDark ? 'bg-white shadow-sm text-brand-orange-500' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                 title="Light mode"
               >
                 <Sun className="w-4 h-4" />
               </button>
               <button
                 onClick={() => setTheme('dark')}
                 className={`p-1.5 rounded-lg text-xs font-bold flex items-center transition-all ${isDark ? 'bg-gray-700 shadow-sm text-white' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                 title="Dark mode"
               >
                 <Moon className="w-4 h-4" />
               </button>
             </div>
             <button
                onClick={toggleTheme}
                className="sm:hidden p-2 rounded-xl text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:bg-gray-800 transition-colors"
                title="Toggle fast access dark mode"
             >
                {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
             </button>
             <NotificationsMenu />
             <div 
               className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 p-1.5 rounded-xl transition-colors"
               onClick={() => setIsProfileOpen(true)}
             >
               <div className="w-8 h-8 rounded-full bg-brand-orange-50 dark:bg-brand-orange-500/20 text-brand-orange-600 flex items-center justify-center font-bold text-xs uppercase shrink-0 overflow-hidden">
                 {user?.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                 ) : (
                    user?.name?.[0] || 'U'
                 )}
               </div>
               <div className="flex flex-col text-right hidden sm:flex">
                 <span className="text-sm font-medium leading-none">{user?.name}</span>
                 {user?.role && ROLE_BADGE[user.role] ? (
                   <span className={`text-[9px] uppercase font-bold tracking-widest mt-1 px-1.5 py-0.5 rounded border inline-block w-fit ml-auto ${ROLE_BADGE[user.role].bg} ${ROLE_BADGE[user.role].text} ${ROLE_BADGE[user.role].border}`}>
                     {ROLE_BADGE[user.role].label}
                   </span>
                 ) : (
                   <span className="text-[10px] uppercase tracking-widest text-gray-600 dark:text-gray-300 mt-1">{user?.role}</span>
                 )}
               </div>
             </div>
           </div>
        </header>
        <div className="p-4 sm:p-6 lg:p-8 flex-1">
          <Outlet />
        </div>
      </main>
      
      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
