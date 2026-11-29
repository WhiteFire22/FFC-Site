import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Copy, 
  Check, 
  HelpCircle, 
  Volume2, 
  VolumeX, 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  Save, 
  RefreshCw,
  Sparkles,
  Smartphone,
  Info
} from 'lucide-react';
import { 
  getDiscordNotificationStatus, 
  loadDiscordConfigFromFirestore, 
  saveDiscordConfigToFirestore, 
  testDiscordWebhook,
  DEFAULT_DISCORD_CONFIG 
} from '../lib/discordNotificationService';
import { DiscordNotificationConfig, DiscordStatusResponse, DiscordTestResult } from '../types/discordNotification';

export const DiscordNotificationManager: React.FC = () => {
  const [config, setConfig] = useState<DiscordNotificationConfig>(DEFAULT_DISCORD_CONFIG);
  const [status, setStatus] = useState<DiscordStatusResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [testing, setTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<DiscordTestResult | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [showUrl, setShowUrl] = useState<boolean>(false);
  const [copiedStep, setCopiedStep] = useState<number | null>(null);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('fantasy_forge_admin_chime') !== 'disabled';
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [statusRes, fsConfig] = await Promise.all([
        getDiscordNotificationStatus(),
        loadDiscordConfigFromFirestore()
      ]);
      setStatus(statusRes);
      setConfig(fsConfig);
    } catch (err) {
      console.warn('Error loading Discord settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    setTestResult(null);

    const res = await saveDiscordConfigToFirestore(config);
    setSaving(false);

    if (res.success) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
      const statusRes = await getDiscordNotificationStatus();
      setStatus(statusRes);
    } else {
      alert(`Could not save Discord settings: ${res.error}`);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testDiscordWebhook(config.webhookUrl || undefined);
      setTestResult(res);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: 'Could not send test ping.',
        error: err.message
      });
    } finally {
      setTesting(false);
    }
  };

  const toggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    localStorage.setItem('fantasy_forge_admin_chime', next ? 'enabled' : 'disabled');
  };

  const copyToClipboard = (text: string, stepNum: number) => {
    navigator.clipboard.writeText(text);
    setCopiedStep(stepNum);
    setTimeout(() => setCopiedStep(null), 2000);
  };

  const isConfigured = status?.configured || (config.webhookUrl && config.webhookUrl.startsWith('https://discord.com/api/webhooks/'));

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12" id="discord-notification-manager">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center shrink-0 shadow-inner">
            <Bell size={24} className="animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-heading font-black tracking-wide text-stone-100">
                Discord Order Dispatch & Mobile Push Alerts
              </h2>
              {isConfigured ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  Active & Dispatching
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Needs Webhook URL
                </span>
              )}
            </div>
            <p className="text-stone-400 text-sm mt-1 max-w-2xl leading-relaxed">
              Receive immediate, beautifully styled push notifications on your phone or desktop Discord app whenever a customer places an order at Fantasy Forge Creations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleAudio}
            title="Toggle in-browser chime sound on orders"
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
              audioEnabled 
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20' 
                : 'bg-stone-800/80 border-stone-700 text-stone-400 hover:bg-stone-800'
            }`}
          >
            {audioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{audioEnabled ? 'Chime Active' : 'Chime Muted'}</span>
          </button>

          <button
            type="button"
            onClick={handleTest}
            disabled={testing || (!config.webhookUrl && !status?.configured)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white shadow-lg shadow-indigo-600/20 cursor-pointer transition-all active:scale-95"
          >
            <Send size={14} className={testing ? 'animate-spin' : ''} />
            <span>{testing ? 'Sending Ping...' : 'Send Test Alert'}</span>
          </button>
        </div>
      </div>

      {/* Test Feedback Alerts */}
      {testResult && (
        <div 
          className={`p-4 rounded-xl border flex items-start gap-3 transition-all ${
            testResult.success 
              ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200' 
              : 'bg-red-950/40 border-red-500/50 text-red-200'
          }`}
        >
          {testResult.success ? (
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={18} className="text-red-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs">
            <p className="font-bold text-sm">
              {testResult.success ? 'Discord Dispatch Successful!' : 'Dispatch Failed'}
            </p>
            <p className="mt-0.5 opacity-90">{testResult.message || testResult.error}</p>
            {testResult.success && (
              <p className="mt-1.5 text-emerald-300 text-[11px]">
                Check your Discord channel now — the Fantasy Forge Order Herald posted a sample notification!
              </p>
            )}
          </div>
          <button 
            type="button" 
            onClick={() => setTestResult(null)}
            className="text-stone-400 hover:text-stone-200 text-xs px-1"
          >
            Dismiss
          </button>
        </div>
      )}

      {saveSuccess && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/50 text-amber-200 flex items-center gap-2.5 text-xs font-semibold">
          <CheckCircle2 size={16} className="text-amber-400" />
          <span>Discord notification preferences saved to Firestore successfully!</span>
        </div>
      )}

      {/* Main Grid: Setup Guide & Live Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Discord Walkthrough & Webhook URL Input (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step-by-Step Setup Guide */}
          <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HelpCircle size={17} className="text-indigo-400" />
                <h3 className="text-sm font-bold text-stone-200 uppercase tracking-wider">
                  How to Get Your Discord Webhook URL (30 Seconds)
                </h3>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-950/70 text-indigo-300 border border-indigo-500/30 font-medium">
                Free • No Bot Code Required
              </span>
            </div>

            <ol className="space-y-3 text-xs text-stone-300">
              <li className="flex items-start gap-3 p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div className="flex-1">
                  <p className="font-semibold text-stone-200">Open Discord & Select/Create a Channel</p>
                  <p className="text-stone-400 text-[11px] mt-0.5">
                    Open your Discord server (or create a free private one for your shop) and right-click the channel where you want notifications (e.g., <code className="bg-stone-800 px-1 py-0.5 rounded text-amber-300">#store-orders</code>). Click <strong>Edit Channel</strong> (the gear icon).
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3 p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div className="flex-1">
                  <p className="font-semibold text-stone-200">Go to Integrations → Webhooks</p>
                  <p className="text-stone-400 text-[11px] mt-0.5">
                    In the channel settings menu, click <strong>Integrations</strong>, then click <strong>Webhooks</strong> (or <strong>Create Webhook</strong>). You can name the webhook <span className="text-amber-300 font-semibold">&ldquo;Fantasy Forge Herald&rdquo;</span>.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3 p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div className="flex-1">
                  <p className="font-semibold text-stone-200">Copy Webhook URL & Paste Below</p>
                  <p className="text-stone-400 text-[11px] mt-0.5">
                    Click the blue <strong>Copy Webhook URL</strong> button in Discord. Then paste the URL into the input field below and click <strong>Save & Test</strong>!
                  </p>
                </div>
              </li>
            </ol>
          </div>

          {/* Webhook Configuration Card */}
          <form onSubmit={handleSave} className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-4 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-200 uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck size={16} className="text-amber-400" />
                <span>Discord Webhook Settings</span>
              </h3>
              {status?.source === 'env' && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                  Sourced from DISCORD_ORDER_WEBHOOK_URL
                </span>
              )}
            </div>

            {/* URL Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-stone-300">
                  Discord Webhook URL
                </label>
                {status?.maskedWebhookUrl && !config.webhookUrl && (
                  <span className="text-[11px] text-stone-400 font-mono">
                    Currently active: {status.maskedWebhookUrl}
                  </span>
                )}
              </div>

              <div className="relative flex items-center">
                <input
                  type={showUrl ? 'text' : 'password'}
                  value={config.webhookUrl}
                  onChange={(e) => setConfig({ ...config, webhookUrl: e.target.value })}
                  placeholder="https://discord.com/api/webhooks/1234567890/abcdefghijklmnopqrstuvwxyz..."
                  className="w-full px-3.5 py-2.5 pr-20 bg-stone-950 border border-stone-700 rounded-xl text-xs font-mono text-stone-100 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowUrl(!showUrl)}
                  className="absolute right-2 px-2 py-1 text-stone-400 hover:text-stone-200 text-xs flex items-center gap-1 cursor-pointer"
                >
                  {showUrl ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <p className="text-[11px] text-stone-500">
                Stored securely in Firestore <code className="text-amber-400">settings/discord_notifications</code> (or configure via <code className="text-amber-400">DISCORD_ORDER_WEBHOOK_URL</code> in environment variables).
              </p>
            </div>

            {/* Notification Options */}
            <div className="space-y-2.5 pt-2 border-t border-stone-800">
              <span className="text-xs font-bold text-stone-300 uppercase tracking-wider block">
                Dispatch Preferences
              </span>

              <div className="space-y-2">
                <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.enabled}
                    onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                    className="w-4 h-4 rounded bg-stone-950 border-stone-700 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Enable Discord Order Notifications</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.includeCustomerEmail}
                    onChange={(e) => setConfig({ ...config, includeCustomerEmail: e.target.checked })}
                    className="w-4 h-4 rounded bg-stone-950 border-stone-700 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Include Customer Email in Discord Embed</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.includeCustomerAddress}
                    onChange={(e) => setConfig({ ...config, includeCustomerAddress: e.target.checked })}
                    className="w-4 h-4 rounded bg-stone-950 border-stone-700 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Include Shipping Destination City & State</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.notifyOnTestOrders}
                    onChange={(e) => setConfig({ ...config, notifyOnTestOrders: e.target.checked })}
                    className="w-4 h-4 rounded bg-stone-950 border-stone-700 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Dispatch Alerts for Simulated / Test Checkout Orders</span>
                </label>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-800">
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="px-3 py-2 rounded-xl text-xs font-medium text-stone-400 hover:text-stone-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                <span>Reload</span>
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/20 cursor-pointer transition-all active:scale-95"
              >
                <Save size={14} className={saving ? 'animate-spin' : ''} />
                <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Interactive Live Preview of Discord Embed (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1.5">
              <Smartphone size={14} className="text-indigo-400" />
              <span>Mobile / Desktop Discord Preview</span>
            </h3>
            <span className="text-[10px] text-stone-500">Live Render</span>
          </div>

          {/* Discord Dark Theme Simulation Card */}
          <div className="p-4 rounded-2xl bg-[#313338] border border-stone-700/60 shadow-2xl font-sans text-stone-200 space-y-3">
            {/* Discord Bot Header */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-600 border border-amber-400/50 flex items-center justify-center font-bold text-white text-sm shadow-md">
                FF
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-white text-sm">Fantasy Forge Herald</span>
                  <span className="bg-[#5865F2] text-white text-[9px] font-extrabold px-1 py-0.5 rounded uppercase tracking-wider">
                    APP
                  </span>
                  <span className="text-[10px] text-stone-400 ml-1">Today at 1:15 PM</span>
                </div>
                <p className="text-[11px] text-stone-300">
                  New quest order notification received.
                </p>
              </div>
            </div>

            {/* Rich Embed Box */}
            <div className="border-l-4 border-amber-500 bg-[#2B2D31] rounded-r-lg p-3.5 space-y-3 shadow-inner text-xs">
              <div>
                <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                  <span>⚔️ Quest Order Placed: #ORD-7821</span>
                </h4>
                <p className="text-[11px] text-stone-300 mt-1">
                  A new quest order has been forged by <strong className="text-white">Alex Sterling</strong> and is queued for fulfillment!
                </p>
              </div>

              {/* Embed Fields */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px]">
                <div className="bg-[#1E1F22] p-2 rounded border border-stone-700/40">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide block">
                    💰 Order Total
                  </span>
                  <span className="font-extrabold text-amber-400 text-xs">$89.98 PAID</span>
                </div>

                <div className="bg-[#1E1F22] p-2 rounded border border-stone-700/40">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide block">
                    👤 Customer
                  </span>
                  <span className="font-semibold text-white truncate block">Alex Sterling</span>
                  {config.includeCustomerEmail && (
                    <span className="text-[10px] text-stone-400 font-mono truncate block">
                      alex@adventurer.io
                    </span>
                  )}
                </div>

                <div className="bg-[#1E1F22] p-2 rounded border border-stone-700/40">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide block">
                    📍 Destination
                  </span>
                  <span className="font-medium text-stone-200">
                    {config.includeCustomerAddress ? 'Salt Lake City, UT, US' : 'US Ground Delivery'}
                  </span>
                </div>

                <div className="bg-[#1E1F22] p-2 rounded border border-stone-700/40">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide block">
                    🚚 Courier
                  </span>
                  <span className="font-medium text-stone-200">USPS Ground • Free</span>
                </div>
              </div>

              {/* Items Summary Field */}
              <div className="bg-[#1E1F22] p-2.5 rounded border border-stone-700/40 space-y-1">
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide block">
                  📦 Items Commissioned (2 pcs)
                </span>
                <p className="text-[11px] text-stone-300 font-mono">
                  • <strong>1x</strong> Spellcaster Fleece Hoodie (2XL) • Charcoal - $64.99
                </p>
                <p className="text-[11px] text-stone-300 font-mono">
                  • <strong>1x</strong> Bag of Holding Canvas Tote - $24.99
                </p>
              </div>

              {/* Embed Footer */}
              <div className="flex items-center justify-between text-[9px] text-stone-400 pt-1 border-t border-stone-700/50">
                <span>Fantasy Forge Creations • Guild Order Dispatch</span>
                <span>Just now</span>
              </div>
            </div>
          </div>

          {/* Quick Info Callout */}
          <div className="p-3.5 rounded-xl bg-stone-900/80 border border-stone-800 text-[11px] text-stone-400 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-stone-300">
              <Info size={13} className="text-amber-400" />
              <span>Mobile Push Notification Tip</span>
            </div>
            <p>
              Make sure your Discord mobile app has notifications turned ON for the server and channel where this webhook posts. Whenever an order lands, your phone will vibrate and pop a notification instantly!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DiscordNotificationManager;
