import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  CheckCircle2, 
  Upload, 
  Star, 
  ChevronRight, 
  ChevronLeft, 
  AlertCircle, 
  Loader2, 
  FileText, 
  X, 
  Sparkles,
  Paperclip,
  Mail
} from 'lucide-react';
import { collection, addDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Widget } from './PageBuilder';
import { executeEmailTrigger } from '../utils/emailEngine';
import { FormFieldConfig, FormSubmission } from '../types';
import { cn } from '../lib/utils';
import { compressImage } from '../utils/imageCompressor';
import { useTheme } from '../context/ThemeContext';
import { sendFormConfirmationEmail } from '../lib/receiptEmailService';
import { issueOneTimeSignupCode, OneTimeGeneratedCode } from '../lib/oneTimeDiscountCodes';

interface FormWidgetRendererProps {
  widget: Widget;
  pageId?: string;
  onSubmitted?: (submission: FormSubmission) => void;
  className?: string;
}

export default function FormWidgetRenderer({ widget, pageId = 'custom', onSubmitted, className = '' }: FormWidgetRendererProps) {
  const fields = widget.formFields || [];
  const steps = widget.formSteps || [];
  const isMultiStep = steps.length > 1;

  const [currentStep, setCurrentStep] = useState<number>(0);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [fileAttachments, setFileAttachments] = useState<Record<string, { name: string; url: string; size?: string }>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [dispatchedEmailRecipient, setDispatchedEmailRecipient] = useState<string | null>(null);
  const [oneTimeCodeResult, setOneTimeCodeResult] = useState<{
    success: boolean;
    alreadyIssued?: boolean;
    codeRecord?: OneTimeGeneratedCode;
    message: string;
  } | null>(null);

  // Get current step's fields
  const visibleFieldsForCurrentStep = fields.filter(f => {
    // Filter by step index if multi-step
    const stepMatch = isMultiStep ? (f.stepIndex === currentStep || (f.stepIndex === undefined && currentStep === 0)) : true;
    if (!stepMatch) return false;

    // Check conditional visibility rule
    if (f.conditionalFieldId && f.conditionalValue) {
      const parentVal = formData[f.conditionalFieldId];
      if (Array.isArray(parentVal)) {
        return parentVal.includes(f.conditionalValue);
      }
      return parentVal === f.conditionalValue;
    }
    return true;
  });

  const handleInputChange = (fieldId: string, val: any) => {
    setFormData(prev => ({ ...prev, [fieldId]: val }));
    if (fieldErrors[fieldId]) {
      setFieldErrors(prev => {
        const updated = { ...prev };
        delete updated[fieldId];
        return updated;
      });
    }
  };

  const handleCheckboxToggle = (fieldId: string, option: string) => {
    setFormData(prev => {
      const currentList: string[] = Array.isArray(prev[fieldId]) ? prev[fieldId] : [];
      if (currentList.includes(option)) {
        return { ...prev, [fieldId]: currentList.filter(o => o !== option) };
      } else {
        return { ...prev, [fieldId]: [...currentList, option] };
      }
    });
    if (fieldErrors[fieldId]) {
      setFieldErrors(prev => {
        const updated = { ...prev };
        delete updated[fieldId];
        return updated;
      });
    }
  };

  const handleFileUpload = async (fieldId: string, file: File) => {
    if (!file) return;
    try {
      let dataUrl = '';
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImage(file, 1200, 0.82);
      } else {
        dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      const sizeStr = (file.size / 1024 / 1024).toFixed(2) + ' MB';
      setFileAttachments(prev => ({
        ...prev,
        [fieldId]: { name: file.name, url: dataUrl, size: sizeStr }
      }));
      setFormData(prev => ({ ...prev, [fieldId]: file.name }));

      if (fieldErrors[fieldId]) {
        setFieldErrors(prev => {
          const updated = { ...prev };
          delete updated[fieldId];
          return updated;
        });
      }
    } catch (err) {
      console.error("File processing failed:", err);
      setFieldErrors(prev => ({ ...prev, [fieldId]: "Failed to process uploaded file." }));
    }
  };

  const validateStep = (stepIdx: number): boolean => {
    const errors: Record<string, string> = {};
    const stepFields = fields.filter(f => {
      const match = isMultiStep ? (f.stepIndex === stepIdx || (f.stepIndex === undefined && stepIdx === 0)) : true;
      if (!match) return false;
      if (f.conditionalFieldId && f.conditionalValue) {
        const parentVal = formData[f.conditionalFieldId];
        if (Array.isArray(parentVal)) {
          return parentVal.includes(f.conditionalValue);
        }
        return parentVal === f.conditionalValue;
      }
      return true;
    });

    for (const f of stepFields) {
      if (f.required) {
        const val = formData[f.id];
        if (f.type === 'checkbox') {
          if (!Array.isArray(val) || val.length === 0) {
            errors[f.id] = `${f.label} is required (select at least one option).`;
          }
        } else if (f.type === 'file') {
          if (!fileAttachments[f.id] && !val) {
            errors[f.id] = `Please upload a file for ${f.label}.`;
          }
        } else if (val === undefined || val === null || String(val).trim() === '') {
          errors[f.id] = `${f.label} is required.`;
        } else if (f.type === 'email') {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(String(val).trim())) {
            errors[f.id] = `Please enter a valid email address.`;
          }
        }
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, steps.length - 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!validateStep(currentStep)) return;

    setIsSubmitting(true);

    try {
      const user = auth.currentUser;
      const attachmentsList = Object.values(fileAttachments);

      // Detect submitter email address from authentication or input fields
      const submitterEmail = (
        user?.email || 
        formData.email || 
        formData.user_email || 
        formData.f_email || 
        formData['Email Address'] || 
        formData['Your Email'] || 
        formData['email_address'] || 
        null
      );

      const assignedTemplate = widget.assignedEmailTemplateId || null;
      let emailDispatched = false;

      // If opt-in One-Time Signup Discount Code is enabled on this form widget, generate & email the bound code
      if (widget.issueOneTimeCode && submitterEmail) {
        try {
          const otRes = await issueOneTimeSignupCode({
            email: submitterEmail,
            name: formData.name || formData.fullName || formData['Your Name'] || undefined,
            campaignId: widget.oneTimeCampaignId || 'camp-landing-welcome-15',
            source: widget.title || 'Landing Page Form',
            pageId,
            formId: widget.id,
            emailTemplateIdOverride: assignedTemplate || undefined,
          });
          setOneTimeCodeResult(otRes);
          if (otRes.success) {
            emailDispatched = true;
            setDispatchedEmailRecipient(submitterEmail);
          }
        } catch (otErr) {
          console.warn("One-time signup code dispatch warning:", otErr);
        }
      } else if (assignedTemplate && submitterEmail) {
        // Dispatch assigned auto-responder email if template ID is configured and recipient email is present
        try {
          const emailRes = await sendFormConfirmationEmail({
            templateId: assignedTemplate,
            to: submitterEmail,
            name: formData.name || formData.fullName || formData['Your Name'] || 'Adventurer',
            formTitle: widget.title || 'Form Submission',
            pageId,
            formData,
            fileAttachments: attachmentsList
          });
          if (emailRes.success) {
            emailDispatched = true;
            setDispatchedEmailRecipient(submitterEmail);
          }
        } catch (emailErr) {
          console.warn("Auto-responder confirmation email failed to dispatch:", emailErr);
        }
      }

      const payload: FormSubmission = {
        formId: widget.id,
        formTitle: widget.title || 'Form Submission',
        pageId,
        data: formData,
        status: 'new',
        userUid: user ? user.uid : null,
        userEmail: submitterEmail,
        notificationEmail: widget.notificationEmail || 'sithknight2@gmail.com',
        assignedEmailTemplateId: assignedTemplate,
        confirmationEmailSent: emailDispatched,
        submittedAt: new Date().toISOString(),
        ...(attachmentsList.length > 0 ? { fileAttachments: attachmentsList } : {})
      };

      // 1. Write to Firestore `form_submissions` collection
      try {
        await addDoc(collection(db, 'form_submissions'), payload);
        executeEmailTrigger('form_submitted', {
          userUid: user?.uid,
          userEmail: submitterEmail,
          formTitle: widget.title || 'Custom Form',
          formId: widget.id
        }).catch(() => {});
      } catch (firestoreErr) {
        console.warn("Firestore write failed, writing local backup:", firestoreErr);
      }

      // 2. Local Storage resilience backup
      try {
        const rawLocal = localStorage.getItem('form_submissions_local_backup');
        const existing: FormSubmission[] = rawLocal ? JSON.parse(rawLocal) : [];
        existing.unshift(payload);
        localStorage.setItem('form_submissions_local_backup', JSON.stringify(existing.slice(0, 50)));
      } catch (localErr) {
        console.warn("Local storage backup failed:", localErr);
      }

      // 3. Webhook dispatch (with native Discord Embed support if Discord webhook)
      if (widget.webhookUrl) {
        try {
          let bodyData: any = payload;
          const isDiscord = widget.webhookUrl.includes('discord.com/api/webhooks') || widget.webhookUrl.includes('discordapp.com/api/webhooks');
          
          if (isDiscord) {
            const embedFields = fields.map(f => {
              const val = formData[f.id];
              let displayVal = 'N/A';
              if (Array.isArray(val)) displayVal = val.join(', ');
              else if (val !== undefined && val !== null && String(val).trim() !== '') displayVal = String(val);
              return {
                name: f.label || f.id,
                value: displayVal.length > 1000 ? displayVal.slice(0, 997) + '...' : displayVal,
                inline: true
              };
            });

            if (attachmentsList.length > 0) {
              embedFields.push({
                name: "📎 Attachments",
                value: attachmentsList.map(a => `${a.name} (${a.size || 'File'})`).join('\n'),
                inline: false
              });
            }

            bodyData = {
              username: "Fantasy Forge Guild Webhook",
              avatar_url: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=120&auto=format&fit=crop",
              embeds: [
                {
                  title: `📥 New Submission: ${widget.title || 'Guild Form'}`,
                  description: `A new inquiry was submitted on the **${pageId}** page.`,
                  color: 14256134, // Warm gold / amber
                  fields: [
                    { name: "Submitter Email", value: payload.userEmail || "Anonymous / Not provided", inline: true },
                    { name: "Target Notification Email", value: payload.notificationEmail || "sithknight2@gmail.com", inline: true },
                    ...embedFields
                  ],
                  footer: { text: "Fantasy Forge Guild Inquiries System" },
                  timestamp: payload.submittedAt
                }
              ]
            };
          }

          fetch(widget.webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyData)
          }).catch(err => console.warn("Webhook dispatch warning:", err));
        } catch (webhookErr) {
          console.warn("Webhook dispatch error:", webhookErr);
        }
      }

      if (onSubmitted) {
        onSubmitted(payload);
      }

      setIsSubmitted(true);
    } catch (err: any) {
      console.error("Submission failed:", err);
      setSubmitError(err?.message || "Failed to deliver submission. Please check your connection.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setFormData({});
    setFileAttachments({});
    setFieldErrors({});
    setCurrentStep(0);
    setIsSubmitted(false);
    setSubmitError('');
    setDispatchedEmailRecipient(null);
    setOneTimeCodeResult(null);
  };

  let isDarkTheme = false;
  try {
    const themeCtx = useTheme();
    isDarkTheme = themeCtx?.isDark ?? false;
  } catch {
    isDarkTheme = false;
  }

  const rawBg = (widget.backgroundColor || '').trim().toLowerCase();
  const rawText = (widget.textColor || '').trim().toLowerCase();

  const isDefaultLightBg = !rawBg || ['#faf8f5', '#ffffff', '#fcfbf9', '#fff', '#fafafa', 'white'].includes(rawBg);
  const isDefaultDarkText = !rawText || ['#1c1917', '#000000', '#111827', '#0f172a', '#171513', 'black'].includes(rawText);

  // Compute section style without breaking dark mode
  const sectionStyle: React.CSSProperties = {};
  if (!isDefaultLightBg) {
    if (!isDarkTheme) {
      sectionStyle.backgroundColor = widget.backgroundColor;
    }
  }
  if (!isDefaultDarkText) {
    if (!isDarkTheme) {
      sectionStyle.color = widget.textColor;
    }
  }

  return (
    <section 
      style={sectionStyle}
      className={cn(
        "py-12 px-4 sm:px-6 md:px-8 rounded-3xl border shadow-sm my-6 transition-colors duration-200",
        isDefaultLightBg 
          ? "bg-[#FCFBF9] dark:bg-stone-900/95 border-stone-200/80 dark:border-stone-800 text-stone-900 dark:text-stone-100" 
          : "border-stone-200/80 dark:border-stone-800 text-stone-900 dark:text-stone-100",
        className
      )}
    >
      <div className="max-w-3xl mx-auto space-y-6">
        
        {/* Form Title & Subtitle */}
        <div className="text-center space-y-2">
          {widget.title && (
            <h2 className="text-2xl sm:text-3xl font-black font-heading tracking-tight text-stone-900 dark:text-stone-100">
              {widget.title}
            </h2>
          )}
          {widget.subtitle && (
            <p className="text-sm text-stone-600 dark:text-stone-300 max-w-xl mx-auto font-sans leading-relaxed">
              {widget.subtitle}
            </p>
          )}
        </div>

        {/* Multi-Step Wizard Progress Stepper */}
        {isMultiStep && !isSubmitted && (
          <div className="py-2">
            <div className="flex items-center justify-between max-w-md mx-auto relative mb-2">
              <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-stone-300 dark:bg-stone-700 -translate-y-1/2 z-0" />
              <div 
                className="absolute top-1/2 left-0 h-0.5 bg-amber-500 transition-all duration-300 -translate-y-1/2 z-0" 
                style={{ width: `${(currentStep / (steps.length - 1)) * 100}%` }}
              />

              {steps.map((stepTitle, idx) => {
                const isCompleted = idx < currentStep;
                const isCurrent = idx === currentStep;

                return (
                  <div key={`step-${idx}`} className="relative z-10 flex flex-col items-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (idx < currentStep) setCurrentStep(idx);
                      }}
                      disabled={idx > currentStep}
                      className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-xs transition-all shadow-sm cursor-pointer",
                        isCompleted
                          ? "bg-amber-500 text-slate-950 ring-2 ring-amber-400"
                          : isCurrent
                            ? "bg-stone-900 text-white dark:bg-amber-500 dark:text-slate-950 ring-4 ring-amber-500/30 font-black scale-110"
                            : "bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-700"
                      )}
                    >
                      {isCompleted ? <CheckCircle2 size={16} /> : idx + 1}
                    </button>
                    <span className={cn(
                      "text-[10px] font-bold mt-1.5 hidden sm:block max-w-[80px] text-center truncate",
                      isCurrent ? "font-black text-amber-600 dark:text-amber-400" : "text-stone-500 dark:text-stone-400"
                    )}>
                      {stepTitle}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Success View */}
        {isSubmitted ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-8 sm:p-12 text-center bg-white dark:bg-stone-900/90 rounded-2xl border border-emerald-500/30 dark:border-emerald-500/40 shadow-lg space-y-4"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto ring-8 ring-emerald-500/10">
              <CheckCircle2 size={36} />
            </div>

            <h3 className="text-xl sm:text-2xl font-black font-heading text-stone-900 dark:text-stone-100">
              Submission Received!
            </h3>

            <p className="text-sm text-stone-600 dark:text-stone-300 max-w-md mx-auto leading-relaxed font-sans">
              {widget.successMessage || "Your submission has been safely recorded in our guild archives. Thank you for reaching out!"}
            </p>

            {oneTimeCodeResult && (
              <div
                className={cn(
                  "max-w-md mx-auto p-4 rounded-2xl border text-left space-y-2",
                  oneTimeCodeResult.success
                    ? "bg-amber-500/10 border-amber-500/40 text-amber-950 dark:text-amber-100"
                    : "bg-rose-500/10 border-rose-500/40 text-rose-900 dark:text-rose-200"
                )}
              >
                {oneTimeCodeResult.success && oneTimeCodeResult.codeRecord ? (
                  <>
                    <div className="text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      🎁 Your Single-Use Signup Discount Code
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-slate-900 text-amber-300 font-mono font-black text-base px-3.5 py-2 rounded-xl border border-amber-500/40">
                      <span>{oneTimeCodeResult.codeRecord.code}</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(oneTimeCodeResult.codeRecord!.code)}
                        className="text-[10px] uppercase tracking-wider px-2 py-1 rounded bg-amber-500 text-slate-950 font-black"
                      >
                        Copy
                      </button>
                    </div>
                    <p className="text-xs opacity-90">
                      Emailed to <strong className="font-mono">{oneTimeCodeResult.codeRecord.recipientEmail}</strong>. Must be redeemed using this exact email at checkout (valid for one use only).
                    </p>
                  </>
                ) : (
                  <p className="text-xs font-semibold">{oneTimeCodeResult.message}</p>
                )}
              </div>
            )}

            {dispatchedEmailRecipient && (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-semibold max-w-md mx-auto">
                <Mail size={14} className="text-emerald-500 shrink-0" />
                <span>Confirmation transcript dispatched to <strong className="font-mono">{dispatchedEmailRecipient}</strong></span>
              </div>
            )}

            <div className="pt-4">
              <button
                type="button"
                onClick={handleResetForm}
                className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md active:scale-95 cursor-pointer inline-flex items-center gap-2"
              >
                <Sparkles size={14} />
                <span>Submit Another Response</span>
              </button>
            </div>
          </motion.div>
        ) : (
          /* Main Form Fields Container */
          <form onSubmit={handleSubmit} className="space-y-5 bg-white/90 dark:bg-stone-950/80 p-6 sm:p-8 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm backdrop-blur-xs">
            
            {submitError && (
              <div className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            {visibleFieldsForCurrentStep.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 text-center py-6">No fields configured for this section.</p>
            ) : (
              visibleFieldsForCurrentStep.map(field => {
                const error = fieldErrors[field.id];

                return (
                  <div key={field.id} className="space-y-1.5 text-left">
                    <label className="block text-xs font-bold text-stone-800 dark:text-stone-200">
                      {field.label}
                      {field.required && <span className="text-amber-500 font-extrabold ml-1">*</span>}
                    </label>

                    {/* FIELD TYPE: Text, Email, Phone, Date */}
                    {['text', 'email', 'phone', 'date'].includes(field.type) && (
                      <input
                        type={field.type === 'phone' ? 'tel' : field.type}
                        value={formData[field.id] || ''}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        placeholder={field.placeholder || ''}
                        className={cn(
                          "w-full bg-stone-50 dark:bg-stone-900 border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 dark:focus:border-amber-500 transition-all text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500",
                          field.type === 'date' && "dark:[color-scheme:dark]",
                          error ? "border-red-500 focus:ring-red-500" : "border-stone-200 dark:border-stone-750 hover:border-stone-300 dark:hover:border-stone-650"
                        )}
                      />
                    )}

                    {/* FIELD TYPE: Textarea */}
                    {field.type === 'textarea' && (
                      <textarea
                        rows={4}
                        value={formData[field.id] || ''}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        placeholder={field.placeholder || ''}
                        className={cn(
                          "w-full bg-stone-50 dark:bg-stone-900 border rounded-xl px-3.5 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 dark:focus:border-amber-500 transition-all text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500",
                          error ? "border-red-500 focus:ring-red-500" : "border-stone-200 dark:border-stone-750 hover:border-stone-300 dark:hover:border-stone-650"
                        )}
                      />
                    )}

                    {/* FIELD TYPE: Select Dropdown */}
                    {field.type === 'select' && (
                      <select
                        value={formData[field.id] || ''}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        className={cn(
                          "w-full bg-stone-50 dark:bg-stone-900 border rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 dark:focus:border-amber-500 transition-all text-stone-900 dark:text-stone-100 cursor-pointer",
                          error ? "border-red-500 focus:ring-red-500" : "border-stone-200 dark:border-stone-750 hover:border-stone-300 dark:hover:border-stone-650"
                        )}
                      >
                        <option value="" className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">-- Choose an option --</option>
                        {(field.options || []).map((opt, oIdx) => (
                          <option key={`${field.id}-opt-${oIdx}`} value={opt} className="bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100">
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}

                    {/* FIELD TYPE: Radio Options */}
                    {field.type === 'radio' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {(field.options || []).map((opt, oIdx) => {
                          const isChecked = formData[field.id] === opt;
                          return (
                            <label
                              key={`${field.id}-radio-${oIdx}`}
                              className={cn(
                                "flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer",
                                isChecked
                                  ? "bg-amber-500/10 dark:bg-amber-500/20 border-amber-500 dark:border-amber-500 text-amber-900 dark:text-amber-200 font-bold ring-1 ring-amber-500/30"
                                  : "bg-stone-50 dark:bg-stone-900/90 border-stone-200 dark:border-stone-750 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-850 hover:border-stone-300 dark:hover:border-stone-650"
                              )}
                            >
                              <input
                                type="radio"
                                name={field.id}
                                value={opt}
                                checked={isChecked}
                                onChange={() => handleInputChange(field.id, opt)}
                                className="accent-amber-500 dark:accent-amber-400 cursor-pointer"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {/* FIELD TYPE: Checkbox Options */}
                    {field.type === 'checkbox' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {(field.options || []).map((opt, oIdx) => {
                          const selectedList: string[] = Array.isArray(formData[field.id]) ? formData[field.id] : [];
                          const isChecked = selectedList.includes(opt);

                          return (
                            <label
                              key={`${field.id}-check-${oIdx}`}
                              className={cn(
                                "flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer",
                                isChecked
                                  ? "bg-amber-500/10 dark:bg-amber-500/20 border-amber-500 dark:border-amber-500 text-amber-900 dark:text-amber-200 font-bold ring-1 ring-amber-500/30"
                                  : "bg-stone-50 dark:bg-stone-900/90 border-stone-200 dark:border-stone-750 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-850 hover:border-stone-300 dark:hover:border-stone-650"
                              )}
                            >
                              <input
                                type="checkbox"
                                value={opt}
                                checked={isChecked}
                                onChange={() => handleCheckboxToggle(field.id, opt)}
                                className="accent-amber-500 dark:accent-amber-400 cursor-pointer rounded-xs"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {/* FIELD TYPE: Rating Stars */}
                    {field.type === 'rating' && (
                      <div className="flex items-center gap-2 pt-1">
                        {[1, 2, 3, 4, 5].map((starVal) => {
                          const currentRating = Number(formData[field.id] || 0);
                          const isFilled = starVal <= currentRating;

                          return (
                            <button
                              key={`star-${starVal}`}
                              type="button"
                              onClick={() => handleInputChange(field.id, starVal)}
                              className="p-1 hover:scale-110 transition-transform cursor-pointer focus:outline-none"
                              title={`${starVal} out of 5 stars`}
                            >
                              <Star
                                size={22}
                                className={cn(
                                  "transition-colors",
                                  isFilled ? "fill-amber-400 text-amber-400" : "text-stone-300 dark:text-stone-700 hover:text-amber-400/60"
                                )}
                              />
                            </button>
                          );
                        })}
                        {formData[field.id] && (
                          <span className="text-xs font-bold text-amber-500 ml-2 font-mono">
                            {formData[field.id]} / 5 Stars
                          </span>
                        )}
                      </div>
                    )}

                    {/* FIELD TYPE: File Upload */}
                    {field.type === 'file' && (
                      <div className="pt-1">
                        {fileAttachments[field.id] ? (
                          <div className="flex items-center justify-between p-3 bg-stone-100 dark:bg-stone-850 rounded-xl border border-stone-200 dark:border-stone-750">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Paperclip size={16} className="text-amber-500 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate text-stone-900 dark:text-stone-100">
                                  {fileAttachments[field.id].name}
                                </p>
                                <p className="text-[10px] text-stone-500 dark:text-stone-400 font-mono">
                                  {fileAttachments[field.id].size || 'Uploaded'}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setFileAttachments(prev => {
                                  const next = { ...prev };
                                  delete next[field.id];
                                  return next;
                                });
                                setFormData(prev => {
                                  const next = { ...prev };
                                  delete next[field.id];
                                  return next;
                                });
                              }}
                              className="p-1 text-stone-400 hover:text-red-500 dark:hover:text-red-400 transition-colors cursor-pointer"
                              title="Remove file"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ) : (
                          <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-amber-500 dark:hover:border-amber-400 rounded-xl bg-stone-50 dark:bg-stone-900/60 transition-colors cursor-pointer group">
                            <Upload size={20} className="text-stone-400 dark:text-stone-500 group-hover:text-amber-500 dark:group-hover:text-amber-400 mb-1 transition-colors" />
                            <span className="text-xs font-bold text-stone-700 dark:text-stone-200 group-hover:text-amber-600 dark:group-hover:text-amber-300 transition-colors">
                              Click to upload or drag & drop file
                            </span>
                            <span className="text-[10px] text-stone-400 dark:text-stone-500 mt-0.5 font-mono">
                              Supports PNG, WebP, JPG, or PDF (Max 10MB)
                            </span>
                            <input
                              type="file"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleFileUpload(field.id, file);
                              }}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    )}

                    {field.helpText && (
                      <p className="text-[10px] text-stone-500 dark:text-stone-400 font-sans">
                        {field.helpText}
                      </p>
                    )}

                    {error && (
                      <p className="text-[11px] font-bold text-red-600 dark:text-red-400 flex items-center gap-1 mt-0.5">
                        <AlertCircle size={12} />
                        <span>{error}</span>
                      </p>
                    )}
                  </div>
                );
              })
            )}

            {/* Stepper Controls & Submit Buttons */}
            <div className="pt-4 flex items-center justify-between gap-3 border-t border-stone-200/80 dark:border-stone-800">
              {isMultiStep && currentStep > 0 ? (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="px-4 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-stone-200 dark:border-stone-700"
                >
                  <ChevronLeft size={14} />
                  <span>Previous</span>
                </button>
              ) : <div />}

              {isMultiStep && currentStep < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-1.5 ml-auto"
                >
                  <span>Next Section</span>
                  <ChevronRight size={14} />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer flex items-center gap-2 ml-auto"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Dispatching Submission...</span>
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      <span>{widget.submitButtonText || 'Submit Form'}</span>
                    </>
                  )}
                </button>
              )}
            </div>

          </form>
        )}

      </div>
    </section>
  );
}
