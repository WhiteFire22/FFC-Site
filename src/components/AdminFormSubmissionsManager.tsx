import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, 
  Search, 
  Filter, 
  Trash2, 
  Download, 
  Eye, 
  CheckCircle, 
  Clock, 
  MessageSquare, 
  RefreshCw, 
  X, 
  Mail, 
  User, 
  ExternalLink, 
  Paperclip,
  Inbox,
  AlertCircle
} from 'lucide-react';
import { collection, getDocs, doc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { FormSubmission } from '../types';
import { cn } from '../lib/utils';
import { sendFormConfirmationEmail, getAllEmailTemplates, EmailTemplateConfig } from '../lib/receiptEmailService';

export default function AdminFormSubmissionsManager() {
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [formTitleFilter, setFormTitleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'in_review' | 'replied' | 'archived'>('all');
  const [selectedSubmission, setSelectedSubmission] = useState<FormSubmission | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplateConfig[]>([]);
  const [resendingEmail, setResendingEmail] = useState(false);

  // Fetch submissions from Firestore and local backup
  const fetchSubmissions = async () => {
    setLoading(true);
    let list: FormSubmission[] = [];
    try {
      const q = query(collection(db, 'form_submissions'), orderBy('submittedAt', 'desc'));
      const snap = await getDocs(q);
      snap.forEach(d => {
        list.push({ id: d.id, ...d.data() } as FormSubmission);
      });
    } catch (err) {
      console.warn("Notice fetching form_submissions from Firestore (operating with local backup):", err);
    }

    // Merge with local backup
    try {
      const localRaw = localStorage.getItem('form_submissions_local_backup');
      if (localRaw) {
        const localList: FormSubmission[] = JSON.parse(localRaw);
        if (Array.isArray(localList)) {
          localList.forEach(localItem => {
            if (!list.some(item => item.id === localItem.id || (item.submittedAt === localItem.submittedAt && item.formId === localItem.formId))) {
              list.push(localItem);
            }
          });
        }
      }
    } catch (_) {}

    // Sort descending by date
    list.sort((a, b) => new Date(b.submittedAt || '').getTime() - new Date(a.submittedAt || '').getTime());
    setSubmissions(list);
    setLoading(false);
  };

  useEffect(() => {
    fetchSubmissions();
    getAllEmailTemplates().then(tpls => {
      if (Array.isArray(tpls)) setEmailTemplates(tpls);
    }).catch(() => {});
  }, []);

  // Resend Auto-Responder Confirmation Email
  const handleResendConfirmationEmail = async (sub: FormSubmission, templateIdOverride?: string) => {
    const targetEmail = sub.userEmail || sub.data?.email || sub.data?.user_email || sub.data?.f_email;
    if (!targetEmail || !targetEmail.includes('@')) {
      alert("No valid recipient email address found on this submission.");
      return;
    }

    const tplId = templateIdOverride || sub.assignedEmailTemplateId || 'template-form-contact';
    setResendingEmail(true);

    try {
      const res = await sendFormConfirmationEmail({
        templateId: tplId,
        to: targetEmail,
        name: sub.data?.name || sub.data?.fullName,
        formTitle: sub.formTitle || 'Guild Form',
        pageId: sub.pageId,
        formData: sub.data || {},
        fileAttachments: sub.fileAttachments
      });

      if (res.success) {
        setActionNotice(`Confirmation email dispatched to ${targetEmail}`);
        // Update local status
        setSubmissions(prev => prev.map(s => s.id === sub.id ? { ...s, confirmationEmailSent: true } : s));
        if (selectedSubmission && selectedSubmission.id === sub.id) {
          setSelectedSubmission(prev => prev ? { ...prev, confirmationEmailSent: true } : null);
        }
        if (sub.id) {
          try {
            await updateDoc(doc(db, 'form_submissions', sub.id), { confirmationEmailSent: true });
          } catch (_) {}
        }
      } else {
        alert(res.error || "Could not dispatch confirmation email.");
      }
    } catch (err: any) {
      alert("Error: " + (err.message || "Failed to dispatch email."));
    } finally {
      setResendingEmail(false);
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  // Filtered list
  const filteredSubmissions = submissions.filter(sub => {
    const matchesForm = formTitleFilter === 'all' || sub.formTitle === formTitleFilter || sub.formId === formTitleFilter;
    const matchesStatus = statusFilter === 'all' || sub.status === statusFilter;
    
    const searchLower = searchTerm.toLowerCase();
    const dataStr = JSON.stringify(sub.data || {}).toLowerCase();
    const matchesSearch = !searchTerm || 
      (sub.formTitle || '').toLowerCase().includes(searchLower) ||
      (sub.userEmail || '').toLowerCase().includes(searchLower) ||
      dataStr.includes(searchLower);

    return matchesForm && matchesStatus && matchesSearch;
  });

  // Unique Form Titles for filter dropdown
  const uniqueFormTitles = Array.from(new Set(submissions.map(s => s.formTitle || s.formId).filter(Boolean)));

  // Status update
  const handleUpdateStatus = async (id: string, newStatus: FormSubmission['status']) => {
    try {
      setSubmissions(prev => prev.map(s => s.id === id ? { ...s, status: newStatus } : s));
      if (selectedSubmission && selectedSubmission.id === id) {
        setSelectedSubmission(prev => prev ? { ...prev, status: newStatus } : null);
      }

      await updateDoc(doc(db, 'form_submissions', id), { status: newStatus });
      setActionNotice(`Submission status updated to "${newStatus.replace('_', ' ')}"`);
      setTimeout(() => setActionNotice(null), 3000);
    } catch (err) {
      console.error("Error updating submission status:", err);
    }
  };

  // Delete submission
  const handleDeleteSubmission = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this submission entry?")) return;
    try {
      setSubmissions(prev => prev.filter(s => s.id !== id));
      if (selectedSubmission?.id === id) {
        setSelectedSubmission(null);
      }
      await deleteDoc(doc(db, 'form_submissions', id));
      setActionNotice("Submission deleted.");
      setTimeout(() => setActionNotice(null), 3000);
    } catch (err) {
      console.error("Error deleting submission:", err);
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    if (filteredSubmissions.length === 0) return;

    // Collect all unique data keys
    const allDataKeys = new Set<string>();
    filteredSubmissions.forEach(sub => {
      if (sub.data && typeof sub.data === 'object') {
        Object.keys(sub.data).forEach(k => allDataKeys.add(k));
      }
    });

    const headers = ['Submission ID', 'Form Title', 'Page ID', 'Status', 'Submitted At', 'Customer Email', ...Array.from(allDataKeys)];
    
    const rows = filteredSubmissions.map(sub => {
      const dataObj = sub.data || {};
      const customValues = Array.from(allDataKeys).map(key => {
        const val = dataObj[key];
        if (Array.isArray(val)) return `"${val.join('; ').replace(/"/g, '""')}"`;
        if (typeof val === 'object' && val !== null) return `"${JSON.stringify(val).replace(/"/g, '""')}"`;
        return `"${String(val ?? '').replace(/"/g, '""')}"`;
      });

      return [
        `"${sub.id || ''}"`,
        `"${(sub.formTitle || '').replace(/"/g, '""')}"`,
        `"${(sub.pageId || '').replace(/"/g, '""')}"`,
        `"${sub.status}"`,
        `"${sub.submittedAt}"`,
        `"${(sub.userEmail || '').replace(/"/g, '""')}"`,
        ...customValues
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `form_submissions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Stats
  const totalCount = submissions.length;
  const newCount = submissions.filter(s => s.status === 'new').length;
  const reviewCount = submissions.filter(s => s.status === 'in_review').length;
  const repliedCount = submissions.filter(s => s.status === 'replied').length;

  return (
    <div className="space-y-6 font-sans text-stone-900 dark:text-stone-100">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 p-8 rounded-[32px] text-stone-950 shadow-md relative overflow-hidden">
        <div className="absolute right-4 bottom-0 opacity-10 pointer-events-none">
          <FileText size={240} />
        </div>
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 bg-stone-950/15 text-stone-950 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider font-mono">
            <Inbox size={12} />
            Form Submissions & Inquiry Desk
          </div>
          <h2 className="text-3xl font-heading font-black tracking-tight leading-tight">
            Customer Form Submissions
          </h2>
          <p className="text-stone-900/90 text-xs sm:text-sm font-medium max-w-2xl leading-relaxed">
            Manage live responses, bespoke armor requests, artisan pitches, and support tickets submitted through your Site Builder custom forms.
          </p>
        </div>
      </div>

      {/* Action Notice */}
      {actionNotice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs px-4 py-3 rounded-2xl font-bold flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle size={15} className="text-emerald-600" />
            <span>{actionNotice}</span>
          </div>
        </div>
      )}

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[10px] font-black uppercase text-stone-400 font-mono block">Total Entries</span>
            <span className="text-2xl font-heading font-black text-stone-900 dark:text-stone-100">{totalCount}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
            <Inbox size={18} />
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 font-mono block">New / Unread</span>
            <span className="text-2xl font-heading font-black text-emerald-600 dark:text-emerald-400">{newCount}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <AlertCircle size={18} />
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[10px] font-black uppercase text-blue-600 dark:text-blue-400 font-mono block">In Review</span>
            <span className="text-2xl font-heading font-black text-blue-600 dark:text-blue-400">{reviewCount}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
            <Clock size={18} />
          </div>
        </div>

        <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 flex items-center justify-between shadow-2xs">
          <div>
            <span className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 font-mono block">Replied / Closed</span>
            <span className="text-2xl font-heading font-black text-purple-600 dark:text-purple-400">{repliedCount}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
            <CheckCircle size={18} />
          </div>
        </div>
      </div>

      {/* Controls Bar: Search, Filters & Export */}
      <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by customer email, name, or keyword..."
              className="w-full bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Form Title Filter */}
          <select
            value={formTitleFilter}
            onChange={(e) => setFormTitleFilter(e.target.value)}
            className="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none"
          >
            <option value="all">All Form Types ({uniqueFormTitles.length})</option>
            {uniqueFormTitles.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="new">🟢 New</option>
            <option value="in_review">🔵 In Review</option>
            <option value="replied">💜 Replied</option>
            <option value="archived">⚪ Archived</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchSubmissions}
            className="p-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 rounded-xl text-stone-600 dark:text-stone-300 transition-colors cursor-pointer"
            title="Refresh submissions"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredSubmissions.length === 0}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-stone-950 font-black text-xs rounded-xl transition-all cursor-pointer shadow-sm flex items-center gap-1.5"
          >
            <Download size={14} />
            <span>Export CSV ({filteredSubmissions.length})</span>
          </button>
        </div>
      </div>

      {/* Submissions Table / Cards */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-12 text-center text-stone-400 font-mono text-xs animate-pulse">
            Loading submissions from vault...
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto text-xl">
              📬
            </div>
            <h3 className="text-base font-bold">No Submissions Found</h3>
            <p className="text-xs text-stone-400 max-w-sm mx-auto">
              No entries match your search criteria. Submissions from Site Builder form widgets will automatically appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-stone-50 dark:bg-stone-950 border-b border-stone-200 dark:border-stone-800 text-stone-400 font-mono uppercase text-[9px] tracking-wider">
                  <th className="p-3.5 pl-4">Status</th>
                  <th className="p-3.5">Form Title</th>
                  <th className="p-3.5">Customer / Contact</th>
                  <th className="p-3.5">Submitted Specs & Data</th>
                  <th className="p-3.5">Submitted At</th>
                  <th className="p-3.5 text-right pr-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/60 font-medium">
                {filteredSubmissions.map(sub => {
                  const dataEntries = Object.entries(sub.data || {});
                  const firstSummary = dataEntries.slice(0, 2).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`).join(' | ');

                  return (
                    <tr key={sub.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-800/40 transition-colors">
                      <td className="p-3.5 pl-4">
                        <select
                          value={sub.status}
                          onChange={(e) => handleUpdateStatus(sub.id!, e.target.value as any)}
                          className={cn(
                            "px-2 py-1 rounded-lg text-[10px] font-black uppercase font-mono tracking-wider border cursor-pointer focus:outline-none",
                            sub.status === 'new' && "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
                            sub.status === 'in_review' && "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
                            sub.status === 'replied' && "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800",
                            sub.status === 'archived' && "bg-stone-100 dark:bg-stone-800 text-stone-500 border-stone-200 dark:border-stone-700"
                          )}
                        >
                          <option value="new">🟢 New</option>
                          <option value="in_review">🔵 Review</option>
                          <option value="replied">💜 Replied</option>
                          <option value="archived">⚪ Archive</option>
                        </select>
                      </td>

                      <td className="p-3.5">
                        <span className="font-bold text-stone-900 dark:text-stone-100 block truncate max-w-[180px]">
                          {sub.formTitle || sub.formId}
                        </span>
                        {sub.pageId && (
                          <span className="text-[9px] font-mono text-stone-400 block truncate">
                            Page: /{sub.pageId}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5">
                        <span className="font-semibold text-stone-800 dark:text-stone-200 block truncate max-w-[200px]">
                          {sub.userEmail || sub.data?.email || sub.data?.f_email || sub.data?.c_email || 'Anonymous'}
                        </span>
                        {sub.userUid && (
                          <span className="text-[9px] font-mono text-amber-600 dark:text-amber-400 block">
                            Signed In Member
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 max-w-xs">
                        <span className="text-stone-600 dark:text-stone-300 line-clamp-2 text-[11px] leading-snug">
                          {firstSummary || 'No extra data'}
                        </span>
                        {sub.fileAttachments && sub.fileAttachments.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            <Paperclip size={10} />
                            <span>{sub.fileAttachments.length} Attachment(s)</span>
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-stone-400 font-mono text-[10px] whitespace-nowrap">
                        {new Date(sub.submittedAt).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>

                      <td className="p-3.5 text-right pr-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedSubmission(sub)}
                            className="p-1.5 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 text-amber-700 dark:text-amber-300 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                            title="Inspect details"
                          >
                            <Eye size={12} />
                            <span>Inspect</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteSubmission(sub.id!)}
                            className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 rounded-lg transition-colors cursor-pointer"
                            title="Delete submission"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Submission Detail Modal */}
      <AnimatePresence>
        {selectedSubmission && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-6 text-stone-900 dark:text-stone-100"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-heading font-black">{selectedSubmission.formTitle || selectedSubmission.formId}</h3>
                    <p className="text-xs text-stone-400 font-mono">ID: {selectedSubmission.id}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                  className="p-2 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-full text-stone-400 hover:text-stone-900 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Status & Email Quick Info Bar */}
              <div className="grid grid-cols-3 gap-3 bg-stone-50 dark:bg-stone-950 p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800 text-xs">
                <div>
                  <span className="text-[10px] font-black uppercase text-stone-400 font-mono block mb-1">Status</span>
                  <select
                    value={selectedSubmission.status}
                    onChange={(e) => handleUpdateStatus(selectedSubmission.id!, e.target.value as any)}
                    className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl px-2.5 py-1 font-bold focus:outline-none text-xs"
                  >
                    <option value="new">🟢 New</option>
                    <option value="in_review">🔵 In Review</option>
                    <option value="replied">💜 Replied</option>
                    <option value="archived">⚪ Archived</option>
                  </select>
                </div>

                <div>
                  <span className="text-[10px] font-black uppercase text-stone-400 font-mono block mb-1">Submitted At</span>
                  <span className="font-mono text-stone-700 dark:text-stone-300 block pt-0.5 text-[11px]">
                    {new Date(selectedSubmission.submittedAt).toLocaleString()}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] font-black uppercase text-stone-400 font-mono block mb-1">Target Email</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400 font-bold block pt-0.5 text-[11px] truncate" title={selectedSubmission.notificationEmail || 'sithknight2@gmail.com'}>
                    {selectedSubmission.notificationEmail || 'sithknight2@gmail.com'}
                  </span>
                </div>
              </div>

              {/* Customer Contact */}
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 font-mono block">Contact Email</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-stone-800 dark:text-stone-200">
                    {selectedSubmission.userEmail || selectedSubmission.data?.email || selectedSubmission.data?.f_email || 'No email provided'}
                  </span>
                  {(selectedSubmission.userEmail || selectedSubmission.data?.email) && (
                    <a
                      href={`mailto:${selectedSubmission.userEmail || selectedSubmission.data?.email}`}
                      className="text-amber-600 dark:text-amber-400 hover:underline text-xs font-bold flex items-center gap-1"
                    >
                      <Mail size={12} />
                      <span>Send Email</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Submitted Payload Key-Value Pairs */}
              <div className="space-y-3">
                <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 font-mono block">Form Field Responses</span>
                <div className="bg-stone-50 dark:bg-stone-950 p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800 space-y-3 divide-y divide-stone-200/50 dark:divide-stone-800">
                  {Object.entries(selectedSubmission.data || {}).map(([key, val], idx) => (
                    <div key={key} className={cn("pt-2 first:pt-0 space-y-1 text-xs")}>
                      <span className="text-[10px] font-black uppercase font-mono text-amber-600 dark:text-amber-400 block">
                        {key.replace(/^[fc_]/, '').replace(/_/g, ' ')}
                      </span>
                      <div className="text-stone-800 dark:text-stone-200 font-medium whitespace-pre-wrap leading-relaxed">
                        {Array.isArray(val) ? (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {val.map((item, i) => (
                              <span key={i} className="bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-md font-mono text-[10px]">
                                {String(item)}
                              </span>
                            ))}
                          </div>
                        ) : typeof val === 'object' && val !== null ? (
                          <pre className="font-mono text-[10px] bg-stone-100 dark:bg-stone-900 p-2 rounded-lg">{JSON.stringify(val, null, 2)}</pre>
                        ) : (
                          <span>{String(val ?? 'N/A')}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* File Attachments */}
              {selectedSubmission.fileAttachments && selectedSubmission.fileAttachments.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 font-mono block">Attached Files</span>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedSubmission.fileAttachments.map((file, fIdx) => (
                      <div key={fIdx} className="bg-stone-50 dark:bg-stone-950 p-3 rounded-xl border border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 truncate">
                          <Paperclip size={14} className="text-amber-500 shrink-0" />
                          <span className="text-xs font-bold truncate">{file.name}</span>
                        </div>
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg text-xs font-black shrink-0 cursor-pointer"
                          title="View / Download"
                        >
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Assigned Email Template & Resend Confirmation Bar */}
              <div className="bg-amber-500/10 border border-amber-500/25 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5 text-left w-full sm:w-auto">
                  <span className="text-[10px] font-black uppercase text-amber-900 dark:text-amber-300 font-mono block">
                    Assigned Auto-Responder Template
                  </span>
                  <p className="font-bold text-stone-800 dark:text-stone-200">
                    {emailTemplates.find(t => t.id === selectedSubmission.assignedEmailTemplateId)?.name || (selectedSubmission.assignedEmailTemplateId ? selectedSubmission.assignedEmailTemplateId : 'Default Contact Auto-Responder')}
                  </p>
                  <p className="text-[10px] text-stone-500 dark:text-stone-400">
                    {selectedSubmission.confirmationEmailSent ? '✅ Confirmation email successfully dispatched on submission.' : '⚠️ Confirmation email not yet dispatched.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={resendingEmail}
                  onClick={() => handleResendConfirmationEmail(selectedSubmission)}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                >
                  <Mail size={14} />
                  <span>{resendingEmail ? 'Dispatching...' : 'Resend Confirmation Email'}</span>
                </button>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => handleDeleteSubmission(selectedSubmission.id!)}
                  className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Delete Entry</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                  className="px-6 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Close Inspection
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
