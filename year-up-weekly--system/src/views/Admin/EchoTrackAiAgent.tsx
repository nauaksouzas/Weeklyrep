import React, { useState, useRef, useEffect } from 'react';
import { Card, Button } from '../../components/ui/Common';
import { Bot, Zap, Send, Loader2, X, MessageSquareCode, Paperclip } from 'lucide-react';
import { safeFetch } from '../../lib/fetchUtils';
import toast from 'react-hot-toast';

type ChatMessage = {
    role: 'user' | 'assistant';
    content: string;
    attachments?: {
        mimeType: string;
        data: string;
        name: string;
    }[];
};

export function EchoTrackAiAgent({ user }: { user: any }) {
    const [messages, setMessages] = useState<ChatMessage[]>([{
        role: 'assistant',
        content: 'Hello! I am EchoTrack AI. I can assist you with understanding your reports, identifying trends, and managing your platform. How can I help you today?'
    }]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [attachments, setAttachments] = useState<{file: File, base64: string}[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const chatEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (isOpen) scrollToBottom();
    }, [messages, isOpen]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files) return;
        
        const newAttachments: {file: File, base64: string}[] = [];
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.size > 5 * 1024 * 1024) {
                toast.error(`File ${file.name} is too large (max 5MB)`);
                continue;
            }
            const base64 = await new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.readAsDataURL(file);
            });
            newAttachments.push({ file, base64 });
        }
        setAttachments([...attachments, ...newAttachments]);
        if (fileInputRef.current) {
             fileInputRef.current.value = '';
        }
    };

    const removeAttachment = (index: number) => {
        setAttachments(attachments.filter((_, i) => i !== index));
    };

    const sendMessage = async () => {
        if (!input.trim() && attachments.length === 0) return;
        
        const messageAttachments = attachments.map(a => {
            const parts = a.base64.split(',');
            return {
                mimeType: a.file.type || 'application/octet-stream',
                data: parts[1],
                name: a.file.name
            };
        });

        const newMsg: ChatMessage = { 
            role: 'user', 
            content: input || "Attached files",
            attachments: messageAttachments.length > 0 ? messageAttachments : undefined
        };

        const newMsgs = [...messages, newMsg];
        setMessages(newMsgs);
        setInput('');
        setAttachments([]);
        setLoading(true);

        try {
            const res = await safeFetch('/api/admin/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    messages: newMsgs.map(m => ({ 
                        role: m.role, 
                        content: m.content,
                        attachments: m.attachments 
                    }))
                })
            });
            
            if (res.message) {
                 setMessages([...newMsgs, { 
                     role: 'assistant', 
                     content: res.message.content
                 }]);
            }
        } catch (error: any) {
             setMessages([...newMsgs, { role: 'assistant', content: '❌ Error: ' + error.message }]);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) {
        return (
            <button 
                onClick={() => setIsOpen(true)}
                className="fixed bottom-6 right-6 z-[9999] w-14 h-14 bg-white dark:bg-gray-900 rounded-full flex items-center justify-center shadow-[0_4px_20px_rgba(255,122,0,0.2)] border border-orange-100 hover:scale-105 transition-transform group"
            >
                <div className="absolute -top-1 -right-1 flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-brand-orange-500 border-2 border-white"></span>
                </div>
                <MessageSquareCode className="w-6 h-6 text-brand-orange-600 group-hover:text-orange-600" />
            </button>
        );
    }

    return (
        <Card className="fixed bottom-4 right-4 z-[9999] flex flex-col bg-white dark:bg-gray-900 border-orange-500/20 overflow-hidden shadow-[0_8px_40px_-5px_rgba(255,122,0,0.15)] rounded-3xl w-[calc(100vw-32px)] sm:w-[400px] h-[75vh] max-h-[600px] min-h-[400px]">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                <Bot className="w-64 h-64 text-brand-orange-600" />
            </div>
            
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-white dark:bg-gray-900/95 backdrop-blur z-10 w-full shrink-0">
                <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-orange-50 text-brand-orange-600 border border-orange-100">
                        <Zap className="w-5 h-5 fill-current" />
                    </div>
                    <div>
                        <h2 className="text-sm font-black font-display tracking-tight text-gray-900 dark:text-white flex items-center gap-1.5">
                            EchoTrack AI
                            <span className="text-[8px] px-1.5 py-0.5 bg-brand-orange-500 text-white rounded font-bold uppercase tracking-widest whitespace-nowrap">Admin</span>
                        </h2>
                        <div className="flex items-center gap-2 mt-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                            <span className="text-gray-500 dark:text-gray-400 text-[10px] uppercase font-bold tracking-wider">Online</span>
                        </div>
                    </div>
                </div>
                
                <div className="flex items-center gap-2">
                   <button onClick={() => setIsOpen(false)} className="ml-1 p-1.5 text-gray-400 dark:text-gray-500 dark:text-gray-500 hover:text-gray-900 dark:text-white rounded-lg hover:bg-gray-100 dark:bg-gray-800 transition-colors">
                       <X className="w-5 h-5" />
                   </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 z-10 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent bg-gray-50 dark:bg-gray-800/50">
                {messages.map((ms, idx) => (
                    <div key={idx} className={`flex flex-col w-full ${ms.role === 'user' ? 'items-end' : 'items-start'}`}>
                       <div className={`max-w-[90%] rounded-2xl p-3.5 text-[13px] whitespace-pre-wrap leading-relaxed shadow-sm ${ms.role === 'user' ? 'bg-brand-orange-500 text-white rounded-tr-sm' : 'bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 text-gray-700 dark:text-gray-300 rounded-tl-sm'}`}>
                           {ms.content}
                           {ms.attachments && ms.attachments.length > 0 && (
                               <div className="flex flex-wrap gap-2 mt-2">
                                   {ms.attachments.map((att, aIdx) => (
                                       att.mimeType.startsWith('image/') ? (
                                           <img key={aIdx} src={`data:${att.mimeType};base64,${att.data}`} alt={att.name} className="h-16 w-16 object-cover rounded-lg border border-white/20" />
                                       ) : (
                                           <div key={aIdx} className="bg-black/10 text-[10px] px-2 py-1 rounded-md">{att.name}</div>
                                       )
                                   ))}
                               </div>
                           )}
                       </div>
                    </div>
                ))}
                {loading && (
                    <div className="flex justify-start">
                        <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm rounded-2xl rounded-tl-sm p-3.5 text-gray-500 dark:text-gray-400 flex items-center gap-2 text-xs">
                           <Loader2 className="w-4 h-4 animate-spin text-brand-orange-600" /> Thinking...
                        </div>
                    </div>
                )}
                <div ref={chatEndRef} />
            </div>

            <div className="bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 flex flex-col z-10 w-full shrink-0">
                {attachments.length > 0 && (
                    <div className="flex gap-2 p-3 pb-0 overflow-x-auto scrollbar-thin scrollbar-thumb-gray-200">
                        {attachments.map((att, idx) => (
                            <div key={idx} className="relative shrink-0 group">
                                {att.file.type.startsWith('image/') ? (
                                    <img src={att.base64} alt="preview" className="h-12 w-12 object-cover rounded-lg border border-gray-200 dark:border-gray-700" />
                                ) : (
                                    <div className="h-12 w-12 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 flex items-center justify-center text-[8px] text-gray-500 dark:text-gray-400 text-center break-all p-1">
                                        {att.file.name}
                                    </div>
                                )}
                                <button
                                    onClick={() => removeAttachment(idx)}
                                    className="absolute -top-1.5 -right-1.5 bg-gray-900 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
                <div className="p-3 relative">
                    <form 
                        onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
                        className="flex gap-2"
                    >
                        <input
                            type="file"
                            multiple
                            ref={fileInputRef}
                            className="hidden"
                            onChange={handleFileChange}
                        />
                        <Button 
                            type="button" 
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={loading}
                            className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center p-0 border border-[#12869e]/20 bg-[#12869e]/5 text-[#12869e] hover:bg-[#12869e] hover:text-white hover:border-[#12869e] transition-all shadow-sm"
                        >
                            <Paperclip className="w-4 h-4" strokeWidth={2} />
                        </Button>
                        <input 
                            type="text" 
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask EchoTrack AI..."
                            className="flex-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-brand-orange-500 focus:ring-1 focus:ring-brand-orange-500 transition-all shadow-sm"
                            disabled={loading}
                        />
                        <Button 
                            type="submit" 
                            disabled={loading || (!input.trim() && attachments.length === 0)}
                            className="bg-brand-orange-500 hover:bg-orange-600 shadow-sm shadow-orange-500/20 h-10 w-10 shrink-0 rounded-xl flex items-center justify-center p-0 disabled:opacity-50 transition-colors"
                        >
                            <Send className="w-4 h-4 text-white" />
                        </Button>
                    </form>
                </div>
            </div>
        </Card>
    );
}

