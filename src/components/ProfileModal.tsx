import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Upload, Check } from 'lucide-react';
import { Button } from './ui/Common';
import { safeFetch } from '../lib/fetchUtils';
import { toast } from 'sonner';
import { useAuth } from '../hooks/useAuth';

export function ProfileModal({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const { user, mutate } = useAuth();
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        toast.error('Please upload an image file');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        toast.error('File must be smaller than 5MB');
        return;
    }

    setLoading(true);
    const toastId = toast.loading('Uploading avatar...');

    try {
        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64String = reader.result as string;
            
            await safeFetch('/api/users/me/avatar', {
                method: 'PATCH',
                body: JSON.stringify({ avatarUrl: base64String })
            });

            toast.success('Avatar updated successfully!', { id: toastId });
            mutate(); // Refresh user data
        };
        reader.readAsDataURL(file);
    } catch (error: any) {
        toast.error('Failed to update avatar: ' + (error.message || 'Unknown error'), { id: toastId });
    } finally {
        setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <motion.div
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           exit={{ opacity: 0, scale: 0.95 }}
           className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl w-full max-w-sm overflow-hidden"
        >
          <div className="flex justify-between items-center p-4 border-b border-gray-100 dark:border-gray-800">
            <h3 className="font-bold text-lg">Your Profile</h3>
            <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
          <div className="p-6 flex flex-col items-center">
            <input 
               type="file" 
               ref={fileInputRef} 
               onChange={handleFileChange} 
               className="hidden" 
               accept="image/*"
            />
            
            <div className="relative group cursor-pointer" onClick={() => !loading && fileInputRef.current?.click()}>
               <div className="w-24 h-24 rounded-full bg-brand-orange-50 dark:bg-brand-orange-500/20 text-brand-orange-600 flex items-center justify-center font-bold text-3xl uppercase overflow-hidden ring-4 ring-white dark:ring-gray-900 shadow-lg">
                 {user?.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user?.name || 'User'} className="w-full h-full object-cover" />
                 ) : (
                    user?.name?.[0] || 'U'
                 )}
               </div>
               
               <div className="absolute inset-0 bg-black/50 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                 <Upload className="w-6 h-6 text-white mb-1" />
                 <span className="text-[10px] uppercase font-bold text-white tracking-wider">Change</span>
               </div>
            </div>

            <div className="mt-4 text-center">
               <h4 className="font-black text-[#0A0A0A] dark:text-white">{user?.name}</h4>
               <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{user?.email}</p>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
