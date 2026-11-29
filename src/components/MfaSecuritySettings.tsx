import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Shield, 
  ShieldCheck, 
  ShieldAlert, 
  QrCode, 
  Key, 
  Copy, 
  Check, 
  Download, 
  AlertTriangle, 
  Loader2, 
  Trash2, 
  RefreshCw, 
  Lock, 
  Smartphone,
  Fingerprint,
  Sparkles,
  Laptop,
  CheckCircle2,
  HelpCircle,
  Plus
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { generateMfaSecret, verifyTotpToken, MfaSetupData } from '../lib/mfa';
import { isPasskeySupported, getDefaultDeviceName } from '../lib/passkey';
import { PasskeyCredential } from '../types';

export default function MfaSecuritySettings() {
  const { 
    user, 
    profile, 
    enableMfa, 
    disableMfa, 
    registerUserPasskey, 
    deleteUserPasskey, 
    verifyPasskeySession 
  } = useFirebase();

  // Active Tab
  const [activeTab, setActiveTab] = useState<'passkeys' | 'totp'>('passkeys');

  // Passkey State
  const [passkeySupported, setPasskeySupported] = useState<boolean>(true);
  const [showAddPasskeyModal, setShowAddPasskeyModal] = useState(false);
  const [passkeyCustomName, setPasskeyCustomName] = useState('');
  const [addingPasskey, setAddingPasskey] = useState(false);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);
  const [passkeySuccessMsg, setPasskeySuccessMsg] = useState<string | null>(null);
  const [testingPasskey, setTestingPasskey] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  // Setup Wizard States (TOTP)
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [setupStep, setSetupStep] = useState<1 | 2 | 3>(1);
  const [setupData, setSetupData] = useState<MfaSetupData | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [saving, setSaving] = useState(false);

  // Disable States
  const [isDisabling, setIsDisabling] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [disableError, setDisableError] = useState<string | null>(null);
  const [disablingLoading, setDisablingLoading] = useState(false);

  // View Backup Codes States
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupVerifyCode, setBackupVerifyCode] = useState('');
  const [backupCodesVerified, setBackupCodesVerified] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);

  const registeredPasskeys: PasskeyCredential[] = profile?.passkeys || [];
  const isTotpEnabled = Boolean(profile?.mfaSecret);
  const isMfaActive = profile?.mfaEnabled === true || registeredPasskeys.length > 0;

  useEffect(() => {
    isPasskeySupported().then(supported => {
      setPasskeySupported(supported);
    });
  }, []);

  const handleOpenAddPasskey = () => {
    setPasskeyCustomName(getDefaultDeviceName());
    setPasskeyError(null);
    setShowAddPasskeyModal(true);
  };

  const handleRegisterPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasskeyError(null);
    setAddingPasskey(true);
    try {
      const res = await registerUserPasskey(passkeyCustomName);
      if (res.success) {
        setShowAddPasskeyModal(false);
        setPasskeySuccessMsg(`Passkey "${passkeyCustomName}" registered successfully!`);
        setTimeout(() => setPasskeySuccessMsg(null), 4000);
      } else {
        setPasskeyError(res.error || 'Failed to register passkey.');
      }
    } catch (err: any) {
      setPasskeyError(err.message || 'Passkey creation failed.');
    } finally {
      setAddingPasskey(false);
    }
  };

  const handleDeletePasskey = async (id: string, name: string) => {
    if (!window.confirm(`Remove passkey "${name}" from your account?`)) return;
    const res = await deleteUserPasskey(id);
    if (!res.success) {
      alert(res.error || 'Failed to remove passkey.');
    }
  };

  const handleTestPasskey = async () => {
    setTestingPasskey(true);
    setTestResult(null);
    try {
      const res = await verifyPasskeySession();
      if (res.success) {
        setTestResult('Passkey verification verified successfully! Biometrics confirmed.');
      } else {
        setTestResult(res.error || 'Passkey test failed.');
      }
    } catch (err: any) {
      setTestResult(err.message || 'Passkey verification failed.');
    } finally {
      setTestingPasskey(false);
      setTimeout(() => setTestResult(null), 5000);
    }
  };

  const startSetupWizard = async () => {
    setSetupError(null);
    setVerificationCode('');
    setSetupStep(1);
    setIsSettingUp(true);
    try {
      const data = await generateMfaSecret(user?.email || 'adventurer@fantasyforge.com');
      setSetupData(data);
    } catch (err: any) {
      setSetupError('Failed to initialize Authenticator setup.');
    }
  };

  const handleVerifyStep2 = () => {
    if (!setupData) return;
    setSetupError(null);
    const clean = verificationCode.replace(/\s+/g, '').trim();
    if (clean.length !== 6) {
      setSetupError('Please enter a full 6-digit code from your authenticator app.');
      return;
    }

    const isValid = verifyTotpToken(setupData.secret, clean, user?.email || undefined);
    if (!isValid) {
      setSetupError('Invalid code. Please check that your device clock is accurate and try again.');
      return;
    }

    setSetupStep(3);
  };

  const handleCompleteActivation = async () => {
    if (!setupData) return;
    setSaving(true);
    setSetupError(null);
    try {
      await enableMfa(setupData.secret, setupData.backupCodes);
      setIsSettingUp(false);
      setSetupData(null);
    } catch (err: any) {
      setSetupError(err?.message || 'Failed to finalize 2FA activation in your profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyKey = () => {
    if (!setupData) return;
    navigator.clipboard.writeText(setupData.secret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleCopyBackupCodes = (codes: string[]) => {
    navigator.clipboard.writeText(codes.join('\n'));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  };

  const handleDownloadBackupCodes = (codes: string[]) => {
    const text = `FANTASY FORGE CREATIONS - EMERGENCY 2FA BACKUP RECOVERY CODES\nAccount: ${user?.email}\nGenerated: ${new Date().toLocaleString()}\n\nEach code can be used ONCE to log into your account if you lose your authenticator app:\n\n` +
      codes.map((c, i) => `${i + 1}. ${c}`).join('\n') +
      '\n\nKeep these codes in a secure, confidential place (e.g. password manager or encrypted drive).';
    
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fantasy-forge-backup-codes-${user?.email || 'account'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setDisableError(null);
    setDisablingLoading(true);
    try {
      const res = await disableMfa(disableCode);
      if (res.success) {
        setIsDisabling(false);
        setDisableCode('');
      } else {
        setDisableError(res.error || 'Invalid 6-digit code.');
      }
    } catch (err: any) {
      setDisableError(err?.message || 'Failed to disable 2FA.');
    } finally {
      setDisablingLoading(false);
    }
  };

  const handleVerifyForBackupCodes = (e: React.FormEvent) => {
    e.preventDefault();
    setBackupError(null);
    if (!profile?.mfaSecret) return;
    
    const isValid = verifyTotpToken(profile.mfaSecret, backupVerifyCode.trim(), user?.email || undefined);
    if (isValid) {
      setBackupCodesVerified(true);
    } else {
      setBackupError('Invalid 6-digit Authenticator code. Please try again.');
    }
  };

  return (
    <div id="mfa-security-section" className="bg-white rounded-3xl border border-gray-100 p-6 md:p-8 shadow-xs space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            isMfaActive 
              ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-200' 
              : 'bg-amber-500/10 text-amber-600 border border-amber-200'
          }`}>
            {isMfaActive ? (
              <ShieldCheck size={24} className="stroke-[2.5]" />
            ) : (
              <ShieldAlert size={24} className="stroke-[2.5]" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-black text-gray-900 text-lg">
                Account Security & Authentication
              </h3>
              {isMfaActive ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <Check size={10} className="stroke-[3]" /> Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                  Recommended
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-1 max-w-xl">
              Secure your account, saved family vault, and creator kickbacks with <strong>Passkeys (Touch ID / Face ID / Windows Hello)</strong> or <strong>LastPass & RFC 6238 Authenticator Apps</strong>.
            </p>
          </div>
        </div>
      </div>

      {passkeySuccessMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{passkeySuccessMsg}</span>
        </div>
      )}

      {testResult && (
        <div className={`p-3.5 rounded-2xl text-xs flex items-center gap-2 ${
          testResult.includes('successfully')
            ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border border-rose-200 text-rose-800'
        }`}>
          <Sparkles size={16} className="shrink-0 text-amber-500" />
          <span>{testResult}</span>
        </div>
      )}

      {/* Tabs Switcher: Passkeys vs Authenticator TOTP */}
      <div className="flex items-center gap-2 border-b border-gray-100 dark:border-stone-800 pb-3 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('passkeys')}
          className={`px-4 py-2.5 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-2 shrink-0 whitespace-nowrap min-h-[40px] ${
            activeTab === 'passkeys'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-gray-100 dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:bg-gray-200 dark:hover:bg-stone-700 hover:text-gray-900'
          }`}
        >
          <Fingerprint size={15} className="text-teal-400" />
          <span>Passkeys (Biometrics)</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-teal-300">
            {registeredPasskeys.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('totp')}
          className={`px-4 py-2.5 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-2 shrink-0 whitespace-nowrap min-h-[40px] ${
            activeTab === 'totp'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-gray-100 dark:bg-stone-800 text-gray-600 dark:text-stone-300 hover:bg-gray-200 dark:hover:bg-stone-700 hover:text-gray-900'
          }`}
        >
          <Smartphone size={15} className="text-amber-400" />
          <span>Authenticator App (TOTP)</span>
          {isTotpEnabled && (
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-900 text-emerald-300">
              Active
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: PASSKEYS */}
      {activeTab === 'passkeys' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-teal-500/10 via-teal-400/5 to-slate-50 border border-teal-200 rounded-3xl p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Fingerprint size={20} className="text-teal-600" />
                <h4 className="font-heading font-black text-gray-900 text-base">
                  FIDO2 / WebAuthn Biometric Passkeys
                </h4>
              </div>
              <p className="text-xs text-gray-600 mt-1 max-w-lg leading-relaxed">
                Sign in and verify actions instantly using your device's fingerprint (Touch ID), facial recognition (Face ID / Windows Hello), or a physical USB/NFC security key (YubiKey). No passwords to remember or SMS codes to wait for.
              </p>
            </div>

            <button
              onClick={handleOpenAddPasskey}
              disabled={!passkeySupported}
              className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-teal-600/20 cursor-pointer flex items-center gap-2 shrink-0"
            >
              <Plus size={16} />
              <span>Add New Passkey</span>
            </button>
          </div>

          {!passkeySupported && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <span>WebAuthn passkeys are not available in your current browser environment. Please use standard Authenticator TOTP.</span>
            </div>
          )}

          {/* Registered Passkeys List */}
          <div>
            <h5 className="font-heading font-bold text-xs uppercase tracking-wider text-gray-500 mb-3">
              Registered Passkeys ({registeredPasskeys.length})
            </h5>

            {registeredPasskeys.length === 0 ? (
              <div className="p-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <Fingerprint size={32} className="text-gray-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-gray-700">No Passkeys Registered Yet</p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Click "Add New Passkey" above to enable Touch ID, Face ID, or Windows Hello.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {registeredPasskeys.map(pk => (
                  <div key={pk.id} className="p-4 rounded-2xl border border-gray-100 bg-white hover:border-teal-200 shadow-xs flex items-start justify-between gap-3 transition-all">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                        <Laptop size={18} />
                      </div>
                      <div>
                        <h6 className="font-bold text-xs text-gray-900">{pk.name}</h6>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          Added: {new Date(pk.createdAt).toLocaleDateString()}
                        </p>
                        {pk.lastUsedAt && (
                          <p className="text-[10px] text-teal-700 font-medium">
                            Last used: {new Date(pk.lastUsedAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleTestPasskey}
                        disabled={testingPasskey}
                        className="px-2.5 py-1 text-[10px] font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors cursor-pointer"
                        title="Test Passkey Authentication"
                      >
                        {testingPasskey ? <Loader2 size={12} className="animate-spin" /> : 'Test'}
                      </button>
                      <button
                        onClick={() => handleDeletePasskey(pk.id, pk.name)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Remove Passkey"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUTHENTICATOR APP (TOTP) */}
      {activeTab === 'totp' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-500/10 via-amber-400/5 to-slate-50 border border-amber-200 rounded-3xl p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Smartphone size={20} className="text-amber-600" />
                <h4 className="font-heading font-black text-gray-900 text-base">
                  Authenticator App (RFC 6238 TOTP)
                </h4>
              </div>
              <p className="text-xs text-gray-600 mt-1 max-w-lg leading-relaxed">
                Generate secure 6-digit codes on your smartphone. Works universally with <strong>LastPass Authenticator</strong>, Google Authenticator, Apple Passwords, Microsoft Authenticator, 1Password, and Authy.
              </p>
            </div>

            {!isTotpEnabled ? (
              <button
                onClick={startSetupWizard}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl transition-all shadow-md shadow-amber-500/20 cursor-pointer flex items-center gap-2 shrink-0"
              >
                <Smartphone size={16} />
                <span>Configure Authenticator</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    setShowBackupModal(true);
                    setBackupVerifyCode('');
                    setBackupCodesVerified(false);
                    setBackupError(null);
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Key size={14} />
                  <span>Backup Codes</span>
                </button>
                <button
                  onClick={() => {
                    setIsDisabling(true);
                    setDisableCode('');
                    setDisableError(null);
                  }}
                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Disable TOTP</span>
                </button>
              </div>
            )}
          </div>

          {/* Supported Apps Badges */}
          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
            <span className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-2.5">
              Certified Compatible Authenticator Apps:
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-700">
              <span className="px-3 py-1 bg-white rounded-xl border border-red-200 text-red-700 shadow-2xs flex items-center gap-1">
                ⭐ <strong>LastPass Authenticator</strong>
              </span>
              <span className="px-3 py-1 bg-white rounded-xl border border-gray-200 shadow-2xs">
                Google Authenticator
              </span>
              <span className="px-3 py-1 bg-white rounded-xl border border-gray-200 shadow-2xs">
                Apple Passwords & Keychain
              </span>
              <span className="px-3 py-1 bg-white rounded-xl border border-gray-200 shadow-2xs">
                Microsoft Authenticator
              </span>
              <span className="px-3 py-1 bg-white rounded-xl border border-gray-200 shadow-2xs">
                1Password
              </span>
              <span className="px-3 py-1 bg-white rounded-xl border border-gray-200 shadow-2xs">
                Authy / 2FAS
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Add Passkey Modal */}
      <AnimatePresence>
        {showAddPasskeyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                <h4 className="font-heading font-black text-lg text-gray-900 flex items-center gap-2">
                  <Fingerprint size={20} className="text-teal-600" />
                  Register New Passkey
                </h4>
                <button 
                  onClick={() => setShowAddPasskeyModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {passkeyError && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                  {passkeyError}
                </div>
              )}

              <form onSubmit={handleRegisterPasskey} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-gray-600 mb-1">
                    Passkey Friendly Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MacBook Touch ID or iPhone Face ID"
                    value={passkeyCustomName}
                    onChange={e => setPasskeyCustomName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-teal-500"
                    required
                    autoFocus
                  />
                  <p className="text-[10px] text-gray-400 mt-1">
                    When you click Continue, your browser will prompt for your fingerprint, Face ID, or PIN.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddPasskeyModal(false)}
                    className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addingPasskey || !passkeyCustomName.trim()}
                    className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    {addingPasskey ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Prompting Device...</span>
                      </>
                    ) : (
                      <>
                        <Fingerprint size={14} />
                        <span>Prompt Device & Save</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Setup Wizard Modal (TOTP / LastPass) */}
      <AnimatePresence>
        {isSettingUp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100 relative overflow-hidden"
            >
              {/* Step indicator */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                <div>
                  <h4 className="font-heading font-black text-xl text-gray-900">
                    Set Up Authenticator App
                  </h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Step {setupStep} of 3: {
                      setupStep === 1 ? 'Scan QR with LastPass / Authenticator' :
                      setupStep === 2 ? 'Verify 6-Digit Code' :
                      'Save Recovery Backup Codes'
                    }
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3].map(st => (
                    <div
                      key={st}
                      className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center transition-all ${
                        setupStep === st
                          ? 'bg-amber-500 text-white scale-110 shadow-xs'
                          : setupStep > st
                          ? 'bg-emerald-500 text-white'
                          : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {setupStep > st ? '✓' : st}
                    </div>
                  ))}
                </div>
              </div>

              {setupError && (
                <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5 text-rose-700 text-xs">
                  <AlertTriangle size={16} className="shrink-0 text-rose-500 mt-0.5" />
                  <span>{setupError}</span>
                </div>
              )}

              {/* STEP 1: Scan QR or Manual Key */}
              {setupStep === 1 && setupData && (
                <div className="space-y-5">
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Open <strong>LastPass Authenticator</strong>, <strong>Google Authenticator</strong>, or <strong>Apple Passwords</strong> on your phone and scan the QR code below:
                  </p>

                  <div className="flex justify-center p-4 bg-slate-50 border border-gray-100 rounded-2xl">
                    <img 
                      src={setupData.qrCodeUrl} 
                      alt="TOTP 2FA QR Code" 
                      className="w-48 h-48 rounded-xl shadow-xs border border-gray-200"
                    />
                  </div>

                  <div className="p-3 bg-gray-50 rounded-2xl border border-gray-100">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                      Can't scan? Enter this secret key manually into LastPass:
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono text-xs text-amber-700 font-black select-all break-all">
                        {setupData.secret}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyKey}
                        className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedKey ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setIsSettingUp(false)}
                      className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupStep(2)}
                      className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                    >
                      <span>Next: Verify Code</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Verify Code */}
              {setupStep === 2 && setupData && (
                <div className="space-y-5">
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Enter the 6-digit code currently showing in <strong>LastPass Authenticator</strong> (or your chosen app) for <strong>Fantasy Forge</strong>:
                  </p>

                  <div className="max-w-xs mx-auto">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      placeholder="123456"
                      value={verificationCode}
                      onChange={e => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full text-center text-3xl font-black font-mono tracking-widest py-3.5 bg-gray-50 border-2 border-amber-500/30 focus:border-amber-500 rounded-2xl outline-none"
                      autoFocus
                    />
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <button
                      type="button"
                      onClick={() => setSetupStep(1)}
                      className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      ← Back to QR Code
                    </button>
                    <button
                      type="button"
                      onClick={handleVerifyStep2}
                      disabled={verificationCode.length !== 6}
                      className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                    >
                      <span>Verify Code</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Emergency Backup Codes */}
              {setupStep === 3 && setupData && (
                <div className="space-y-5">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Important:</strong> If you ever lose your phone or switch devices, these emergency backup codes are the only way to recover your account.
                    </span>
                  </div>

                  <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-slate-200">
                    <div className="grid grid-cols-2 gap-2 text-center font-mono font-bold text-xs text-amber-300">
                      {setupData.backupCodes.map((code, idx) => (
                        <div key={idx} className="bg-slate-800/80 py-1.5 px-2 rounded-lg border border-slate-700">
                          {code}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyBackupCodes(setupData.backupCodes)}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedCodes ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      <span>{copiedCodes ? 'Copied Codes' : 'Copy All Codes'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBackupCodes(setupData.backupCodes)}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={14} />
                      <span>Download .TXT File</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => setSetupStep(2)}
                      className="px-4 py-2.5 text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteActivation}
                      disabled={saving}
                      className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                    >
                      {saving ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Activating 2FA...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={14} />
                          <span>Activate Two-Factor Protection</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Disable 2FA Modal */}
      <AnimatePresence>
        {isDisabling && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
                <Trash2 size={24} />
              </div>
              <h4 className="font-heading font-black text-xl text-center text-gray-900 mb-1">
                Disable Two-Factor Authentication?
              </h4>
              <p className="text-xs text-gray-500 text-center mb-5 leading-relaxed">
                To confirm this security modification, enter your current 6-digit code from LastPass or your authenticator app:
              </p>

              {disableError && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                  {disableError}
                </div>
              )}

              <form onSubmit={handleConfirmDisable} className="space-y-4">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="000000"
                  value={disableCode}
                  onChange={e => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full text-center text-2xl font-mono font-black py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-rose-500"
                  autoFocus
                />

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsDisabling(false)}
                    className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={disablingLoading || disableCode.length !== 6}
                    className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {disablingLoading ? <Loader2 size={14} className="animate-spin" /> : 'Confirm Disable'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* View Backup Codes Modal */}
      <AnimatePresence>
        {showBackupModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-gray-100"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                <h4 className="font-heading font-black text-lg text-gray-900 flex items-center gap-2">
                  <Key size={18} className="text-amber-500" />
                  Emergency Backup Codes
                </h4>
                <button 
                  onClick={() => setShowBackupModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {!backupCodesVerified ? (
                <form onSubmit={handleVerifyForBackupCodes} className="space-y-4">
                  <p className="text-xs text-gray-600">
                    For your security, enter your 6-digit Authenticator code to reveal your recovery backup codes:
                  </p>

                  {backupError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                      {backupError}
                    </div>
                  )}

                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    placeholder="000000"
                    value={backupVerifyCode}
                    onChange={e => setBackupVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full text-center text-2xl font-mono font-black py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-amber-500"
                    autoFocus
                  />

                  <button
                    type="submit"
                    disabled={backupVerifyCode.length !== 6}
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-black rounded-xl shadow-md cursor-pointer"
                  >
                    Unlock Backup Codes
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-gray-600">
                    You have <strong>{profile?.mfaBackupCodes?.length || 0}</strong> active emergency recovery backup codes remaining:
                  </p>

                  <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800">
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs font-bold text-amber-300 text-center">
                      {(profile?.mfaBackupCodes || []).map((code: string, i: number) => (
                        <div key={i} className="bg-slate-800 py-1.5 px-2 rounded-lg border border-slate-700">
                          {code}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopyBackupCodes(profile?.mfaBackupCodes || [])}
                      className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Copy size={13} />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBackupCodes(profile?.mfaBackupCodes || [])}
                      className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
