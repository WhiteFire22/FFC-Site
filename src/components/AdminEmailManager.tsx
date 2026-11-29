import React, { useState, useEffect } from 'react';
import { 
  Mail, Plus, Edit3, Trash2, Send, CheckCircle, RefreshCw, Zap, Sparkles, 
  Eye, FileText, Gift, UserPlus, ShoppingBag, ShieldCheck, Search, Filter, 
  Inbox, Clock, ExternalLink, Tag
} from 'lucide-react';
import { EmailTemplate, EmailTrigger, EmailLog } from '../types';
import { 
  initializeEmailSystem, 
  renderTemplateToHtml, 
  executeEmailTrigger 
} from '../utils/emailEngine';
import { AdminEmailBuilder } from './AdminEmailBuilder';
import { db } from '../lib/firebase';
import { sanitizeEmailHtml } from '../lib/sanitize';
import { collection, getDocs, setDoc, doc, deleteDoc } from 'firebase/firestore';

interface AdminEmailManagerProps {
  onBack?: () => void;
}

export const AdminEmailManager: React.FC<AdminEmailManagerProps> = () => {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [triggers, setTriggers] = useState<EmailTrigger[]>([]);
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'templates' | 'triggers' | 'logs'>('templates');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Builder Modal / View State
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // Selected Log Preview Modal State
  const [selectedLog, setSelectedLog] = useState<EmailLog | null>(null);

  // Quick Test Trigger Event State
  const [testTriggerModalOpen, setTestTriggerModalOpen] = useState(false);
  const [selectedTriggerEvent, setSelectedTriggerEvent] = useState<'account_signup' | 'form_submitted' | 'order_placed' | 'perk_drop'>('account_signup');
  const [testUserEmail, setTestUserEmail] = useState('sithknight2@gmail.com');
  const [testUserName, setTestUserName] = useState('Cameron Ashby');
  const [testTriggerStatus, setTestTriggerStatus] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const { templates: tpls, triggers: trgs } = await initializeEmailSystem();
      setTemplates(tpls);
      setTriggers(trgs);

      // Load email delivery logs from Firestore
      const lSnap = await getDocs(collection(db, 'email_logs'));
      const logList = lSnap.docs.map(d => ({ id: d.id, ...d.data() } as EmailLog));
      // Sort newest first
      logList.sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
      setLogs(logList);
    } catch (err) {
      console.error("Failed to load email system data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveTemplate = async (updatedTemplate: EmailTemplate) => {
    try {
      await setDoc(doc(db, 'email_templates', updatedTemplate.id), {
        ...updatedTemplate,
        updatedAt: new Date().toISOString()
      });

      setTemplates(prev => {
        const exists = prev.some(t => t.id === updatedTemplate.id);
        if (exists) {
          return prev.map(t => t.id === updatedTemplate.id ? updatedTemplate : t);
        }
        return [updatedTemplate, ...prev];
      });

      setEditingTemplate(null);
      setIsCreatingNew(false);
    } catch (err) {
      console.error("Failed to save email template:", err);
      alert("Error saving template to Firestore.");
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this email template?")) {
      try {
        await deleteDoc(doc(db, 'email_templates', id));
        setTemplates(prev => prev.filter(t => t.id !== id));
      } catch (err) {
        console.error("Error deleting template:", err);
      }
    }
  };

  const handleUpdateTrigger = async (triggerId: string, templateId: string, isActive: boolean) => {
    try {
      const updatedTrigger: EmailTrigger = {
        id: triggerId,
        eventType: triggers.find(t => t.id === triggerId)?.eventType || 'account_signup',
        templateId,
        isActive,
        updatedAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'email_triggers', triggerId), updatedTrigger);

      setTriggers(prev => prev.map(t => t.id === triggerId ? updatedTrigger : t));
    } catch (err) {
      console.error("Failed to update trigger:", err);
    }
  };

  const handleTestSendFromBuilder = async (template: EmailTemplate, recipientEmail: string) => {
    try {
      const renderedHtml = renderTemplateToHtml(template, {
        userName: 'Test User',
        userEmail: recipientEmail,
        verificationLink: 'https://fantasyforge.shop/verify?token=demo-token',
        formTitle: 'Test Guild Survey',
        perkTitle: template.attachedPerk?.description || '100 Forge Embers',
        perkCode: typeof template.attachedPerk?.perkValue === 'string' ? template.attachedPerk.perkValue : 'GUILD-TEST-2026',
        orderId: 'ORD-TEST-991',
        orderTotal: '29.99'
      });

      const logId = `log-${Date.now()}`;
      const logEntry: EmailLog = {
        id: logId,
        triggerEvent: 'test_send',
        recipientEmail,
        templateId: template.id,
        templateName: template.name,
        subject: template.subject,
        renderedHtml,
        perkGranted: template.attachedPerk ? `${template.attachedPerk.perkType.toUpperCase()}: ${template.attachedPerk.perkValue}` : undefined,
        status: 'test',
        sentAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'email_logs', logId), logEntry);
      setLogs(prev => [logEntry, ...prev]);
      alert(`Test email rendered and log generated for ${recipientEmail}! Check the "In-App Delivery Logs" tab.`);
    } catch (err) {
      console.error("Failed to send test email:", err);
    }
  };

  const handleExecuteQuickTrigger = async () => {
    setTestTriggerStatus('Processing trigger event...');
    try {
      const res = await executeEmailTrigger(selectedTriggerEvent, {
        userName: testUserName,
        userEmail: testUserEmail,
        formTitle: 'General Guild Inquiry Form',
        orderId: 'FF-ORD-' + Math.floor(10000 + Math.random() * 90000),
        orderTotal: '49.99',
        orderSubtotal: '44.99'
      });

      if (res.success) {
        setTestTriggerStatus(`Success! Trigger "${res.templateName}" fired and logged.`);
        await loadData();
        setTimeout(() => {
          setTestTriggerStatus(null);
          setTestTriggerModalOpen(false);
        }, 1800);
      } else {
        setTestTriggerStatus('No active trigger found for this event type.');
      }
    } catch (err) {
      setTestTriggerStatus('Error executing trigger event.');
    }
  };

  const handleCreateNewTemplate = () => {
    const newTpl: EmailTemplate = {
      id: `tpl-${Date.now()}`,
      name: 'Custom New Email Template',
      subject: 'Welcome from Fantasy Forge {{user.email}}',
      category: 'custom',
      editorMode: 'visual',
      htmlContent: '',
      blocks: [
        {
          id: 'b1',
          type: 'header',
          title: 'FANTASY FORGE',
          content: 'Masterwork Apparel & Gear',
          styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '16px' }
        },
        {
          id: 'b2',
          type: 'text',
          title: 'Greetings Adventurer!',
          content: 'Thank you for connecting with Fantasy Forge. Check out your exclusive perks below.',
          styles: { backgroundColor: '#0F172A', textColor: '#FFFFFF', textAlign: 'center', padding: '20px' }
        },
        {
          id: 'b3',
          type: 'footer',
          content: '© 2026 Fantasy Forge Creations',
          styles: { backgroundColor: '#0F172A', textColor: '#94A3B8', textAlign: 'center', padding: '16px' }
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setEditingTemplate(newTpl);
    setIsCreatingNew(true);
  };

  // Filtered Templates
  const filteredTemplates = templates.filter(t => {
    const matchesCategory = categoryFilter === 'all' || t.category === categoryFilter;
    const matchesQuery = !searchQuery.trim() || 
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      t.subject.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  if (editingTemplate) {
    return (
      <AdminEmailBuilder
        template={editingTemplate}
        onSave={handleSaveTemplate}
        onCancel={() => {
          setEditingTemplate(null);
          setIsCreatingNew(false);
        }}
        onTestSend={handleTestSendFromBuilder}
      />
    );
  }

  return (
    <div className="space-y-6 pb-20 font-sans text-stone-900">
      {/* Top Console Header */}
      <div className="bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-750 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 flex items-center justify-center font-bold text-2xl shadow-xs shrink-0">
            ✉️
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-heading font-black text-stone-900 dark:text-stone-100">
                Email Template & Automation Builder
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                Live Firestore Engine
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Design visual & HTML email templates, assign automated triggers (Account Signup, Form Submit, Orders, Perk Drops), and inspect real-time delivery logs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('admin-open-onetime-codes'))}
            className="px-3.5 py-2 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-indigo-500/30"
          >
            <Gift size={14} className="text-indigo-400" />
            <span>One-Time Signup Codes & Ledger</span>
          </button>

          <button
            type="button"
            onClick={() => setTestTriggerModalOpen(true)}
            className="px-3.5 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-stone-200 dark:border-stone-700"
          >
            <Zap size={14} className="text-amber-500" />
            <span>Simulate Trigger Event</span>
          </button>

          <button
            type="button"
            onClick={handleCreateNewTemplate}
            className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-amber-500/20"
          >
            <Plus size={15} />
            <span>Create New Template</span>
          </button>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex items-center gap-2 p-1.5 bg-stone-100 dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab('templates')}
          className={`flex-1 py-2.5 px-4 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTab === 'templates'
              ? 'bg-white dark:bg-stone-850 text-stone-900 dark:text-stone-100 shadow-xs border border-stone-200/80 dark:border-stone-700'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
          }`}
        >
          <FileText size={15} className="text-amber-500" />
          <span>Saved Email Templates ({templates.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('triggers')}
          className={`flex-1 py-2.5 px-4 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTab === 'triggers'
              ? 'bg-white dark:bg-stone-850 text-stone-900 dark:text-stone-100 shadow-xs border border-stone-200/80 dark:border-stone-700'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
          }`}
        >
          <Zap size={15} className="text-amber-500" />
          <span>Automated Event Triggers ({triggers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`flex-1 py-2.5 px-4 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTab === 'logs'
              ? 'bg-white dark:bg-stone-850 text-stone-900 dark:text-stone-100 shadow-xs border border-stone-200/80 dark:border-stone-700'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
          }`}
        >
          <Inbox size={15} className="text-amber-500" />
          <span>In-App Delivery Logs ({logs.length})</span>
        </button>
      </div>

      {/* TAB 1: SAVED TEMPLATES GALLERY */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          {/* Category Filter & Search Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white dark:bg-stone-850 p-4 rounded-2xl border border-stone-200 dark:border-stone-750">
            <div className="md:col-span-6 relative">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search templates by title or subject line..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 outline-none focus:border-amber-500"
              />
            </div>

            <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
              {(['all', 'account', 'form', 'order', 'perk', 'custom'] as const).map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750 border border-stone-200 dark:border-stone-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Templates Grid */}
          {loading ? (
            <div className="py-16 text-center text-xs text-stone-400">Loading email templates...</div>
          ) : filteredTemplates.length === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-stone-850 rounded-3xl border border-dashed border-stone-200 dark:border-stone-750 space-y-2">
              <p className="text-xs font-bold text-stone-500">No email templates match your filter.</p>
              <button
                type="button"
                onClick={handleCreateNewTemplate}
                className="px-4 py-2 bg-amber-500 text-slate-950 text-xs font-black rounded-xl cursor-pointer"
              >
                + Create Template
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.map(tpl => (
                <div
                  key={tpl.id}
                  className="bg-white dark:bg-stone-850 p-5 rounded-3xl border border-stone-200 dark:border-stone-750 space-y-3.5 shadow-sm hover:border-amber-400 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] font-mono font-bold uppercase tracking-wider">
                        {tpl.category}
                      </span>
                      <span className="text-[10px] font-mono text-stone-400 capitalize">
                        {tpl.editorMode} mode
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-heading font-black text-stone-900 dark:text-stone-100 line-clamp-1">
                        {tpl.name}
                      </h4>
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 mt-1">
                        <strong>Subject:</strong> {tpl.subject}
                      </p>
                    </div>

                    {tpl.attachedPerk && (
                      <div className="p-2 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800/60 flex items-center gap-2 text-[11px] text-purple-950 dark:text-purple-300">
                        <Gift size={13} className="text-purple-500 shrink-0" />
                        <span className="truncate">
                          Perk: <strong>{tpl.attachedPerk.perkType.toUpperCase()}</strong> ({tpl.attachedPerk.perkValue})
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-stone-100 dark:border-stone-750 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingTemplate(tpl)}
                      className="flex-1 py-1.5 bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-500 text-white font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Edit3 size={13} /> Edit Builder
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 rounded-xl border border-stone-200 dark:border-stone-700 cursor-pointer"
                      title="Delete Template"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUTOMATED TRIGGERS MANAGER */}
      {activeTab === 'triggers' && (
        <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-stone-200 dark:border-stone-750 space-y-5 shadow-sm">
          <div className="border-b border-stone-100 dark:border-stone-750 pb-3">
            <h3 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Zap size={18} className="text-amber-500" />
              <span>Automated System Trigger Assignment Matrix</span>
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Connect customer actions (Account Signup, Form Submission, Order Confirmation, Perk Drop) to assigned email templates.
            </p>
          </div>

          <div className="space-y-3">
            {triggers.map(trg => {
              const assignedTemplate = templates.find(t => t.id === trg.templateId);

              return (
                <div 
                  key={trg.id}
                  className="p-4 bg-stone-50 dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
                      {trg.eventType === 'account_signup' && <UserPlus size={18} />}
                      {trg.eventType === 'form_submitted' && <FileText size={18} />}
                      {trg.eventType === 'order_placed' && <ShoppingBag size={18} />}
                      {trg.eventType === 'perk_drop' && <Gift size={18} />}
                    </div>
                    <div>
                      <h4 className="text-xs font-black uppercase text-stone-900 dark:text-stone-100 tracking-wider">
                        {trg.eventType.replace('_', ' ')} Event
                      </h4>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Assigned Template: <strong className="text-amber-600 dark:text-amber-400">{assignedTemplate?.name || 'Unassigned'}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <select
                      value={trg.templateId}
                      onChange={e => handleUpdateTrigger(trg.id, e.target.value, trg.isActive)}
                      className="px-3 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 outline-none"
                    >
                      {templates.map(tpl => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name} ({tpl.category})
                        </option>
                      ))}
                    </select>

                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={trg.isActive}
                        onChange={e => handleUpdateTrigger(trg.id, trg.templateId, e.target.checked)}
                        className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                      />
                      <span className={trg.isActive ? 'text-emerald-600 font-bold' : 'text-stone-400'}>
                        {trg.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: IN-APP DELIVERY LOGS */}
      {activeTab === 'logs' && (
        <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-stone-200 dark:border-stone-750 space-y-4 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-750">
            <div>
              <h3 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Inbox size={18} className="text-amber-500" />
                <span>In-App Delivery Activity Logs</span>
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Inspect test sends and real automated emails dispatched to customers.
              </p>
            </div>

            <button
              type="button"
              onClick={loadData}
              className="px-3 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-200 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin text-amber-500' : ''} />
              <span>Refresh Logs</span>
            </button>
          </div>

          {logs.length === 0 ? (
            <div className="py-16 text-center text-xs text-stone-400">
              No email delivery logs recorded yet. Trigger an event or run a Test Send in the builder to generate logs.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {logs.map(log => (
                <div
                  key={log.id}
                  className="p-3.5 bg-stone-50 dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                        log.status === 'delivered' 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}>
                        {log.status}
                      </span>
                      <span className="font-bold text-stone-900 dark:text-stone-100 font-mono">
                        {log.recipientEmail}
                      </span>
                      <span className="text-[10px] text-stone-400 flex items-center gap-1">
                        <Clock size={11} /> {new Date(log.sentAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-stone-600 dark:text-stone-300 font-medium">
                      Subject: <strong>{log.subject}</strong> (Event: <code className="text-amber-600">{log.triggerEvent}</code>)
                    </p>
                    {log.perkGranted && (
                      <p className="text-[11px] text-purple-600 dark:text-purple-400 font-bold">
                        🎁 Perk Awarded: {log.perkGranted}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedLog(log)}
                    className="px-3 py-1.5 bg-slate-900 dark:bg-amber-600 text-white font-bold text-xs rounded-xl cursor-pointer shrink-0 flex items-center gap-1"
                  >
                    <Eye size={12} /> View Rendered
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Rendered Log Modal Preview */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-stone-200 dark:border-stone-750 max-w-2xl w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-700 pb-3">
              <div>
                <h3 className="text-base font-heading font-black text-stone-900 dark:text-stone-100">
                  Rendered Email Delivery Inspection
                </h3>
                <p className="text-xs text-stone-500 font-mono mt-0.5">To: {selectedLog.recipientEmail} · {selectedLog.sentAt}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div 
              className="p-4 bg-slate-950 rounded-2xl overflow-y-auto max-h-[500px]"
              dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(selectedLog.renderedHtml) }}
            />
          </div>
        </div>
      )}

      {/* Trigger Event Simulation Modal */}
      {testTriggerModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-stone-200 dark:border-stone-750 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Zap size={18} className="text-amber-500" />
                <span>Simulate Automated Trigger</span>
              </h3>
              <button
                type="button"
                onClick={() => setTestTriggerModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                  Trigger Event Type
                </label>
                <select
                  value={selectedTriggerEvent}
                  onChange={e => setSelectedTriggerEvent(e.target.value as any)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                >
                  <option value="account_signup">Account Signup & Verification</option>
                  <option value="form_submitted">Form Submission + Bonus Perk</option>
                  <option value="order_placed">Order Confirmation Receipt</option>
                  <option value="perk_drop">Special Perk & Ember Drop</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                  Target Recipient Email
                </label>
                <input
                  type="email"
                  value={testUserEmail}
                  onChange={e => setTestUserEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono font-bold outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                  User Display Name
                </label>
                <input
                  type="text"
                  value={testUserName}
                  onChange={e => setTestUserName(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                />
              </div>

              {testTriggerStatus && (
                <div className="p-2.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-xl text-xs font-bold">
                  {testTriggerStatus}
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setTestTriggerModalOpen(false)}
                className="px-4 py-2 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteQuickTrigger}
                className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Zap size={14} /> Fire Trigger Event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
