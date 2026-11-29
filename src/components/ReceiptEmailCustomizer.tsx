import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Save, 
  RotateCcw, 
  Send, 
  Eye, 
  Smartphone, 
  Monitor, 
  CheckCircle, 
  AlertCircle, 
  Sparkles, 
  Package, 
  Flame, 
  Truck, 
  FileText,
  Clock,
  ShieldCheck,
  Tag,
  Plus,
  Trash2,
  Edit2,
  Dices,
  BookOpen,
  Scroll,
  HelpCircle,
  Check,
  X,
  Shield,
  Image as ImageIcon,
  Palette,
  Swords
} from 'lucide-react';
import { 
  ReceiptTemplateConfig, 
  BonusLootItem,
  LootStyleTheme,
  DEFAULT_RECEIPT_TEMPLATE, 
  DEFAULT_BONUS_LOOT_POOL,
  getRandomBonusLoot,
  getReceiptTemplate, 
  saveReceiptTemplate,
  generateReceiptPreviewHtml,
  generateTrackingPreviewHtml,
  renderBonusLootCardHtml,
  sendOrderReceiptEmail,
  sendTrackingUpdateEmail
} from '../lib/receiptEmailService';

const PRESET_LOOT_IMAGES = [
  { label: '⚔️ Magic Ring', url: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=400&q=80' },
  { label: '🧙 Dwarven Smith', url: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=400&q=80' },
  { label: '🐉 Cinder Wyrm', url: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=400&q=80' },
  { label: '✨ Misty Cloak', url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=400&q=80' },
  { label: '📜 Ancient Map', url: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=400&q=80' },
  { label: '🧝 Elf Cartographer', url: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=400&q=80' }
];

interface Props {
  onBack?: () => void;
}

export const ReceiptEmailCustomizer: React.FC<Props> = ({ onBack }) => {
  const [template, setTemplate] = useState<ReceiptTemplateConfig>(DEFAULT_RECEIPT_TEMPLATE);
  const [activeTab, setActiveTab] = useState<'receipt' | 'tracking' | 'loot' | 'test'>('receipt');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [previewType, setPreviewType] = useState<'receipt' | 'tracking'>('receipt');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  
  // Test Email State
  const [testEmail, setTestEmail] = useState<string>('sithknight2@gmail.com');
  const [testSending, setTestSending] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [smtpStatus, setSmtpStatus] = useState<{ configured: boolean; user?: string } | null>(null);

  // Bonus Loot State
  const [lootFilter, setLootFilter] = useState<'all' | 'magic_item' | 'npc' | 'monster' | 'quest_hook' | 'tavern_rumor'>('all');
  const [editingLoot, setEditingLoot] = useState<BonusLootItem | null>(null);
  const [isAddingLoot, setIsAddingLoot] = useState<boolean>(false);
  const [rolledLoot, setRolledLoot] = useState<BonusLootItem | null>(null);
  const [newLootForm, setNewLootForm] = useState<Omit<BonusLootItem, 'id'>>({
    type: 'magic_item',
    title: '',
    rarity: 'Rare',
    subtitle: '',
    description: '',
    statSnippet: '',
    quoteOrHook: '',
    imageUrl: '',
    styleTheme: 'wotc',
    active: true
  });

  // Load existing configuration on mount
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const loaded = await getReceiptTemplate();
        setTemplate(loaded);
      } catch (err) {
        console.warn("Error loading template:", err);
      } finally {
        setLoading(false);
      }

      // Check SMTP configuration status
      try {
        const res = await fetch('/api/send-email/status');
        if (res.ok) {
          const data = await res.json();
          setSmtpStatus(data);
          if (data.user) {
            setTestEmail(data.user);
          }
        }
      } catch (e) {}
    }
    loadData();
  }, []);

  const handleChange = (field: keyof ReceiptTemplateConfig, value: any) => {
    setTemplate(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await saveReceiptTemplate(template);
      // Also update server memory cache
      await fetch('/api/config/receipt-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template })
      }).catch(() => {});

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (err) {
      console.error("Failed to save template:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (window.confirm("Reset all receipt and tracking templates to default Fantasy Forge guild settings?")) {
      setTemplate(DEFAULT_RECEIPT_TEMPLATE);
    }
  };

  // Bonus Loot Handlers
  const currentLootPool = template.bonusLootPool && template.bonusLootPool.length > 0
    ? template.bonusLootPool
    : DEFAULT_BONUS_LOOT_POOL;

  const handleToggleLootActive = (id: string) => {
    const updated = currentLootPool.map(item => 
      item.id === id ? { ...item, active: !item.active } : item
    );
    handleChange('bonusLootPool', updated);
  };

  const handleDeleteLoot = (id: string) => {
    if (window.confirm("Remove this bonus lore item from the random cycle pool?")) {
      const updated = currentLootPool.filter(item => item.id !== id);
      handleChange('bonusLootPool', updated);
    }
  };

  const handleSaveNewLoot = () => {
    if (!newLootForm.title.trim() || !newLootForm.description.trim()) {
      alert("Please provide both a Title and Description for the bonus item.");
      return;
    }
    const newItem: BonusLootItem = {
      ...newLootForm,
      id: 'loot-' + Date.now()
    };
    handleChange('bonusLootPool', [newItem, ...currentLootPool]);
    setIsAddingLoot(false);
    setNewLootForm({
      type: 'magic_item',
      title: '',
      rarity: 'Rare',
      subtitle: '',
      description: '',
      statSnippet: '',
      quoteOrHook: '',
      imageUrl: '',
      styleTheme: template.bonusLootDefaultStyle || 'wotc',
      active: true
    });
  };

  const handleUpdateEditingLoot = () => {
    if (!editingLoot) return;
    const updated = currentLootPool.map(item => 
      item.id === editingLoot.id ? editingLoot : item
    );
    handleChange('bonusLootPool', updated);
    setEditingLoot(null);
  };

  const handleRollRandomLoot = () => {
    const rolled = getRandomBonusLoot(currentLootPool);
    setRolledLoot(rolled);
  };

  const handleSendTest = async () => {
    if (!testEmail || !testEmail.includes('@')) {
      setTestResult({ success: false, message: "Please enter a valid recipient email address." });
      return;
    }

    setTestSending(true);
    setTestResult(null);

    try {
      if (previewType === 'receipt') {
        const res = await sendOrderReceiptEmail({
          orderId: 'TEST-' + Math.floor(10000 + Math.random() * 90000),
          to: testEmail,
          template: template,
          orderData: {
            id: 'TEST-98241',
            total: 89.98,
            subtotal: 84.99,
            tax: 6.80,
            shippingCost: 4.99,
            bundleDiscount: 12.50,
            couponDiscount: 5.00,
            couponCode: 'FORGE10',
            redeemedCredits: 50,
            creditDiscount: 5.00,
            totalPaid: 79.28,
            earnedCredits: 40,
            shipping: {
              fullName: 'Guild Test Adventurer',
              addressLine1: '124 Mountain Keep Way',
              city: 'Salt Lake City',
              state: 'UT',
              zipCode: '84101',
              country: 'United States',
              email: testEmail
            },
            items: [
              { name: 'Heavy Gothic Blacksmith Hoodie', quantity: 1, price: 54.99, size: 'XL', color: 'Midnight Charcoal' },
              { name: 'Bag of Holding Adventure Canvas Tote', quantity: 1, price: 29.99, size: 'Standard', color: 'Natural' }
            ]
          }
        });

        if (res.success) {
          setTestResult({
            success: true,
            message: res.previewOnly 
              ? `Receipt prepared and verified! (SMTP preview mode: configure live GMAIL_USER / GMAIL_APP_PASSWORD to deliver to inbox)`
              : `Receipt successfully delivered to ${testEmail}! (Message ID: ${res.messageId || 'OK'})`
          });
        } else {
          setTestResult({ success: false, message: res.error || "Failed to dispatch test receipt." });
        }
      } else {
        const res = await sendTrackingUpdateEmail({
          orderId: 'TEST-98241',
          to: testEmail,
          status: 'shipped',
          carrier: 'USPS Priority',
          trackingCode: '9400111899562548972101',
          customerName: 'Guild Test Adventurer'
        });

        if (res.success) {
          setTestResult({
            success: true,
            message: res.previewOnly 
              ? `Tracking update prepared and verified! (SMTP preview mode)`
              : `Tracking update successfully delivered to ${testEmail}!`
          });
        } else {
          setTestResult({ success: false, message: res.error || "Failed to dispatch test tracking email." });
        }
      }
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || "Network error occurred." });
    } finally {
      setTestSending(false);
    }
  };

  // Sample order for live preview
  const sampleOrder = {
    id: 'ORD-94821',
    createdAt: { seconds: Math.floor(Date.now() / 1000) },
    subtotal: 84.98,
    bundleDiscount: 12.50,
    tagDiscountAmount: 0,
    couponDiscount: 5.00,
    couponCode: template.promoCouponCode || 'FORGE10',
    creditDiscount: 10.00,
    redeemedCredits: 100,
    shippingCost: 4.99,
    tax: 6.25,
    totalPaid: 68.72,
    earnedCredits: 35,
    shipping: {
      fullName: 'Lyra Moonwhisper',
      addressLine1: '742 Mythic Citadel St, Suite 4B',
      city: 'Salt Lake City',
      state: 'UT',
      zipCode: '84105',
      country: 'United States',
      email: testEmail || 'adventurer@fantasyforge.pro'
    },
    items: [
      { name: 'Heavy Gothic Blacksmith Hoodie', quantity: 1, price: 54.99, size: 'XL', color: 'Midnight Charcoal' },
      { name: 'Bag of Holding Adventure Canvas Tote', quantity: 1, price: 29.99, size: 'Standard', color: 'Natural Canvas' }
    ]
  };

  const sampleTracking = {
    orderId: 'ORD-94821',
    customerName: 'Lyra Moonwhisper',
    status: 'shipped',
    carrier: 'USPS Priority Mail',
    trackingCode: '9400111899562548972101'
  };

  const renderedPreviewHtml = previewType === 'receipt'
    ? generateReceiptPreviewHtml(template, sampleOrder)
    : generateTrackingPreviewHtml(template, sampleTracking);

  return (
    <div className="space-y-6 pb-20 font-sans text-stone-900">
      {/* Top Header Card */}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 flex items-center justify-center font-bold text-2xl shadow-xs">
            📜
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-stone-900 font-heading">
                Receipts & Tracking Email Customizer
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                Automated Dispatch
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Customize purchase receipts, Forge Ember redemption line items, and automatic order tracking updates.
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={handleReset}
            type="button"
            className="px-3.5 py-2 text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl border border-stone-200 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Reset Defaults</span>
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            type="button"
            className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 active:scale-98 rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : saveSuccess ? (
              <>
                <CheckCircle size={14} className="text-emerald-300" />
                <span>Saved to Guild!</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>Save Template</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* SMTP Status Alert Banner */}
      <div className={`p-4 rounded-xl border flex items-center justify-between gap-4 text-xs ${
        smtpStatus?.configured 
          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900' 
          : 'bg-amber-50/70 border-amber-200 text-amber-900'
      }`}>
        <div className="flex items-center gap-3">
          {smtpStatus?.configured ? (
            <CheckCircle size={18} className="text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle size={18} className="text-amber-600 shrink-0" />
          )}
          <div>
            <span className="font-bold">
              {smtpStatus?.configured 
                ? `Gmail SMTP Active (${smtpStatus.user})` 
                : 'Simulated Email Delivery Active (Preview Mode)'}
            </span>
            <span className="block opacity-80 text-[11px] mt-0.5">
              {smtpStatus?.configured 
                ? 'Outbound receipts and tracking notices deliver directly to customer inbox addresses via secure Gmail SMTP.' 
                : 'Outbound receipts and tracking updates are simulated and formatted. To send real emails, set GMAIL_USER and GMAIL_APP_PASSWORD in settings.'}
            </span>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('test')}
          className="px-3 py-1.5 bg-white border border-stone-200 hover:bg-stone-50 rounded-lg font-bold text-stone-700 shadow-2xs shrink-0 cursor-pointer"
        >
          Send Test Email
        </button>
      </div>

      {/* Main Two-Column Layout: Controls on Left, Live Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Customization Forms (7 Columns) */}
        <div className="lg:col-span-6 space-y-6">
          {/* Sub Navigation */}
          <div className="flex items-center gap-1.5 p-1 bg-stone-100 rounded-xl border border-stone-200 text-xs font-bold">
            <button
              onClick={() => { setActiveTab('receipt'); setPreviewType('receipt'); }}
              className={`flex-1 py-2 px-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-[11px] sm:text-xs ${
                activeTab === 'receipt'
                  ? 'bg-white text-stone-900 shadow-xs border border-stone-200/80'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <FileText size={14} className="text-amber-600 shrink-0" />
              <span>Receipt & Footer</span>
            </button>

            <button
              onClick={() => { setActiveTab('tracking'); setPreviewType('tracking'); }}
              className={`flex-1 py-2 px-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-[11px] sm:text-xs ${
                activeTab === 'tracking'
                  ? 'bg-white text-stone-900 shadow-xs border border-stone-200/80'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Truck size={14} className="text-amber-600 shrink-0" />
              <span>Tracking Updates</span>
            </button>

            <button
              onClick={() => { setActiveTab('loot'); setPreviewType('receipt'); }}
              className={`flex-1 py-2 px-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-[11px] sm:text-xs ${
                activeTab === 'loot'
                  ? 'bg-white text-stone-900 shadow-xs border border-stone-200/80'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Sparkles size={14} className="text-amber-600 shrink-0" />
              <span className="flex items-center gap-1">
                Bonus Loot
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              </span>
            </button>

            <button
              onClick={() => setActiveTab('test')}
              className={`flex-1 py-2 px-2.5 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer text-[11px] sm:text-xs ${
                activeTab === 'test'
                  ? 'bg-white text-stone-900 shadow-xs border border-stone-200/80'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Send size={14} className="text-amber-600 shrink-0" />
              <span>Test Send</span>
            </button>
          </div>

          {/* TAB 1: RECEIPT SETTINGS */}
          {activeTab === 'receipt' && (
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="border-b border-stone-100 pb-3">
                <h3 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <FileText size={16} className="text-amber-600" />
                  <span>Order Receipt Template Configuration</span>
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Controls the subject line, greeting, loyalty point summaries, and financial breakdown in the receipt sent on checkout.
                </p>
              </div>

              {/* Subject Line Pattern */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Email Subject Line Pattern
                </label>
                <input
                  type="text"
                  value={template.subjectTemplate}
                  onChange={(e) => handleChange('subjectTemplate', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none transition-colors"
                  placeholder="e.g. Fantasy Forge Order #{orderId} - Official Receipt & Guild Warrant"
                />
                <span className="text-[11px] text-stone-400 mt-1 block">
                  Use <code className="bg-stone-100 px-1 py-0.5 rounded text-stone-600">{"{orderId}"}</code> to automatically inject the order identifier.
                </span>
              </div>

              {/* Header Title & Store Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Store / Guild Name
                  </label>
                  <input
                    type="text"
                    value={template.storeName}
                    onChange={(e) => handleChange('storeName', e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Receipt Heading Title
                  </label>
                  <input
                    type="text"
                    value={template.headerTitle}
                    onChange={(e) => handleChange('headerTitle', e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none"
                  />
                </div>
              </div>

              {/* Store Tagline */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Tagline / Brand Eyebrow
                </label>
                <input
                  type="text"
                  value={template.storeTagline}
                  onChange={(e) => handleChange('storeTagline', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none"
                  placeholder="e.g. Handcrafted Gothic Apparel & Adventurer Equipment"
                />
              </div>

              {/* Customer Greeting */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Customer Greeting Template
                </label>
                <input
                  type="text"
                  value={template.greetingTemplate}
                  onChange={(e) => handleChange('greetingTemplate', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none"
                  placeholder="Hail, {customerName}! Your forge order has been confirmed."
                />
                <span className="text-[11px] text-stone-400 mt-1 block">
                  Use <code className="bg-stone-100 px-1 py-0.5 rounded text-stone-600">{"{customerName}"}</code> to personalize with the adventurer's name.
                </span>
              </div>

              {/* Thank You & Lore Message */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Thank You & Guild Lore Message
                </label>
                <textarea
                  rows={3}
                  value={template.thankYouMessage}
                  onChange={(e) => handleChange('thankYouMessage', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl p-3 text-xs font-medium focus:outline-none"
                  placeholder="Warm message thanking the customer and describing the crafting process."
                />
              </div>

              {/* Guarantee & Return Notice */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Guild Guarantee & Return Policy Note
                </label>
                <textarea
                  rows={2}
                  value={template.guaranteeNotice}
                  onChange={(e) => handleChange('guaranteeNotice', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl p-3 text-xs font-medium focus:outline-none"
                  placeholder="e.g. 30-Day Adventurer Guild Guarantee on all custom apparel..."
                />
              </div>

              {/* Support Email & Hours */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Support Contact Email
                  </label>
                  <input
                    type="email"
                    value={template.supportEmail}
                    onChange={(e) => handleChange('supportEmail', e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Support Hours
                  </label>
                  <input
                    type="text"
                    value={template.supportHours}
                    onChange={(e) => handleChange('supportHours', e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none"
                  />
                </div>
              </div>

              {/* Display Feature Toggles */}
              <div className="pt-3 border-t border-stone-100 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Receipt Breakdown Options
                </h4>

                <div className="space-y-2">
                  <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Flame size={16} className="text-amber-500" />
                      <div>
                        <div className="text-xs font-bold text-stone-800">Show Forge Embers Rewards</div>
                        <div className="text-[11px] text-stone-500">Highlight redeemed credits discount and points earned on order</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={template.showForgeEmbers}
                      onChange={(e) => handleChange('showForgeEmbers', e.target.checked)}
                      className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Tag size={16} className="text-emerald-600" />
                      <div>
                        <div className="text-xs font-bold text-stone-800">Show Discounts Breakdown</div>
                        <div className="text-[11px] text-stone-500">Itemize bundle savings, VIP tags, and applied coupon codes</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={template.showDiscountsBreakdown}
                      onChange={(e) => handleChange('showDiscountsBreakdown', e.target.checked)}
                      className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Truck size={16} className="text-blue-500" />
                      <div>
                        <div className="text-xs font-bold text-stone-800">Show Live Tracking Button</div>
                        <div className="text-[11px] text-stone-500">Add 1-click button to track the parcel directly on the app</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={template.showTrackingButton}
                      onChange={(e) => handleChange('showTrackingButton', e.target.checked)}
                      className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Sparkles size={16} className="text-purple-500" />
                      <div>
                        <div className="text-xs font-bold text-stone-800">Include Next-Order Courtesy Coupon</div>
                        <div className="text-[11px] text-stone-500">Offer a repeat-customer discount in the receipt footer</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={template.includeNextOrderCoupon}
                      onChange={(e) => handleChange('includeNextOrderCoupon', e.target.checked)}
                      className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                    />
                  </label>

                  {/* Bonus Adventurer Loot Toggle */}
                  <label className="flex items-center justify-between p-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 transition-colors cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Sparkles size={16} className="text-amber-500" />
                      <div>
                        <div className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                          <span>Include Bonus Adventurer Loot & Lore</span>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-800">D&D Surprises</span>
                        </div>
                        <div className="text-[11px] text-stone-500">Cycles through NPCs, monsters, and magic items with each purchase</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={template.includeBonusLoot !== false}
                      onChange={(e) => handleChange('includeBonusLoot', e.target.checked)}
                      className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                    />
                  </label>
                </div>

                {template.includeBonusLoot !== false && (
                  <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-amber-900">
                      <BookOpen size={15} className="text-amber-600 shrink-0" />
                      <span>
                        <strong>{currentLootPool.filter(i => i.active !== false).length} items</strong> currently active in your random loot rotation.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('loot')}
                      className="px-2.5 py-1 bg-white border border-amber-300 text-amber-800 rounded-lg font-bold text-[11px] hover:bg-amber-100/50 cursor-pointer shrink-0 transition-colors"
                    >
                      Manage Loot Vault →
                    </button>
                  </div>
                )}
              </div>

              {/* Bonus Coupon Settings */}
              {template.includeNextOrderCoupon && (
                <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <Sparkles size={14} className="text-amber-600" />
                    <span>Repeat Order Discount Configuration</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-amber-900 mb-1">Coupon Code</label>
                      <input
                        type="text"
                        value={template.promoCouponCode}
                        onChange={(e) => handleChange('promoCouponCode', e.target.value.toUpperCase())}
                        className="w-full bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-xs font-mono font-bold text-stone-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-amber-900 mb-1">Discount Label</label>
                      <input
                        type="text"
                        value={template.promoCouponDiscount}
                        onChange={(e) => handleChange('promoCouponDiscount', e.target.value)}
                        className="w-full bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Email Footer & Support Coordinates Configuration */}
              <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                  <Mail size={14} className="text-amber-600" />
                  <span>Email Footer & Support Customization</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Support Contact Email
                    </label>
                    <input
                      type="email"
                      value={template.supportEmail || 'support@fantasyforge.pro'}
                      onChange={(e) => handleChange('supportEmail', e.target.value)}
                      placeholder="support@fantasyforge.pro"
                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900 focus:outline-none focus:border-amber-500"
                    />
                    <span className="text-[10px] text-stone-400 mt-0.5 block">
                      Default: support@fantasyforge.pro
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Guild Support Hours
                    </label>
                    <input
                      type="text"
                      value={template.supportHours || 'Mon - Fri, 9am - 6pm MST'}
                      onChange={(e) => handleChange('supportHours', e.target.value)}
                      placeholder="Mon - Fri, 9am - 6pm MST"
                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Footer Sign-off Line
                  </label>
                  <input
                    type="text"
                    value={template.footerSignoff || ''}
                    onChange={(e) => handleChange('footerSignoff', e.target.value)}
                    placeholder="May your courage never falter, — The Master Blacksmiths of Fantasy Forge"
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Guild Disclaimer & Workshop Location Notes
                  </label>
                  <textarea
                    rows={2}
                    value={template.footerDisclaimer || ''}
                    onChange={(e) => handleChange('footerDisclaimer', e.target.value)}
                    placeholder="Sent with fire & steel from Fantasy Forge Creations in Salt Lake City, Utah • All adventurer items crafted with pride"
                    className="w-full bg-white border border-stone-300 rounded-lg p-2.5 text-xs font-medium text-stone-900 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TRACKING EMAIL SETTINGS */}
          {activeTab === 'tracking' && (
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="border-b border-stone-100 pb-3">
                <h3 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Truck size={16} className="text-amber-600" />
                  <span>Order Tracking & Fulfillment Email Updates</span>
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Customers receive automated emails when their parcel status transitions to In Production, Shipped, or Delivered.
                </p>
              </div>

              {/* Shipped Update Subject & Message */}
              <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wide">
                    1. When Parcel Ships (Tracking Code Assigned)
                  </h4>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Shipped Subject Line
                  </label>
                  <input
                    type="text"
                    value={template.subjectShipped}
                    onChange={(e) => handleChange('subjectShipped', e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                  <span className="text-[10px] text-stone-400 mt-0.5 block">
                    Variables: <code className="text-stone-600">{"{orderId}"}</code>, <code className="text-stone-600">{"{trackingCode}"}</code>
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Shipped Message Body
                  </label>
                  <textarea
                    rows={2}
                    value={template.messageShipped}
                    onChange={(e) => handleChange('messageShipped', e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg p-2.5 text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* In Production Subject & Message */}
              <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wide">
                    2. In Production (Gear on the Anvil)
                  </h4>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Production Subject Line
                  </label>
                  <input
                    type="text"
                    value={template.subjectInProduction}
                    onChange={(e) => handleChange('subjectInProduction', e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Production Message Body
                  </label>
                  <textarea
                    rows={2}
                    value={template.messageInProduction}
                    onChange={(e) => handleChange('messageInProduction', e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg p-2.5 text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Delivered Subject & Message */}
              <div className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wide">
                    3. Parcel Delivered
                  </h4>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Delivered Subject Line
                  </label>
                  <input
                    type="text"
                    value={template.subjectDelivered}
                    onChange={(e) => handleChange('subjectDelivered', e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                    Delivered Message Body
                  </label>
                  <textarea
                    rows={2}
                    value={template.messageDelivered}
                    onChange={(e) => handleChange('messageDelivered', e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-lg p-2.5 text-xs font-medium focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Carrier Note */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Carrier Status Synchronization Notice
                </label>
                <input
                  type="text"
                  value={template.customTrackingNote}
                  onChange={(e) => handleChange('customTrackingNote', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* TAB 3: BONUS LOOT & LORE VAULT */}
          {activeTab === 'loot' && (
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="border-b border-stone-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                    <Sparkles size={16} className="text-amber-600" />
                    <span>Bonus Adventurer Lore & Loot Vault</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Surprise customers with random NPCs, monsters, magic items, or quest hooks cycling with every purchase email.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRollRandomLoot}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                    title="Roll a random item from active pool"
                  >
                    <Dices size={15} className="text-amber-600" />
                    <span>Test Roll</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingLoot(true);
                      setEditingLoot(null);
                    }}
                    className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus size={15} />
                    <span>Add Lore</span>
                  </button>
                </div>
              </div>

              {/* Master Toggle Banner */}
              <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                    🎲
                  </div>
                  <div>
                    <div className="text-xs font-bold text-stone-900">Include Lore in Order Receipts</div>
                    <div className="text-[11px] text-stone-500">
                      When enabled, each order deterministic-cycles through your active items.
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={template.includeBonusLoot !== false}
                  onChange={(e) => handleChange('includeBonusLoot', e.target.checked)}
                  className="w-5 h-5 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                />
              </div>

              {/* Global Theme & Look Selector Dropdown */}
              <div className="p-3.5 bg-gradient-to-r from-stone-50 to-amber-50/50 border border-stone-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold shrink-0">
                    <Palette size={16} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-stone-900 flex items-center gap-2">
                      <span>Default Statblock & Card Look</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-200/80 text-amber-900">
                        {template.bonusLootDefaultStyle === 'pathfinder' ? 'Pathfinder 2e' : template.bonusLootDefaultStyle === 'classic' ? 'Fantasy Forge Classic' : 'WotC 5e Compendium'}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Choose default formatting, palette, statblock ribbons, and typography for bonus lore in all customer receipt dispatches.
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  <select
                    value={template.bonusLootDefaultStyle || 'wotc'}
                    onChange={(e) => handleChange('bonusLootDefaultStyle', e.target.value as any)}
                    className="bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-bold text-stone-900 shadow-2xs focus:border-amber-500 focus:outline-none"
                  >
                    <option value="wotc">⚔️ Wizards of the Coast (WotC 5e Style)</option>
                    <option value="pathfinder">🛡️ Pathfinder 2e (Paizo Dossier Style)</option>
                    <option value="classic">⚒️ Fantasy Forge Classic Style</option>
                  </select>
                </div>
              </div>

              {/* Test Rolled Result Highlight */}
              {rolledLoot && (
                <div className="p-4 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border-2 border-amber-400/80 rounded-2xl shadow-xs relative">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-amber-200/60 text-xs">
                    <span className="font-bold text-amber-900 flex items-center gap-1.5">
                      <Sparkles size={14} className="text-amber-600 animate-spin" />
                      Dice Roll Result (Random Simulation)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-stone-900 text-amber-300">
                        {rolledLoot.styleTheme === 'pathfinder' ? '🛡️ Pathfinder 2e' : rolledLoot.styleTheme === 'classic' ? '⚒️ Classic' : '⚔️ WotC 5e'} Look
                      </span>
                      <button
                        type="button"
                        onClick={() => setRolledLoot(null)}
                        className="text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 items-start">
                    {rolledLoot.imageUrl && (
                      <div className="shrink-0">
                        <img 
                          src={rolledLoot.imageUrl} 
                          alt={rolledLoot.title} 
                          className={`w-20 h-20 rounded-lg object-cover border-2 shadow-xs ${
                            rolledLoot.styleTheme === 'pathfinder' ? 'border-slate-800' : 'border-amber-700'
                          }`} 
                        />
                      </div>
                    )}
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-stone-900">{rolledLoot.title}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-200/70 text-amber-900">
                          {rolledLoot.rarity || rolledLoot.type}
                        </span>
                      </div>
                      {rolledLoot.subtitle && (
                        <div className="text-[11px] font-medium text-stone-500 italic">{rolledLoot.subtitle}</div>
                      )}
                      <p className="text-xs text-stone-700 mt-1 leading-relaxed">{rolledLoot.description}</p>
                      {rolledLoot.statSnippet && (
                        <div className="text-[11px] font-mono bg-white/80 p-2 rounded-lg border border-amber-200 text-stone-800 mt-2">
                          {rolledLoot.statSnippet}
                        </div>
                      )}
                      {rolledLoot.quoteOrHook && (
                        <div className="text-[11px] text-amber-800 italic mt-1">
                          "{rolledLoot.quoteOrHook}"
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Add New Lore Item Form */}
              {isAddingLoot && (
                <div className="p-4 bg-stone-50 border-2 border-amber-400/60 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                    <h4 className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                      <Plus size={14} className="text-amber-600" />
                      <span>Forging New Bonus Lore Item</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setIsAddingLoot(false)}
                      className="text-stone-400 hover:text-stone-600 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Item Lore Type</label>
                      <select
                        value={newLootForm.type}
                        onChange={(e) => setNewLootForm(prev => ({ ...prev, type: e.target.value as any }))}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      >
                        <option value="magic_item">⚔️ Magic Item</option>
                        <option value="npc">🧙 NPC Contact</option>
                        <option value="monster">🐉 Monster Dossier</option>
                        <option value="quest_hook">📜 Quest Hook</option>
                        <option value="tavern_rumor">🍺 Tavern Rumor</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Rarity / Tier</label>
                      <select
                        value={newLootForm.rarity || 'Rare'}
                        onChange={(e) => setNewLootForm(prev => ({ ...prev, rarity: e.target.value as any }))}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      >
                        <option value="Common">Common</option>
                        <option value="Uncommon">Uncommon</option>
                        <option value="Rare">Rare</option>
                        <option value="Very Rare">Very Rare</option>
                        <option value="Legendary">Legendary</option>
                        <option value="Artifact">Artifact</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1 flex items-center gap-1">
                        <Palette size={12} className="text-amber-600" />
                        <span>Style / Card Look</span>
                      </label>
                      <select
                        value={newLootForm.styleTheme || template.bonusLootDefaultStyle || 'wotc'}
                        onChange={(e) => setNewLootForm(prev => ({ ...prev, styleTheme: e.target.value as any }))}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      >
                        <option value="wotc">⚔️ WotC 5e Compendium</option>
                        <option value="pathfinder">🛡️ Pathfinder 2e Dossier</option>
                        <option value="classic">⚒️ Fantasy Forge Classic</option>
                      </select>
                    </div>
                  </div>

                  {/* Image / Artwork Input with Quick Presets */}
                  <div className="p-2.5 bg-stone-100/70 border border-stone-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-stone-800 flex items-center gap-1.5">
                        <ImageIcon size={13} className="text-amber-600" />
                        <span>Artwork / Token Image URL (Optional)</span>
                      </label>
                      {newLootForm.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setNewLootForm(prev => ({ ...prev, imageUrl: '' }))}
                          className="text-[10px] text-red-600 hover:text-red-800 font-bold cursor-pointer"
                        >
                          Remove image
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={newLootForm.imageUrl || ''}
                        onChange={(e) => setNewLootForm(prev => ({ ...prev, imageUrl: e.target.value }))}
                        placeholder="Paste image URL (e.g. https://images.unsplash.com/...)"
                        className="flex-1 bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      />
                      {newLootForm.imageUrl && (
                        <div className="w-9 h-9 rounded-lg overflow-hidden border border-stone-300 shrink-0 bg-white shadow-2xs">
                          <img src={newLootForm.imageUrl} alt="preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                    {/* Presets */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[10px] text-stone-400 font-bold">Presets:</span>
                      {PRESET_LOOT_IMAGES.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setNewLootForm(prev => ({ ...prev, imageUrl: preset.url }))}
                          className="text-[10px] font-semibold px-2 py-0.5 bg-white hover:bg-amber-100 hover:text-amber-900 text-stone-600 rounded border border-stone-200 transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Title / Name *</label>
                      <input
                        type="text"
                        value={newLootForm.title}
                        onChange={(e) => setNewLootForm(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="e.g. Boots of the Ember Runner"
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Subtitle / Category Tag</label>
                      <input
                        type="text"
                        value={newLootForm.subtitle || ''}
                        onChange={(e) => setNewLootForm(prev => ({ ...prev, subtitle: e.target.value }))}
                        placeholder="e.g. Wondrous Item, Requires Attunement"
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Lore & Flavor Description *</label>
                    <textarea
                      rows={2}
                      value={newLootForm.description}
                      onChange={(e) => setNewLootForm(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Narrative backstory, visual appearance, or campaign lore..."
                      className="w-full bg-white border border-stone-300 rounded-lg p-2 text-xs font-medium text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Mechanics / Stat Block Snippet (Optional)</label>
                    <textarea
                      rows={2}
                      value={newLootForm.statSnippet || ''}
                      onChange={(e) => setNewLootForm(prev => ({ ...prev, statSnippet: e.target.value }))}
                      placeholder="e.g. +1 AC bonus, 1/Day cast Fire Shield without components."
                      className="w-full bg-white border border-stone-300 rounded-lg p-2 text-xs font-mono text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Quote or Rumor Hook (Optional)</label>
                    <input
                      type="text"
                      value={newLootForm.quoteOrHook || ''}
                      onChange={(e) => setNewLootForm(prev => ({ ...prev, quoteOrHook: e.target.value }))}
                      placeholder="e.g. 'Never let the spark dim, child.' — Guild Smith"
                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingLoot(false)}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 text-stone-600 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveNewLoot}
                      className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                    >
                      Add to Lore Pool
                    </button>
                  </div>
                </div>
              )}

              {/* Editing Existing Item */}
              {editingLoot && (
                <div className="p-4 bg-stone-50 border-2 border-amber-400/60 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                    <h4 className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                      <Edit2 size={14} className="text-amber-600" />
                      <span>Editing Lore: {editingLoot.title}</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setEditingLoot(null)}
                      className="text-stone-400 hover:text-stone-600 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Type</label>
                      <select
                        value={editingLoot.type}
                        onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, type: e.target.value as any }) : null)}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      >
                        <option value="magic_item">⚔️ Magic Item</option>
                        <option value="npc">🧙 NPC Contact</option>
                        <option value="monster">🐉 Monster Dossier</option>
                        <option value="quest_hook">📜 Quest Hook</option>
                        <option value="tavern_rumor">🍺 Tavern Rumor</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Rarity / Tier</label>
                      <select
                        value={editingLoot.rarity || 'Rare'}
                        onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, rarity: e.target.value as any }) : null)}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      >
                        <option value="Common">Common</option>
                        <option value="Uncommon">Uncommon</option>
                        <option value="Rare">Rare</option>
                        <option value="Very Rare">Very Rare</option>
                        <option value="Legendary">Legendary</option>
                        <option value="Artifact">Artifact</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1 flex items-center gap-1">
                        <Palette size={12} className="text-amber-600" />
                        <span>Style / Card Look</span>
                      </label>
                      <select
                        value={editingLoot.styleTheme || template.bonusLootDefaultStyle || 'wotc'}
                        onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, styleTheme: e.target.value as any }) : null)}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      >
                        <option value="wotc">⚔️ WotC 5e Compendium</option>
                        <option value="pathfinder">🛡️ Pathfinder 2e Dossier</option>
                        <option value="classic">⚒️ Fantasy Forge Classic</option>
                      </select>
                    </div>
                  </div>

                  {/* Image / Artwork Input with Quick Presets for Editing */}
                  <div className="p-2.5 bg-stone-100/70 border border-stone-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-stone-800 flex items-center gap-1.5">
                        <ImageIcon size={13} className="text-amber-600" />
                        <span>Artwork / Token Image URL (Optional)</span>
                      </label>
                      {editingLoot.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingLoot(prev => prev ? ({ ...prev, imageUrl: '' }) : null)}
                          className="text-[10px] text-red-600 hover:text-red-800 font-bold cursor-pointer"
                        >
                          Remove image
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={editingLoot.imageUrl || ''}
                        onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, imageUrl: e.target.value }) : null)}
                        placeholder="Paste image URL (e.g. https://images.unsplash.com/...)"
                        className="flex-1 bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      />
                      {editingLoot.imageUrl && (
                        <div className="w-9 h-9 rounded-lg overflow-hidden border border-stone-300 shrink-0 bg-white shadow-2xs">
                          <img src={editingLoot.imageUrl} alt="preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                    {/* Presets */}
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span className="text-[10px] text-stone-400 font-bold">Presets:</span>
                      {PRESET_LOOT_IMAGES.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setEditingLoot(prev => prev ? ({ ...prev, imageUrl: preset.url }) : null)}
                          className="text-[10px] font-semibold px-2 py-0.5 bg-white hover:bg-amber-100 hover:text-amber-900 text-stone-600 rounded border border-stone-200 transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Title / Name</label>
                      <input
                        type="text"
                        value={editingLoot.title}
                        onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, title: e.target.value }) : null)}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 mb-1">Subtitle / Sub-category</label>
                      <input
                        type="text"
                        value={editingLoot.subtitle || ''}
                        onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, subtitle: e.target.value }) : null)}
                        className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Description & Lore</label>
                    <textarea
                      rows={2}
                      value={editingLoot.description}
                      onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, description: e.target.value }) : null)}
                      className="w-full bg-white border border-stone-300 rounded-lg p-2 text-xs font-medium text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Mechanics Snippet</label>
                    <textarea
                      rows={2}
                      value={editingLoot.statSnippet || ''}
                      onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, statSnippet: e.target.value }) : null)}
                      className="w-full bg-white border border-stone-300 rounded-lg p-2 text-xs font-mono text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">Quote or Hook</label>
                    <input
                      type="text"
                      value={editingLoot.quoteOrHook || ''}
                      onChange={(e) => setEditingLoot(prev => prev ? ({ ...prev, quoteOrHook: e.target.value }) : null)}
                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-900"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingLoot(null)}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 text-stone-600 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleUpdateEditingLoot}
                      className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                    >
                      Update Item
                    </button>
                  </div>
                </div>
              )}

              {/* Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="text-stone-400 text-[11px] font-bold mr-1">Filter:</span>
                {(['all', 'magic_item', 'npc', 'monster', 'quest_hook', 'tavern_rumor'] as const).map(typeKey => {
                  const label = typeKey === 'all' ? 'All Lore'
                    : typeKey === 'magic_item' ? 'Magic Items'
                    : typeKey === 'npc' ? 'NPCs'
                    : typeKey === 'monster' ? 'Monsters'
                    : typeKey === 'quest_hook' ? 'Quest Hooks'
                    : 'Tavern Rumors';
                  const count = typeKey === 'all' 
                    ? currentLootPool.length
                    : currentLootPool.filter(i => i.type === typeKey).length;
                  return (
                    <button
                      key={typeKey}
                      type="button"
                      onClick={() => setLootFilter(typeKey)}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        lootFilter === typeKey
                          ? 'bg-stone-900 text-white shadow-2xs'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {label} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Loot Pool Items List */}
              <div className="space-y-3">
                {currentLootPool
                  .filter(item => lootFilter === 'all' || item.type === lootFilter)
                  .map(item => {
                    const typeIcon = item.type === 'magic_item' ? '⚔️'
                      : item.type === 'npc' ? '🧙'
                      : item.type === 'monster' ? '🐉'
                      : item.type === 'quest_hook' ? '📜'
                      : '🍺';
                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-xl border transition-all ${
                          item.active !== false
                            ? 'bg-white border-stone-200 hover:border-amber-300'
                            : 'bg-stone-50/70 border-dashed border-stone-300 opacity-60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            {item.imageUrl && (
                              <div className="shrink-0 mt-0.5">
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  className="w-13 h-13 rounded-lg object-cover border border-stone-300 shadow-2xs"
                                />
                              </div>
                            )}
                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-base">{typeIcon}</span>
                                <span className="font-bold text-xs text-stone-900">{item.title}</span>
                                {item.rarity && (
                                  <span className="px-2 py-0.2 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-200">
                                    {item.rarity}
                                  </span>
                                )}
                                <span className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">
                                  {item.type.replace('_', ' ')}
                                </span>
                                {/* Style Badge */}
                                {item.styleTheme === 'pathfinder' ? (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-slate-900 text-amber-300 border border-slate-700">
                                    🛡️ PF2e Style
                                  </span>
                                ) : item.styleTheme === 'wotc' ? (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-red-950 text-amber-200 border border-red-800">
                                    ⚔️ WotC 5e
                                  </span>
                                ) : item.styleTheme === 'classic' ? (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300">
                                    ⚒️ Classic
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-medium text-stone-500 bg-stone-100 border border-stone-200">
                                    Inherit ({template.bonusLootDefaultStyle === 'pathfinder' ? 'PF2e' : template.bonusLootDefaultStyle === 'classic' ? 'Classic' : 'WotC'})
                                  </span>
                                )}
                              </div>
                              {item.subtitle && (
                                <div className="text-[11px] text-stone-500 font-medium italic">
                                  {item.subtitle}
                                </div>
                              )}
                              <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                                {item.description}
                              </p>
                              {item.statSnippet && (
                                <div className="mt-1 text-[11px] font-mono text-stone-700 bg-stone-50 px-2 py-1 rounded border border-stone-200 inline-block">
                                  {item.statSnippet}
                                </div>
                              )}
                              {item.quoteOrHook && (
                                <div className="text-[11px] text-amber-800 italic">
                                  "{item.quoteOrHook}"
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Item Controls */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleLootActive(item.id)}
                              className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                                item.active !== false
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                              }`}
                              title={item.active !== false ? 'Currently in rotation' : 'Excluded from rotation'}
                            >
                              {item.active !== false ? 'Active' : 'Muted'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLoot(item);
                                setIsAddingLoot(false);
                              }}
                              className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg cursor-pointer"
                              title="Edit Lore Item"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLoot(item.id)}
                              className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                              title="Delete Item"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 4: TEST DISPATCH */}
          {activeTab === 'test' && (
            <div className="bg-white border border-stone-200 rounded-2xl p-6 shadow-sm space-y-5">
              <div className="border-b border-stone-100 pb-3">
                <h3 className="font-bold text-sm text-stone-900 flex items-center gap-2">
                  <Send size={16} className="text-amber-600" />
                  <span>Send Real Test Email</span>
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Verify the exact visual layout and email deliverability directly in your personal inbox.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Target Recipient Email Address
                  </label>
                  <input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 focus:bg-white focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none"
                    placeholder="e.g. sithknight2@gmail.com"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Template To Send
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPreviewType('receipt')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        previewType === 'receipt'
                          ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-500/20'
                          : 'bg-white border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <div className="font-bold text-xs text-stone-900">Purchase Receipt</div>
                      <div className="text-[11px] text-stone-500 mt-0.5">With item breakdown & Forge Embers</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewType('tracking')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        previewType === 'tracking'
                          ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-500/20'
                          : 'bg-white border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <div className="font-bold text-xs text-stone-900">Tracking Update</div>
                      <div className="text-[11px] text-stone-500 mt-0.5">With carrier link & coordinates</div>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={testSending}
                  className="w-full py-3 bg-amber-600 hover:bg-amber-700 active:scale-98 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {testSending ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Dispatching Email...</span>
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      <span>Send Test {previewType === 'receipt' ? 'Receipt' : 'Tracking Update'} to {testEmail || 'Inbox'}</span>
                    </>
                  )}
                </button>

                {testResult && (
                  <div className={`p-3.5 rounded-xl border text-xs ${
                    testResult.success 
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}>
                    <div className="flex items-start gap-2">
                      {testResult.success ? (
                        <CheckCircle size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-bold">{testResult.success ? 'Success' : 'Dispatch Notice'}</div>
                        <div className="mt-0.5 text-[11px] leading-relaxed">{testResult.message}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Interactive Preview (5 Columns) */}
        <div className="lg:col-span-6 sticky top-24 space-y-3">
          {/* Preview Controls Header */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Eye size={15} className="text-amber-600" />
              <span className="text-xs font-bold text-stone-900">Interactive Preview:</span>
              <div className="flex items-center bg-stone-100 p-0.5 rounded-lg text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewType('receipt')}
                  className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                    previewType === 'receipt' ? 'bg-white shadow-2xs text-stone-900' : 'text-stone-500'
                  }`}
                >
                  Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewType('tracking')}
                  className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                    previewType === 'tracking' ? 'bg-white shadow-2xs text-stone-900' : 'text-stone-500'
                  }`}
                >
                  Tracking Update
                </button>
              </div>
            </div>

            {/* Viewport Width Toggle */}
            <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setPreviewMode('desktop')}
                title="Desktop Layout (600px)"
                className={`p-1.5 rounded-md transition-all cursor-pointer ${
                  previewMode === 'desktop' ? 'bg-white shadow-2xs text-amber-600' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <Monitor size={14} />
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('mobile')}
                title="Mobile Screen (380px)"
                className={`p-1.5 rounded-md transition-all cursor-pointer ${
                  previewMode === 'mobile' ? 'bg-white shadow-2xs text-amber-600' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <Smartphone size={14} />
              </button>
            </div>
          </div>

          {/* Email Canvas Frame */}
          <div className="bg-stone-200/70 border border-stone-300/80 rounded-2xl p-4 flex justify-center items-start overflow-auto max-h-[750px]">
            <div 
              className={`transition-all duration-300 w-full bg-white rounded-xl shadow-lg overflow-hidden border border-stone-300 ${
                previewMode === 'mobile' ? 'max-w-[380px]' : 'max-w-[600px]'
              }`}
            >
              {/* Simulated Email Client Subject Bar */}
              <div className="bg-stone-100 border-b border-stone-200 px-4 py-2 text-[11px] text-stone-600 flex items-center justify-between">
                <span className="truncate font-semibold">
                  <strong>Subject:</strong> {previewType === 'receipt' 
                    ? template.subjectTemplate.replace('{orderId}', 'ORD-94821')
                    : template.subjectShipped.replace('{orderId}', 'ORD-94821').replace('{trackingCode}', '9400111899562548972101')}
                </span>
                <span className="text-[10px] text-stone-400 shrink-0 ml-2">Inbox Preview</span>
              </div>

              {/* Rendered HTML via Iframe */}
              <iframe
                title="Email Preview"
                srcDoc={renderedPreviewHtml}
                className="w-full h-[640px] border-0"
                sandbox="allow-same-origin"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default ReceiptEmailCustomizer;
