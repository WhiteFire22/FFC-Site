import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, Save, Send, Eye, Code, Layout, Plus, Trash2, MoveUp, MoveDown, 
  Sparkles, Gift, Check, RefreshCw, Smartphone, Monitor, Tag, Copy, ShieldCheck, Type
} from 'lucide-react';
import { EmailTemplate, EmailBlock } from '../types';
import { renderTemplateToHtml, generateBlockInnerHtml, GOOGLE_FONT_URLS } from '../utils/emailEngine';
import { sanitizeEmailHtml } from '../lib/sanitize';

interface AdminEmailBuilderProps {
  template: EmailTemplate;
  onSave: (template: EmailTemplate) => void;
  onCancel: () => void;
  onTestSend?: (template: EmailTemplate, testEmail: string) => void;
}

export const AdminEmailBuilder: React.FC<AdminEmailBuilderProps> = ({
  template: initialTemplate,
  onSave,
  onCancel,
  onTestSend
}) => {
  const [template, setTemplate] = useState<EmailTemplate>(initialTemplate);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [testEmailModalOpen, setTestEmailModalOpen] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState('sithknight2@gmail.com');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [showFontCatalogModal, setShowFontCatalogModal] = useState(false);

  // Dynamically load Google Font stylesheets into document head so options and previews render accurately
  useEffect(() => {
    Object.entries(GOOGLE_FONT_URLS).forEach(([fontName, url]) => {
      const id = `gfont-${fontName.replace(/\s+/g, '-').toLowerCase()}`;
      if (!document.getElementById(id)) {
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = url;
        document.head.appendChild(link);
      }
    });
  }, []);

  const getFontCategoryLabel = (fontName: string): string => {
    switch (fontName) {
      case 'Cinzel': return 'Tabletop Fantasy Display';
      case 'Playfair Display': return 'Editorial Luxury Serif';
      case 'Plus Jakarta Sans': return 'Modern Clean Sans';
      case 'Outfit': return 'Geometric Sleek Sans';
      case 'Bricolage Grotesque': return 'Expressive Punchy Sans';
      case 'Cormorant Garamond': return 'Classic Parchment Serif';
      case 'JetBrains Mono': return 'Tech Codex Monospace';
      case 'Montserrat': return 'Bold Clean Sans';
      case 'Roboto': return 'Standard Clean Sans';
      default: return 'Custom Google Font';
    }
  };

  const availableTokens = [
    { token: '{{user.name}}', label: 'User Display Name' },
    { token: '{{user.email}}', label: 'User Email Address' },
    { token: '{{verification_link}}', label: 'Email Verification URL' },
    { token: '{{form.title}}', label: 'Form Title' },
    { token: '{{perk.title}}', label: 'Perk Title' },
    { token: '{{perk.code}}', label: 'Perk Coupon / Ember Code' },
    { token: '{{order.id}}', label: 'Order Number' },
    { token: '{{order.total}}', label: 'Order Total Price' }
  ];

  const handleCopyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const handleAddBlock = (type: EmailBlock['type']) => {
    const id = `b-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newBlock: EmailBlock = {
      id,
      type,
      title: type === 'header' ? 'FANTASY FORGE' : 
             type === 'hero' ? 'Welcome Adventurer!' : 
             type === 'image' ? 'Masterwork Artifact' :
             type === 'links' ? 'Quick Armory Links' :
             type === 'gallery' ? 'Featured Gear Showcase' :
             type === 'quote' ? 'Guild Reviews' :
             type === 'social' ? 'Connect With Our Dungeon Guild' :
             type === 'perk' ? 'Special Loot Unlocked' : 
             type === 'footer' ? '' :
             type === 'button' ? '' :
             type === 'text' ? 'Guild Notice' : 'Block Title',
      content: type === 'header' ? 'Masterwork Apparel & Gear' :
               type === 'hero' ? 'Explore our masterwork apparel forged for tabletop RPG enthusiasts.' : 
               type === 'text' ? 'Your journey begins here. Check out your latest rewards below.' : 
               type === 'footer' ? '© 2026 Fantasy Forge Creations · All Rights Reserved' :
               type === 'quote' ? 'The craft and fabric of these tees withstand wild monster crawls and endless washing.' : '',
      buttonText: type === 'button' ? 'Claim Your Reward' : undefined,
      buttonUrl: type === 'button' ? 'https://fantasyforge.shop' : undefined,
      imageUrl: (type === 'hero' || type === 'image') ? 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1200' : undefined,
      imageAlt: type === 'image' ? 'Fantasy RPG Apparel' : undefined,
      imageLinkUrl: type === 'image' ? 'https://fantasyforge.shop' : undefined,
      imageCaption: type === 'image' ? 'Original fantasy graphic apparel designed by an active DM.' : undefined,
      imageWidth: type === 'image' ? '100%' : undefined,
      perkType: type === 'perk' ? 'embers' : undefined,
      perkCode: type === 'perk' ? 'VALUE:' : undefined,
      perkValue: type === 'perk' ? '100' : undefined,
      quoteAuthor: type === 'quote' ? 'Dungeon Master Marcus' : undefined,
      quoteAvatarUrl: type === 'quote' ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200' : undefined,
      linksList: type === 'links' ? [
        { id: 'l1', label: '🛡️ Armory Catalog', url: 'https://fantasyforge.shop', style: 'button' },
        { id: 'l2', label: '🔥 Vault Drops', url: 'https://fantasyforge.shop/seasonal', style: 'outline' },
        { id: 'l3', label: '📜 Guild FAQ', url: 'https://fantasyforge.shop/faq', style: 'link' }
      ] : undefined,
      galleryItems: type === 'gallery' ? [
        { id: 'g1', imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600', title: 'Sorcerer Crest Tee', subtitle: '$24.99 USD', linkUrl: 'https://fantasyforge.shop' },
        { id: 'g2', imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600', title: 'Dragon Ember Hoodie', subtitle: '$39.99 USD', linkUrl: 'https://fantasyforge.shop' }
      ] : undefined,
      socialLinks: type === 'social' ? [
        { platform: 'website', url: 'https://fantasyforge.shop', label: '🌐 Web' },
        { platform: 'instagram', url: 'https://instagram.com', label: '📸 Instagram' },
        { platform: 'discord', url: 'https://discord.gg', label: '💬 Discord' }
      ] : undefined,
      htmlSnippet: type === 'richHtml' ? `<div style="background: linear-gradient(135deg, #312E81 0%, #1E1B4B 100%); padding: 20px; border-radius: 12px; border: 1px solid #6366F1; text-align: center;">
  <span style="background: #4F46E5; color: #FFF; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">🔥 Limited Time Drop</span>
  <h3 style="color: #FFF; font-size: 18px; margin: 10px 0 4px 0;">Shadow & Ember Codex</h3>
  <p style="color: #C7D2FE; font-size: 13px; margin: 0 0 12px 0;">Unlock exclusive loot rewards with every order.</p>
  <a href="https://fantasyforge.shop" style="display: inline-block; background: #F59E0B; color: #000; font-weight: 900; padding: 8px 18px; border-radius: 6px; text-decoration: none;">Claim Loot Now →</a>
</div>` : undefined,
      styles: {
        backgroundColor: type === 'header' || type === 'perk' || type === 'quote' ? '#1E293B' : '#0F172A',
        textColor: '#FFFFFF',
        textAlign: 'center',
        padding: '20px'
      }
    };

    setTemplate(prev => ({
      ...prev,
      blocks: [...(prev.blocks || []), newBlock]
    }));
  };

  const handleUpdateBlock = (index: number, updated: EmailBlock) => {
    const newBlocks = [...(template.blocks || [])];
    newBlocks[index] = updated;
    setTemplate(prev => ({ ...prev, blocks: newBlocks }));
  };

  const handleRemoveBlock = (index: number) => {
    const newBlocks = (template.blocks || []).filter((_, i) => i !== index);
    setTemplate(prev => ({ ...prev, blocks: newBlocks }));
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    const blocks = [...(template.blocks || [])];
    if (direction === 'up' && index > 0) {
      const temp = blocks[index - 1];
      blocks[index - 1] = blocks[index];
      blocks[index] = temp;
    } else if (direction === 'down' && index < blocks.length - 1) {
      const temp = blocks[index + 1];
      blocks[index + 1] = blocks[index];
      blocks[index] = temp;
    }
    setTemplate(prev => ({ ...prev, blocks }));
  };

  const renderedHtmlPreview = renderTemplateToHtml(template, {
    userName: 'Cameron Ashby',
    userEmail: 'sithknight2@gmail.com',
    verificationLink: 'https://fantasyforge.shop/verify?token=demo-token-9876',
    formTitle: 'Guild Membership Application',
    perkTitle: template.attachedPerk?.description || '100 Forge Embers',
    perkCode: typeof template.attachedPerk?.perkValue === 'string' ? template.attachedPerk.perkValue : 'GUILD-BONUS-2026',
    orderId: 'FF-99481',
    orderTotal: '54.99'
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Action & Mode Header */}
      <div className="bg-white dark:bg-stone-850 p-5 rounded-3xl border border-stone-200 dark:border-stone-750 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-300 rounded-xl transition-all cursor-pointer"
            title="Back to Templates"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] font-mono font-bold uppercase tracking-wider">
                {template.category}
              </span>
              <span className="text-xs font-mono text-stone-400">ID: {template.id}</span>
            </div>
            <h2 className="text-xl font-heading font-black text-stone-900 dark:text-stone-100 mt-0.5">
              Editing: {template.name || 'Untitled Email Template'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher */}
          <div className="p-1 bg-stone-100 dark:bg-stone-800 rounded-xl flex items-center gap-1 border border-stone-200 dark:border-stone-700">
            <button
              type="button"
              onClick={() => setTemplate({ ...template, editorMode: 'visual' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                template.editorMode === 'visual'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              <Layout size={14} />
              <span>Visual Blocks</span>
            </button>
            <button
              type="button"
              onClick={() => setTemplate({ ...template, editorMode: 'html' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                template.editorMode === 'html'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              <Code size={14} />
              <span>Custom HTML</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTestEmailModalOpen(true)}
            className="px-3.5 py-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border border-stone-200 dark:border-stone-700"
          >
            <Send size={14} className="text-amber-500" />
            <span>Test Send</span>
          </button>

          <button
            type="button"
            onClick={() => onSave(template)}
            className="px-5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-amber-500/20"
          >
            <Save size={15} />
            <span>Save Template</span>
          </button>
        </div>
      </div>

      {/* Template Settings Bar */}
      <div className="bg-white dark:bg-stone-850 p-5 rounded-3xl border border-stone-200 dark:border-stone-750 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label className="block text-xs font-black uppercase text-stone-600 dark:text-stone-300 mb-1.5">
              Template Internal Name
            </label>
            <input
              type="text"
              value={template.name}
              onChange={e => setTemplate({ ...template, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 outline-none focus:border-amber-500"
              placeholder="e.g. Account Registration & Verification"
            />
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-black uppercase text-stone-600 dark:text-stone-300 mb-1.5">
              Email Subject Line (Supports Token Placeholders)
            </label>
            <input
              type="text"
              value={template.subject}
              onChange={e => setTemplate({ ...template, subject: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 outline-none focus:border-amber-500"
              placeholder="e.g. Welcome to Fantasy Forge {{user.email}}!"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-black uppercase text-stone-600 dark:text-stone-300 mb-1.5">
              Category
            </label>
            <select
              value={template.category}
              onChange={e => setTemplate({ ...template, category: e.target.value as any })}
              className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 outline-none focus:border-amber-500"
            >
              <option value="account">Account</option>
              <option value="form">Form Response</option>
              <option value="order">Order Receipt</option>
              <option value="perk">Perk Drop</option>
              <option value="custom">Custom</option>
            </select>
          </div>
        </div>

        {/* Dynamic Variable Tokens Bar */}
        <div className="p-3 bg-amber-50/70 dark:bg-amber-950/40 rounded-2xl border border-amber-200/60 dark:border-amber-800/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase text-amber-900 dark:text-amber-300 tracking-wider flex items-center gap-1.5">
              <Sparkles size={13} className="text-amber-500" /> Dynamic Variable Tokens (Click to Copy into Template)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {availableTokens.map(tok => (
              <button
                key={tok.token}
                type="button"
                onClick={() => handleCopyToken(tok.token)}
                className="px-2.5 py-1 bg-white dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                title={`Copy ${tok.label}`}
              >
                <span>{tok.token}</span>
                {copiedToken === tok.token ? (
                  <Check size={12} className="text-emerald-500" />
                ) : (
                  <Copy size={11} className="text-stone-400" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Creative Design, Google Fonts & Background Color Customizer Panel */}
        <div className="p-4 bg-stone-50 dark:bg-stone-800/90 rounded-2xl border border-stone-200 dark:border-stone-700 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200 dark:border-stone-700">
            <div className="flex items-center gap-2">
              <Tag size={16} className="text-amber-500" />
              <h4 className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                Creative Styling, Google Fonts & Canvas Backgrounds
              </h4>
            </div>
            <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
              Default Font: <strong className="text-amber-600 dark:text-amber-400 font-bold" style={{ fontFamily: template.fontFamily || 'Plus Jakarta Sans' }}>{template.fontFamily || 'Plus Jakarta Sans'}</strong>
            </span>
          </div>

          {/* Quick Creative Color Presets Strip */}
          <div className="space-y-1.5">
            <label className="block text-[10px] font-black uppercase text-stone-500 tracking-wider">
              Quick Theme Presets (Instant Color Palette Apply)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { name: '🛡️ Obsidian Vault', outer: '#0B0F17', card: '#1E293B', accent: '#F59E0B', text: '#FFFFFF', border: '#334155' },
                { name: '📜 Parchment Codex', outer: '#FAF5EF', card: '#FFFFFF', accent: '#D97706', text: '#1E293B', border: '#E5E7EB' },
                { name: '👑 Royal Indigo', outer: '#090D16', card: '#1E1B4B', accent: '#818CF8', text: '#F8FAFC', border: '#3730A3' },
                { name: '🔥 Crimson Forge', outer: '#1A0505', card: '#450A0A', accent: '#EF4444', text: '#FEF2F2', border: '#7F1D1D' },
                { name: '🌲 Forest Realm', outer: '#022C22', card: '#064E3B', accent: '#10B981', text: '#ECFDF5', border: '#047857' },
                { name: '🔮 Velvet Night', outer: '#111827', card: '#1F2937', accent: '#A855F7', text: '#F9FAFB', border: '#374151' },
                { name: '✨ Gold Embossed', outer: '#1C1917', card: '#292524', accent: '#EAB308', text: '#FAFAF9', border: '#78716C' },
                { name: '🤍 Clean Minimalist', outer: '#F3F4F6', card: '#FFFFFF', accent: '#2563EB', text: '#111827', border: '#E5E7EB' }
              ].map(preset => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setTemplate({
                    ...template,
                    outerBackgroundColor: preset.outer,
                    cardBackgroundColor: preset.card,
                    accentColor: preset.accent,
                    textColor: preset.text,
                    borderColor: preset.border
                  })}
                  className="px-2.5 py-1 bg-white dark:bg-stone-900 hover:bg-stone-100 dark:hover:bg-stone-750 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-bold text-stone-800 dark:text-stone-200 transition-all cursor-pointer shadow-2xs"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 pt-2">
            {/* Google Fonts Selector */}
            <div className="md:col-span-4">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-black uppercase text-stone-500">
                  Google Font Typeface
                </label>
                <button
                  type="button"
                  onClick={() => setShowFontCatalogModal(true)}
                  className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  <Eye size={11} /> Visual Font Catalog
                </button>
              </div>
              <select
                value={template.fontFamily || 'Plus Jakarta Sans'}
                onChange={e => setTemplate({ ...template, fontFamily: e.target.value })}
                className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 outline-none focus:border-amber-500"
                style={{ fontFamily: template.fontFamily || 'Plus Jakarta Sans' }}
              >
                {Object.keys(GOOGLE_FONT_URLS).map(fontName => (
                  <option 
                    key={fontName} 
                    value={fontName} 
                    style={{ fontFamily: fontName, padding: '4px 8px' }}
                  >
                    {fontName} ({getFontCategoryLabel(fontName)})
                  </option>
                ))}
              </select>
            </div>

            {/* Outer Canvas Background Color */}
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                Outer Canvas BG
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={template.outerBackgroundColor || '#0B0F17'}
                  onChange={e => setTemplate({ ...template, outerBackgroundColor: e.target.value })}
                  className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                />
                <input
                  type="text"
                  value={template.outerBackgroundColor || '#0B0F17'}
                  onChange={e => setTemplate({ ...template, outerBackgroundColor: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono font-bold"
                />
              </div>
            </div>

            {/* Inner Card Background Color */}
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                Inner Card BG
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={template.cardBackgroundColor || '#1E293B'}
                  onChange={e => setTemplate({ ...template, cardBackgroundColor: e.target.value })}
                  className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                />
                <input
                  type="text"
                  value={template.cardBackgroundColor || '#1E293B'}
                  onChange={e => setTemplate({ ...template, cardBackgroundColor: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono font-bold"
                />
              </div>
            </div>

            {/* Accent Color */}
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                Accent / Button Color
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={template.accentColor || '#D97706'}
                  onChange={e => setTemplate({ ...template, accentColor: e.target.value })}
                  className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                />
                <input
                  type="text"
                  value={template.accentColor || '#D97706'}
                  onChange={e => setTemplate({ ...template, accentColor: e.target.value })}
                  className="w-full px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono font-bold"
                />
              </div>
            </div>

            {/* Border Radius */}
            <div className="md:col-span-2">
              <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                Card Radius
              </label>
              <select
                value={template.borderRadius || '16px'}
                onChange={e => setTemplate({ ...template, borderRadius: e.target.value })}
                className="w-full px-2 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-bold"
              >
                <option value="24px">24px (Pill Soft)</option>
                <option value="16px">16px (Rounded)</option>
                <option value="8px">8px (Compact)</option>
                <option value="0px">0px (Sharp Box)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Attached Bonus Perk Settings */}
        <div className="p-3.5 bg-stone-50 dark:bg-stone-800/80 rounded-2xl border border-stone-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold shrink-0">
              <Gift size={16} />
            </div>
            <div>
              <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">
                Automatic Bonus Perk Attachment
              </span>
              <span className="text-[11px] text-stone-500 dark:text-stone-400 block">
                Automatically grant Forge Embers or promo coupon codes when this email is triggered.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={template.attachedPerk?.perkType || 'none'}
              onChange={e => {
                const val = e.target.value;
                if (val === 'none') {
                  setTemplate({ ...template, attachedPerk: undefined });
                } else {
                  setTemplate({
                    ...template,
                    attachedPerk: {
                      perkType: val as any,
                      perkValue: val === 'embers' ? 100 : 'GUILD15',
                      description: val === 'embers' ? '100 Bonus Embers' : '15% Off Coupon'
                    }
                  });
                }
              }}
              className="px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
            >
              <option value="none">No Perk Attached</option>
              <option value="embers">Forge Embers (+Credits)</option>
              <option value="coupon">Promo Coupon Code</option>
            </select>

            {template.attachedPerk && (
              <>
                <input
                  type="text"
                  value={template.attachedPerk.perkValue}
                  onChange={e => setTemplate({
                    ...template,
                    attachedPerk: { ...template.attachedPerk!, perkValue: e.target.value }
                  })}
                  placeholder="Perk Value (e.g. 100 or GUILD15)"
                  className="w-32 px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                />
                <input
                  type="text"
                  value={template.attachedPerk.description || ''}
                  onChange={e => setTemplate({
                    ...template,
                    attachedPerk: { ...template.attachedPerk!, description: e.target.value }
                  })}
                  placeholder="Perk Label / Description ({{perk.title}})"
                  className="w-48 px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Editor Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: Visual Block Builder or Custom HTML Editor */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white dark:bg-stone-850 p-5 rounded-3xl border border-stone-200 dark:border-stone-750 space-y-4 shadow-sm">
            {template.editorMode === 'visual' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-750">
                  <h3 className="text-sm font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <Layout size={16} className="text-amber-500" />
                    <span>Email Visual Blocks</span>
                    <span className="px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 text-[10px] font-mono">
                      {template.blocks?.length || 0} blocks
                    </span>
                  </h3>

                  {/* Add Block Toolbar Buttons */}
                  <div className="flex flex-wrap items-center gap-1">
                    {(['header', 'hero', 'text', 'image', 'links', 'button', 'perk', 'gallery', 'quote', 'social', 'richHtml', 'divider', 'footer'] as const).map(bType => (
                      <button
                        key={bType}
                        type="button"
                        onClick={() => handleAddBlock(bType)}
                        className="px-2 py-1 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-300 rounded-lg text-[10px] font-bold capitalize transition-all cursor-pointer flex items-center gap-1"
                      >
                        <Plus size={10} /> {bType}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick All-Blocks Mode Switcher Bar */}
                {template.blocks && template.blocks.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-stone-100/80 dark:bg-stone-800/60 rounded-xl border border-stone-200/80 dark:border-stone-700 text-[11px]">
                    <span className="text-stone-600 dark:text-stone-300 font-semibold flex items-center gap-1.5">
                      <Code size={13} className="text-amber-500" />
                      <span>Each block can be edited using Visual Fields or raw HTML code:</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (template.blocks || []).map(b => ({
                            ...b,
                            useCustomHtml: true,
                            htmlSnippet:
                              b.htmlSnippet !== undefined && b.htmlSnippet.trim() !== ''
                                ? b.htmlSnippet
                                : generateBlockInnerHtml(b, template),
                          }));
                          setTemplate(prev => ({ ...prev, blocks: updated }));
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold text-[10px] hover:bg-slate-800 cursor-pointer flex items-center gap-1"
                      >
                        <Code size={11} />
                        <span>Switch All Blocks to HTML</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = (template.blocks || []).map(b =>
                            b.type === 'richHtml' ? b : { ...b, useCustomHtml: false }
                          );
                          setTemplate(prev => ({ ...prev, blocks: updated }));
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 font-bold text-[10px] hover:bg-stone-50 cursor-pointer flex items-center gap-1"
                      >
                        <Layout size={11} />
                        <span>Switch All to Visual Fields</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Blocks List */}
                {(!template.blocks || template.blocks.length === 0) ? (
                  <div className="py-12 text-center border-2 border-dashed border-stone-200 dark:border-stone-750 rounded-2xl text-xs text-stone-400">
                    No visual blocks added yet. Click "+ Image", "+ Links", "+ Gallery", or "+ Text" above to start building.
                  </div>
                ) : (
                  <div className="space-y-3.5 max-h-[650px] overflow-y-auto pr-1">
                    {template.blocks.map((block, idx) => {
                      const isBlockHtmlMode = Boolean(block.useCustomHtml) || block.type === 'richHtml';
                      return (
                      <div 
                        key={block.id || idx}
                        className="p-4 bg-stone-50 dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 space-y-3 relative group"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/60 dark:border-stone-700 pb-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black uppercase text-amber-600 dark:text-amber-400 font-mono flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center text-[10px]">
                                {idx + 1}
                              </span>
                              <span>{block.type} block</span>
                            </span>
                            {block.styles?.fontFamily && (
                              <span 
                                className="px-2 py-0.5 rounded-md bg-stone-200 dark:bg-stone-700 text-[10px] font-bold text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-600"
                                style={{ fontFamily: block.styles.fontFamily }}
                              >
                                {block.styles.fontFamily}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {/* Per-Block Visual vs HTML Mode Toggle */}
                            {block.type !== 'richHtml' && (
                              <div className="p-0.5 bg-stone-200/80 dark:bg-stone-900 rounded-lg flex items-center border border-stone-300/80 dark:border-stone-700 mr-1">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateBlock(idx, { ...block, useCustomHtml: false })}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                    !isBlockHtmlMode
                                      ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-white shadow-2xs'
                                      : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                                  }`}
                                  title="Edit block using structured visual fields"
                                >
                                  <Layout size={10} />
                                  <span>Visual</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const seededHtml =
                                      block.htmlSnippet !== undefined && block.htmlSnippet.trim() !== ''
                                        ? block.htmlSnippet
                                        : generateBlockInnerHtml(block, template);
                                    handleUpdateBlock(idx, {
                                      ...block,
                                      useCustomHtml: true,
                                      htmlSnippet: seededHtml,
                                    });
                                  }}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                    isBlockHtmlMode
                                      ? 'bg-amber-500 text-slate-950 font-black shadow-2xs'
                                      : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                                  }`}
                                  title="Edit this block's HTML code directly"
                                >
                                  <Code size={10} />
                                  <span>Edit HTML</span>
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => handleMoveBlock(idx, 'up')}
                              disabled={idx === 0}
                              className="p-1 hover:bg-stone-200 dark:hover:bg-stone-700 rounded text-stone-500 disabled:opacity-30 cursor-pointer"
                              title="Move Up"
                            >
                              <MoveUp size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveBlock(idx, 'down')}
                              disabled={idx === (template.blocks?.length || 0) - 1}
                              className="p-1 hover:bg-stone-200 dark:hover:bg-stone-700 rounded text-stone-500 disabled:opacity-30 cursor-pointer"
                              title="Move Down"
                            >
                              <MoveDown size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveBlock(idx)}
                              className="p-1 hover:bg-rose-100 text-rose-500 rounded cursor-pointer"
                              title="Delete Block"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {/* Block Fields */}
                        <div className="space-y-2.5">
                          {isBlockHtmlMode ? (
                            /* Per-Block Direct HTML Code Editor */
                            <div className="space-y-2.5 p-3 bg-white dark:bg-stone-900 rounded-xl border border-amber-400/50 dark:border-amber-500/40">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                                  <Code size={12} />
                                  <span>Block #{idx + 1} ({block.type}) — Direct HTML Code Editor</span>
                                </label>
                                {block.type !== 'richHtml' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateBlock(idx, {
                                        ...block,
                                        htmlSnippet: generateBlockInnerHtml(block, template),
                                      })
                                    }
                                    className="px-2 py-0.5 bg-stone-100 dark:bg-stone-800 hover:bg-amber-500 hover:text-slate-950 text-stone-600 dark:text-stone-300 rounded text-[9px] font-bold transition-all cursor-pointer flex items-center gap-1"
                                    title="Overwrite HTML editor with markup generated from this block's visual fields"
                                  >
                                    <RefreshCw size={10} />
                                    <span>Reset HTML from Visual Fields</span>
                                  </button>
                                )}
                              </div>

                              {/* Quick HTML Tag & Variable Insertion Toolbar */}
                              <div className="flex flex-wrap items-center gap-1 pb-1 border-b border-stone-100 dark:border-stone-800">
                                {[
                                  { label: '<h2>Heading</h2>', snippet: `<h2 style="margin:0 0 8px 0;font-size:20px;font-weight:800;color:#F59E0B;">Heading Text</h2>` },
                                  { label: '<p>Paragraph</p>', snippet: `<p style="margin:4px 0 0 0;font-size:14px;line-height:1.6;">Paragraph text here</p>` },
                                  { label: '<b>Bold</b>', snippet: `<strong>Bold Text</strong>` },
                                  { label: '<i>Italic</i>', snippet: `<em>Italic Text</em>` },
                                  { label: '🔗 Link', snippet: `<a href="https://fantasyforge.shop" style="color:#F59E0B;text-decoration:underline;font-weight:700;">Link Text</a>` },
                                  { label: '🔘 Button', snippet: `<a href="https://fantasyforge.shop" style="display:inline-block;background:#D97706;color:#FFFFFF;padding:10px 22px;border-radius:8px;font-weight:800;text-decoration:none;">Button Text</a>` },
                                  { label: '🎨 Gold Span', snippet: `<span style="color:#F59E0B;font-weight:bold;">Highlighted Text</span>` },
                                  { label: '{{user.name}}', snippet: `{{user.name}}` },
                                  { label: '{{perk.code}}', snippet: `{{perk.code}}` },
                                ].map(helper => (
                                  <button
                                    key={helper.label}
                                    type="button"
                                    onClick={() =>
                                      handleUpdateBlock(idx, {
                                        ...block,
                                        htmlSnippet: `${block.htmlSnippet ?? generateBlockInnerHtml(block, template)}\n${helper.snippet}`,
                                      })
                                    }
                                    className="px-1.5 py-0.5 text-[9px] font-mono font-bold bg-stone-100 dark:bg-stone-800 hover:bg-amber-500 hover:text-slate-950 text-stone-700 dark:text-stone-300 rounded cursor-pointer border border-stone-200 dark:border-stone-700"
                                  >
                                    + {helper.label}
                                  </button>
                                ))}
                              </div>

                              <textarea
                                rows={6}
                                value={block.htmlSnippet !== undefined ? block.htmlSnippet : generateBlockInnerHtml(block, template)}
                                onChange={e =>
                                  handleUpdateBlock(idx, {
                                    ...block,
                                    useCustomHtml: true,
                                    htmlSnippet: e.target.value,
                                  })
                                }
                                placeholder="<div>Enter custom HTML for this block...</div>"
                                className="w-full p-3 bg-slate-950 text-amber-300 font-mono text-xs rounded-xl border border-stone-800 outline-none focus:border-amber-500 leading-relaxed"
                              />
                            </div>
                          ) : (
                            <>
                          {/* Title / Headline Input */}
                          {(block.type === 'header' || block.type === 'hero' || block.type === 'text' || block.type === 'perk' || block.type === 'image' || block.type === 'links' || block.type === 'gallery' || block.type === 'social' || block.type === 'quote' || block.type === 'button' || block.type === 'footer') && (
                            <div>
                              <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                                {block.type === 'header'
                                  ? 'Header Brand Title (Main Heading)'
                                  : block.type === 'footer'
                                  ? 'Footer Title / Heading (Optional)'
                                  : block.type === 'button'
                                  ? 'Heading Text Above Button (Optional)'
                                  : 'Title / Headline'}
                              </label>
                              <input
                                type="text"
                                value={block.title ?? ''}
                                onChange={e => handleUpdateBlock(idx, { ...block, title: e.target.value })}
                                placeholder={block.type === 'header' ? 'e.g. FANTASY FORGE' : 'Enter heading text (or leave blank to hide)...'}
                                className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                                style={{ fontFamily: block.styles?.fontFamily || template.fontFamily || 'Plus Jakarta Sans' }}
                              />
                            </div>
                          )}

                          {/* Header Subtitle / Tagline Input (e.g. "Masterwork Apparel & Gear") */}
                          {block.type === 'header' && (
                            <div>
                              <label className="block text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 mb-1">
                                Header Subtitle / Tagline (Text Below Brand Title)
                              </label>
                              <input
                                type="text"
                                value={block.content ?? ''}
                                onChange={e => handleUpdateBlock(idx, { ...block, content: e.target.value })}
                                placeholder="e.g. Masterwork Apparel & Gear (leave blank to hide)"
                                className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-700/70 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                                style={{ fontFamily: block.styles?.fontFamily || template.fontFamily || 'Plus Jakarta Sans' }}
                              />
                            </div>
                          )}

                          {/* Content / Body Prose with Rich Formatting Toolbar */}
                          {(block.type === 'hero' || block.type === 'text' || block.type === 'footer' || block.type === 'perk' || block.type === 'quote' || block.type === 'button') && (
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="block text-[10px] font-black uppercase text-stone-500">
                                  {block.type === 'footer'
                                    ? 'Footer Text / Copyright Line'
                                    : block.type === 'quote'
                                    ? 'Quote Text'
                                    : block.type === 'button'
                                    ? 'Subtext Below Button (Optional)'
                                    : 'Content / Rich HTML Text'}
                                </label>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateBlock(idx, { ...block, content: (block.content || '') + ' <strong>Bold Text</strong>' })}
                                    className="px-1.5 py-0.5 text-[9px] font-bold bg-stone-200 dark:bg-stone-700 hover:bg-amber-500 hover:text-slate-950 rounded cursor-pointer"
                                    title="Add Bold HTML"
                                  >
                                    <b>B</b>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateBlock(idx, { ...block, content: (block.content || '') + ' <em>Italic Text</em>' })}
                                    className="px-1.5 py-0.5 text-[9px] font-bold bg-stone-200 dark:bg-stone-700 hover:bg-amber-500 hover:text-slate-950 rounded cursor-pointer"
                                    title="Add Italic HTML"
                                  >
                                    <i>I</i>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateBlock(idx, { ...block, content: (block.content || '') + ' <a href="https://fantasyforge.shop" style="color:#F59E0B;text-decoration:underline;">Link Text</a>' })}
                                    className="px-1.5 py-0.5 text-[9px] font-bold bg-stone-200 dark:bg-stone-700 hover:bg-amber-500 hover:text-slate-950 rounded cursor-pointer"
                                    title="Add Hyperlink"
                                  >
                                    🔗 Link
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateBlock(idx, { ...block, content: (block.content || '') + ' <span style="color:#F59E0B;font-weight:bold;">Gold Highlight</span>' })}
                                    className="px-1.5 py-0.5 text-[9px] font-bold bg-stone-200 dark:bg-stone-700 hover:bg-amber-500 hover:text-slate-950 rounded cursor-pointer"
                                    title="Add Gold Accent Span"
                                  >
                                    🎨 Gold
                                  </button>
                                </div>
                              </div>
                              <textarea
                                rows={block.type === 'button' || block.type === 'footer' ? 2 : 3}
                                value={block.content || ''}
                                onChange={e => handleUpdateBlock(idx, { ...block, content: e.target.value })}
                                className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs outline-none leading-relaxed font-sans"
                                style={{ fontFamily: block.styles?.fontFamily || template.fontFamily || 'Plus Jakarta Sans' }}
                              />
                            </div>
                          )}

                          {/* Standalone Image Block Controls */}
                          {block.type === 'image' && (
                            <div className="space-y-2 p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700">
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <label className="block text-[10px] font-black uppercase text-stone-500">Image Source URL</label>
                                  <div className="flex gap-1">
                                    {[
                                      { name: '🖼️ Hero Art', url: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1200' },
                                      { name: '👕 Tee Mockup', url: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=1200' },
                                      { name: '🎲 Dice Box', url: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=1200' }
                                    ].map(preset => (
                                      <button
                                        key={preset.name}
                                        type="button"
                                        onClick={() => handleUpdateBlock(idx, { ...block, imageUrl: preset.url })}
                                        className="text-[9px] font-bold px-1.5 py-0.5 bg-stone-100 dark:bg-stone-800 hover:bg-amber-500 hover:text-slate-950 rounded cursor-pointer"
                                      >
                                        {preset.name}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                                <input
                                  type="text"
                                  value={block.imageUrl || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, imageUrl: e.target.value })}
                                  placeholder="https://..."
                                  className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono outline-none"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Click Target Link URL (Optional)</label>
                                  <input
                                    type="text"
                                    value={block.imageLinkUrl || ''}
                                    onChange={e => handleUpdateBlock(idx, { ...block, imageLinkUrl: e.target.value })}
                                    placeholder="https://fantasyforge.shop"
                                    className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Image Width</label>
                                  <select
                                    value={block.imageWidth || '100%'}
                                    onChange={e => handleUpdateBlock(idx, { ...block, imageWidth: e.target.value })}
                                    className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                                  >
                                    <option value="100%">100% (Full Width)</option>
                                    <option value="80%">80% (Medium)</option>
                                    <option value="50%">50% (Compact)</option>
                                    <option value="250px">250px (Fixed Icon)</option>
                                  </select>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Alt Text</label>
                                  <input
                                    type="text"
                                    value={block.imageAlt || ''}
                                    onChange={e => handleUpdateBlock(idx, { ...block, imageAlt: e.target.value })}
                                    placeholder="Artwork description"
                                    className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Image Caption</label>
                                  <input
                                    type="text"
                                    value={block.imageCaption || ''}
                                    onChange={e => handleUpdateBlock(idx, { ...block, imageCaption: e.target.value })}
                                    placeholder="e.g. Hand-crafted artwork by DM Marcus"
                                    className="w-full px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Hero Image Field */}
                          {block.type === 'hero' && (
                            <div>
                              <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Hero Image URL & Click Link</label>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={block.imageUrl || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, imageUrl: e.target.value })}
                                  placeholder="Hero Image URL"
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs outline-none font-mono"
                                />
                                <input
                                  type="text"
                                  value={block.imageLinkUrl || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, imageLinkUrl: e.target.value })}
                                  placeholder="Optional Target Link URL"
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs outline-none font-mono"
                                />
                              </div>
                            </div>
                          )}

                          {/* Multi-Link Callouts Block Controls */}
                          {block.type === 'links' && (
                            <div className="space-y-2 p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700">
                              <div className="flex items-center justify-between pb-1 border-b border-stone-200 dark:border-stone-700">
                                <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">
                                  Action Link Buttons / Navigation Bar
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const current = block.linksList || [];
                                    handleUpdateBlock(idx, {
                                      ...block,
                                      linksList: [...current, { id: `l-${Date.now()}`, label: 'New Link', url: 'https://fantasyforge.shop', style: 'button' }]
                                    });
                                  }}
                                  className="px-2 py-0.5 bg-amber-500 text-slate-950 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={10} /> Add Link
                                </button>
                              </div>

                              {(block.linksList || []).map((lnk, lIdx) => (
                                <div key={lnk.id || lIdx} className="grid grid-cols-12 gap-1.5 items-center">
                                  <input
                                    type="text"
                                    value={lnk.label}
                                    onChange={e => {
                                      const updatedList = [...(block.linksList || [])];
                                      updatedList[lIdx] = { ...lnk, label: e.target.value };
                                      handleUpdateBlock(idx, { ...block, linksList: updatedList });
                                    }}
                                    placeholder="Label"
                                    className="col-span-4 px-2 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-bold"
                                  />
                                  <input
                                    type="text"
                                    value={lnk.url}
                                    onChange={e => {
                                      const updatedList = [...(block.linksList || [])];
                                      updatedList[lIdx] = { ...lnk, url: e.target.value };
                                      handleUpdateBlock(idx, { ...block, linksList: updatedList });
                                    }}
                                    placeholder="URL"
                                    className="col-span-5 px-2 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono"
                                  />
                                  <select
                                    value={lnk.style || 'button'}
                                    onChange={e => {
                                      const updatedList = [...(block.linksList || [])];
                                      updatedList[lIdx] = { ...lnk, style: e.target.value as any };
                                      handleUpdateBlock(idx, { ...block, linksList: updatedList });
                                    }}
                                    className="col-span-2 px-1.5 py-1 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-[10px] font-bold"
                                  >
                                    <option value="button">Solid</option>
                                    <option value="outline">Outline</option>
                                    <option value="link">Text</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updatedList = (block.linksList || []).filter((_, i) => i !== lIdx);
                                      handleUpdateBlock(idx, { ...block, linksList: updatedList });
                                    }}
                                    className="col-span-1 p-1 text-rose-500 hover:bg-rose-100 rounded cursor-pointer text-center"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* 2-Column Gallery Showcase Controls */}
                          {block.type === 'gallery' && (
                            <div className="space-y-2 p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700">
                              <div className="flex items-center justify-between pb-1 border-b border-stone-200 dark:border-stone-700">
                                <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">
                                  2-Column Item Showcase Grid
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const current = block.galleryItems || [];
                                    handleUpdateBlock(idx, {
                                      ...block,
                                      galleryItems: [...current, { id: `g-${Date.now()}`, imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600', title: 'New Item', subtitle: '$24.99 USD', linkUrl: 'https://fantasyforge.shop' }]
                                    });
                                  }}
                                  className="px-2 py-0.5 bg-amber-500 text-slate-950 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={10} /> Add Item
                                </button>
                              </div>

                              {(block.galleryItems || []).map((item, gIdx) => (
                                <div key={item.id || gIdx} className="p-2 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-stone-500">Item #{gIdx + 1}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const updated = (block.galleryItems || []).filter((_, i) => i !== gIdx);
                                        handleUpdateBlock(idx, { ...block, galleryItems: updated });
                                      }}
                                      className="text-xs text-rose-500 cursor-pointer"
                                    >
                                      Delete Item
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <input
                                      type="text"
                                      value={item.imageUrl}
                                      onChange={e => {
                                        const updated = [...(block.galleryItems || [])];
                                        updated[gIdx] = { ...item, imageUrl: e.target.value };
                                        handleUpdateBlock(idx, { ...block, galleryItems: updated });
                                      }}
                                      placeholder="Image URL"
                                      className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono"
                                    />
                                    <input
                                      type="text"
                                      value={item.linkUrl || ''}
                                      onChange={e => {
                                        const updated = [...(block.galleryItems || [])];
                                        updated[gIdx] = { ...item, linkUrl: e.target.value };
                                        handleUpdateBlock(idx, { ...block, galleryItems: updated });
                                      }}
                                      placeholder="Link URL"
                                      className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono"
                                    />
                                    <input
                                      type="text"
                                      value={item.title || ''}
                                      onChange={e => {
                                        const updated = [...(block.galleryItems || [])];
                                        updated[gIdx] = { ...item, title: e.target.value };
                                        handleUpdateBlock(idx, { ...block, galleryItems: updated });
                                      }}
                                      placeholder="Title (e.g. Sorcerer Tee)"
                                      className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-bold"
                                    />
                                    <input
                                      type="text"
                                      value={item.subtitle || ''}
                                      onChange={e => {
                                        const updated = [...(block.galleryItems || [])];
                                        updated[gIdx] = { ...item, subtitle: e.target.value };
                                        handleUpdateBlock(idx, { ...block, galleryItems: updated });
                                      }}
                                      placeholder="Subtitle (e.g. $24.99 USD)"
                                      className="px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Quote Testimonial Controls */}
                          {block.type === 'quote' && (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Author Name / Role</label>
                                <input
                                  type="text"
                                  value={block.quoteAuthor || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, quoteAuthor: e.target.value })}
                                  placeholder="e.g. DM Marcus"
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Author Avatar URL</label>
                                <input
                                  type="text"
                                  value={block.quoteAvatarUrl || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, quoteAvatarUrl: e.target.value })}
                                  placeholder="https://..."
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs outline-none font-mono"
                                />
                              </div>
                            </div>
                          )}

                          {/* Social Links Row Controls */}
                          {block.type === 'social' && (
                            <div className="space-y-2 p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700">
                              <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 block">
                                Social Media Footer Badges (Edit Label & URL)
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {(['website', 'instagram', 'tiktok', 'youtube', 'discord', 'twitter'] as const).map(platform => {
                                  const existing = (block.socialLinks || []).find(s => s.platform === platform);
                                  const defaultLabel = platform === 'website' ? '🌐 Web' : platform === 'instagram' ? '📸 Instagram' : platform === 'tiktok' ? '🎵 TikTok' : platform === 'youtube' ? '▶️ YouTube' : platform === 'discord' ? '💬 Discord' : '🐦 Twitter/X';
                                  return (
                                    <div key={platform} className="p-2 bg-stone-50 dark:bg-stone-800 rounded-lg border border-stone-200 dark:border-stone-700 space-y-1">
                                      <span className="text-[9px] font-black uppercase text-stone-500 block">{platform}</span>
                                      <div className="grid grid-cols-12 gap-1">
                                        <input
                                          type="text"
                                          value={existing?.label ?? defaultLabel}
                                          onChange={e => {
                                            const lbl = e.target.value;
                                            const updated = [...(block.socialLinks || [])];
                                            const foundIdx = updated.findIndex(s => s.platform === platform);
                                            if (foundIdx >= 0) {
                                              updated[foundIdx] = { ...updated[foundIdx], label: lbl };
                                            } else {
                                              updated.push({ platform, url: `https://${platform}.com`, label: lbl });
                                            }
                                            handleUpdateBlock(idx, { ...block, socialLinks: updated });
                                          }}
                                          placeholder="Badge text"
                                          className="col-span-5 px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded text-[11px] font-bold"
                                        />
                                        <input
                                          type="text"
                                          value={existing?.url || ''}
                                          onChange={e => {
                                            const val = e.target.value;
                                            let updated = [...(block.socialLinks || [])];
                                            if (val) {
                                              const foundIdx = updated.findIndex(s => s.platform === platform);
                                              if (foundIdx >= 0) {
                                                updated[foundIdx] = { ...updated[foundIdx], platform, url: val };
                                              } else {
                                                updated.push({ platform, url: val, label: defaultLabel });
                                              }
                                            } else {
                                              updated = updated.filter(s => s.platform !== platform);
                                            }
                                            handleUpdateBlock(idx, { ...block, socialLinks: updated });
                                          }}
                                          placeholder={`https://${platform}.com`}
                                          className="col-span-7 px-2 py-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded text-[11px] font-mono"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Rich Custom HTML Snippet Controls */}
                          {block.type === 'richHtml' && (
                            <div className="space-y-2 p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700">
                              <div className="flex items-center justify-between">
                                <label className="block text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">
                                  Custom HTML Snippet & Embed
                                </label>
                                <div className="flex gap-1">
                                  {[
                                    { name: '🔥 Promo Banner', code: `<div style="background:#312E81;padding:16px;border-radius:10px;text-align:center;color:#FFF;"><h3>🔥 Guild Promo</h3><p style="color:#C7D2FE;">15% Off with code GUILD15</p></div>` },
                                    { name: '🎁 Loot Box', code: `<div style="border:2px dashed #F59E0B;padding:16px;border-radius:10px;text-align:center;color:#FFF;">🎁 <strong>Loot Perk: +100 Embers</strong></div>` }
                                  ].map(preset => (
                                    <button
                                      key={preset.name}
                                      type="button"
                                      onClick={() => handleUpdateBlock(idx, { ...block, htmlSnippet: preset.code })}
                                      className="text-[9px] font-bold px-1.5 py-0.5 bg-stone-100 dark:bg-stone-800 hover:bg-amber-500 hover:text-slate-950 rounded cursor-pointer"
                                    >
                                      {preset.name}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <textarea
                                rows={4}
                                value={block.htmlSnippet || ''}
                                onChange={e => handleUpdateBlock(idx, { ...block, htmlSnippet: e.target.value })}
                                placeholder="<div style='...'>Your custom HTML code here</div>"
                                className="w-full p-2.5 bg-slate-950 text-amber-300 font-mono text-xs rounded-xl border border-stone-800 outline-none leading-relaxed"
                              />
                            </div>
                          )}

                          {/* Single Button Block */}
                          {block.type === 'button' && (
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Button Text</label>
                                <input
                                  type="text"
                                  value={block.buttonText || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, buttonText: e.target.value })}
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none"
                                  style={{ fontFamily: block.styles?.fontFamily || template.fontFamily || 'Plus Jakarta Sans' }}
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Target Link URL</label>
                                <input
                                  type="text"
                                  value={block.buttonUrl || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, buttonUrl: e.target.value })}
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs outline-none font-mono"
                                />
                              </div>
                            </div>
                          )}

                          {/* Perk Block */}
                          {block.type === 'perk' && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Badge Prefix (e.g. VALUE: or CODE:)</label>
                                <input
                                  type="text"
                                  value={block.perkCode ?? 'VALUE:'}
                                  onChange={e => handleUpdateBlock(idx, { ...block, perkCode: e.target.value })}
                                  placeholder="VALUE: or CODE:"
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono font-bold outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Perk Value / Code</label>
                                <input
                                  type="text"
                                  value={block.perkValue || ''}
                                  onChange={e => handleUpdateBlock(idx, { ...block, perkValue: e.target.value })}
                                  className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-mono font-bold outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">Background Color</label>
                                <input
                                  type="color"
                                  value={block.styles?.backgroundColor || '#1E293B'}
                                  onChange={e => handleUpdateBlock(idx, {
                                    ...block,
                                    styles: { ...(block.styles || {}), backgroundColor: e.target.value }
                                  })}
                                  className="w-full h-8 cursor-pointer rounded-lg bg-transparent"
                                />
                              </div>
                            </div>
                          )}
                            </>
                          )}

                          {/* Section Font Override Dropdown */}
                          <div className="pt-2 border-t border-stone-200/50 dark:border-stone-700/60">
                            <label className="block text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 mb-1 flex items-center gap-1">
                              <Type size={11} />
                              <span>Section Font Typeface Override</span>
                            </label>
                            <select
                              value={block.styles?.fontFamily || ''}
                              onChange={e => handleUpdateBlock(idx, {
                                ...block,
                                styles: { ...(block.styles || {}), fontFamily: e.target.value || undefined }
                              })}
                              className="w-full px-3 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold outline-none focus:border-amber-500"
                              style={{ fontFamily: block.styles?.fontFamily || template.fontFamily || 'Plus Jakarta Sans' }}
                            >
                              <option value="" style={{ fontFamily: template.fontFamily || 'Plus Jakarta Sans' }}>
                                Default ({template.fontFamily || 'Plus Jakarta Sans'})
                              </option>
                              {Object.keys(GOOGLE_FONT_URLS).map(fName => (
                                <option key={fName} value={fName} style={{ fontFamily: fName, padding: '4px 8px' }}>
                                  {fName} — {getFontCategoryLabel(fName)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Custom HTML Code Editor Tab */
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-750">
                  <h3 className="text-sm font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <Code size={16} className="text-amber-500" />
                    <span>Monospace HTML Code Editor</span>
                  </h3>
                  <span className="text-[11px] font-mono text-stone-400">Standard HTML & Inline CSS</span>
                </div>

                <textarea
                  rows={20}
                  value={template.htmlContent || ''}
                  onChange={e => setTemplate({ ...template, htmlContent: e.target.value })}
                  placeholder="<div>Paste or write custom HTML template code here...</div>"
                  className="w-full p-4 bg-slate-950 text-amber-300 font-mono text-xs rounded-2xl outline-none focus:ring-2 focus:ring-amber-500/40 leading-relaxed border border-stone-800"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Real-Time Live Preview Pane */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white dark:bg-stone-850 p-5 rounded-3xl border border-stone-200 dark:border-stone-750 space-y-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-750">
              <div className="flex items-center gap-2">
                <Eye size={16} className="text-amber-500" />
                <h3 className="text-sm font-heading font-black text-stone-900 dark:text-stone-100">
                  Real-Time Live Email Preview
                </h3>
              </div>

              <div className="p-1 bg-stone-100 dark:bg-stone-800 rounded-xl flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                    previewDevice === 'desktop' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-stone-500'
                  }`}
                  title="Desktop View (600px)"
                >
                  <Monitor size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                    previewDevice === 'mobile' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-stone-500'
                  }`}
                  title="Mobile View (360px)"
                >
                  <Smartphone size={14} />
                </button>
              </div>
            </div>

            {/* Rendered Frame Wrapper */}
            <div className="flex justify-center bg-stone-100 dark:bg-slate-950 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 overflow-x-auto min-h-[500px]">
              <div 
                className={`transition-all duration-300 shadow-xl rounded-2xl overflow-hidden bg-white dark:bg-stone-900 ${
                  previewDevice === 'mobile' ? 'w-[360px]' : 'w-full max-w-[600px]'
                }`}
              >
                <div className="bg-stone-200 dark:bg-stone-800 px-3 py-2 text-[10px] font-mono text-stone-600 dark:text-stone-300 border-b border-stone-300 dark:border-stone-700 flex items-center justify-between">
                  <span className="truncate">Subject: {template.subject || 'No Subject'}</span>
                  <span>{previewDevice}</span>
                </div>
                <div 
                  className="p-2 overflow-y-auto max-h-[550px]"
                  dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(renderedHtmlPreview) }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Google Font Catalog Modal */}
      {showFontCatalogModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-stone-200 dark:border-stone-750 max-w-3xl w-full max-h-[85vh] flex flex-col space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-700">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  <Type size={20} />
                </div>
                <div>
                  <h3 className="text-base font-heading font-black text-stone-900 dark:text-stone-100">
                    Google Fonts Typography Catalog
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Click any Google Font card below to apply it as your template default typeface.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFontCatalogModal(false)}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer text-sm font-bold p-2"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.keys(GOOGLE_FONT_URLS).map(fontName => {
                const isSelected = (template.fontFamily || 'Plus Jakarta Sans') === fontName;
                return (
                  <div
                    key={fontName}
                    onClick={() => {
                      setTemplate({ ...template, fontFamily: fontName });
                      setShowFontCatalogModal(false);
                    }}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer relative space-y-2 group ${
                      isSelected
                        ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/30'
                        : 'bg-stone-50 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700 hover:border-amber-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                        {getFontCategoryLabel(fontName)}
                      </span>
                      {isSelected && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black uppercase">
                          Active
                        </span>
                      )}
                    </div>

                    <h4 
                      className="text-xl font-bold text-stone-900 dark:text-stone-100"
                      style={{ fontFamily: fontName }}
                    >
                      {fontName}
                    </h4>

                    {/* Sample text block rendered in the actual Google Font */}
                    <div className="p-3 bg-white dark:bg-stone-900 rounded-xl border border-stone-200/70 dark:border-stone-700 space-y-1">
                      <p 
                        className="text-base font-bold text-stone-800 dark:text-stone-200"
                        style={{ fontFamily: fontName }}
                      >
                        Fantasy Forge: Masterwork Apparel
                      </p>
                      <p 
                        className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed"
                        style={{ fontFamily: fontName }}
                      >
                        The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.
                      </p>
                    </div>

                    <button
                      type="button"
                      className={`w-full py-1.5 rounded-xl text-xs font-bold transition-all ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950 font-black'
                          : 'bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-200 group-hover:bg-amber-500 group-hover:text-slate-950'
                      }`}
                    >
                      {isSelected ? 'Currently Selected' : `Use ${fontName}`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-stone-200 dark:border-stone-700 flex justify-end">
              <button
                type="button"
                onClick={() => setShowFontCatalogModal(false)}
                className="px-4 py-2 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                Close Catalog
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Test Send Modal */}
      {testEmailModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-stone-850 p-6 rounded-3xl border border-stone-200 dark:border-stone-750 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <Send size={18} className="text-amber-500" />
                <span>Send Test Email</span>
              </h3>
              <button
                type="button"
                onClick={() => setTestEmailModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300">
              Enter recipient email address to dispatch a rendered test copy and record a test log entry.
            </p>

            <div>
              <label className="block text-[10px] font-black uppercase text-stone-500 mb-1">
                Recipient Email Address
              </label>
              <input
                type="email"
                value={testEmailAddress}
                onChange={e => setTestEmailAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-900 dark:text-stone-100 outline-none focus:border-amber-500 font-mono"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setTestEmailModalOpen(false)}
                className="px-4 py-2 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onTestSend) {
                    onTestSend(template, testEmailAddress);
                  }
                  setTestEmailModalOpen(false);
                }}
                className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Send size={14} /> Send Test Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

