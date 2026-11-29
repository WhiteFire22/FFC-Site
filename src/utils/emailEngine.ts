import { db } from '../lib/firebase';
import { collection, getDocs, doc, setDoc, addDoc, getDoc, updateDoc } from 'firebase/firestore';
import { EmailTemplate, EmailTrigger, EmailLog, EmailBlock } from '../types';

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: 'tpl-account-verify',
    name: 'Account Verification & Welcome',
    subject: 'Welcome to Fantasy Forge! Verify your account {{user.email}}',
    category: 'account',
    editorMode: 'visual',
    htmlContent: '',
    blocks: [
      {
        id: 'b1',
        type: 'header',
        title: 'FANTASY FORGE',
        content: 'Masterwork Apparel & Tabletop Equipment',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '16px' }
      },
      {
        id: 'b2',
        type: 'hero',
        title: 'Welcome to the Adventurer Guild!',
        content: 'Your account has been forged. Please click the button below to verify your email address and claim your starter guild badge.',
        imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1200',
        styles: { backgroundColor: '#0F172A', textColor: '#FFFFFF', textAlign: 'center', padding: '24px' }
      },
      {
        id: 'b3',
        type: 'button',
        buttonText: 'Verify Email & Claim Starter Badge',
        buttonUrl: '{{verification_link}}',
        styles: { backgroundColor: '#D97706', textColor: '#FFFFFF', textAlign: 'center', padding: '16px' }
      },
      {
        id: 'b4',
        type: 'perk',
        title: 'Starter Perk Included',
        content: 'Bonus +100 Forge Embers credited to your account upon first login!',
        perkType: 'embers',
        perkValue: '100',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '16px' }
      },
      {
        id: 'b5',
        type: 'footer',
        content: '© 2026 Fantasy Forge Creations · All Rights Reserved · Tabletop RPG Apparel',
        styles: { backgroundColor: '#0F172A', textColor: '#94A3B8', textAlign: 'center', padding: '16px' }
      }
    ],
    attachedPerk: {
      perkType: 'embers',
      perkValue: 100,
      description: '100 Starter Forge Embers'
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tpl-form-bonus',
    name: 'Form Submission Confirmation & Bonus Perk',
    subject: 'We Received Your Submission + Claim Your {{perk.title}}!',
    category: 'form',
    editorMode: 'visual',
    htmlContent: `<div style="background-color: #0F172A; color: #F8FAFC; font-family: sans-serif; padding: 32px; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #334155;">
  <div style="text-align: center; margin-bottom: 24px;">
    <h1 style="color: #F59E0B; margin: 0; font-size: 24px; letter-spacing: 1px;">FANTASY FORGE CREATIONS</h1>
    <p style="color: #94A3B8; font-size: 13px; margin-top: 4px;">Form Response Confirmation & Bonus Loot</p>
  </div>
  <div style="background-color: #1E293B; padding: 24px; border-radius: 12px; margin-bottom: 20px;">
    <h2 style="color: #FFFFFF; font-size: 18px; margin-top: 0;">Thank you, {{user.name}}!</h2>
    <p style="color: #CBD5E1; font-size: 14px; line-height: 1.6;">
      Your submission for <strong>"{{form.title}}"</strong> has been received by our Dungeon Master team.
    </p>
    <div style="background-color: #312E81; border: 1px solid #6366F1; padding: 16px; border-radius: 8px; margin-top: 16px;">
      <h3 style="color: #A5B4FC; font-size: 14px; margin: 0 0 8px 0;">🎁 Bonus Perk Unlocked:</h3>
      <p style="color: #FFFFFF; font-size: 16px; font-weight: bold; margin: 0;">{{perk.description}}</p>
      <div style="margin-top: 12px; display: inline-block; background-color: #4F46E5; color: #FFFFFF; font-family: monospace; font-size: 18px; font-weight: bold; padding: 8px 16px; border-radius: 6px;">
        CODE: {{perk.code}}
      </div>
    </div>
  </div>
  <div style="text-align: center; color: #64748B; font-size: 12px;">
    <p>Fantasy Forge Creations · Crafting gear for tabletop adventurers.</p>
  </div>
</div>`,
    blocks: [
      {
        id: 'fb-1',
        type: 'header',
        title: 'FANTASY FORGE CREATIONS',
        content: 'Form Response Confirmation & Bonus Loot',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '16px' }
      },
      {
        id: 'fb-2',
        type: 'text',
        title: 'Thank you, {{user.name}}!',
        content: 'Your submission for <strong>"{{form.title}}"</strong> has been received by our Dungeon Master team.',
        styles: { backgroundColor: '#0F172A', textColor: '#FFFFFF', textAlign: 'center', padding: '20px' }
      },
      {
        id: 'fb-3',
        type: 'perk',
        title: 'Bonus Perk Unlocked',
        content: '{{perk.description}}',
        perkCode: 'CODE:',
        perkValue: '{{perk.code}}',
        perkType: 'coupon',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '20px' }
      },
      {
        id: 'fb-4',
        type: 'footer',
        content: 'Fantasy Forge Creations · Crafting gear for tabletop adventurers.',
        styles: { backgroundColor: '#0F172A', textColor: '#94A3B8', textAlign: 'center', padding: '16px' }
      }
    ],
    attachedPerk: {
      perkType: 'coupon',
      perkValue: 'GUILD15',
      description: '15% Off Your Next Order (Code: GUILD15)'
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tpl-order-receipt',
    name: 'Order Confirmation & Receipt',
    subject: 'Order Confirmation #{{order.id}} - Fantasy Forge',
    category: 'order',
    editorMode: 'visual',
    htmlContent: `<div style="background-color: #0F172A; color: #F8FAFC; font-family: sans-serif; padding: 32px; max-width: 600px; margin: 0 auto; border-radius: 16px;">
  <div style="border-bottom: 1px solid #334155; padding-bottom: 16px; margin-bottom: 24px;">
    <h1 style="color: #F59E0B; margin: 0; font-size: 22px;">Order Confirmed!</h1>
    <p style="color: #94A3B8; font-size: 13px; margin: 4px 0 0 0;">Order #{{order.id}} · {{order.date}}</p>
  </div>
  <p style="color: #E2E8F0; font-size: 14px;">Hi {{user.name}},</p>
  <p style="color: #94A3B8; font-size: 14px; line-height: 1.5;">Thank you for your order! Your masterwork equipment is being forged and will ship soon.</p>
  
  <div style="background-color: #1E293B; padding: 20px; border-radius: 12px; margin: 20px 0;">
    <h3 style="color: #F59E0B; margin-top: 0; font-size: 15px;">Order Summary</h3>
    <p style="color: #CBD5E1; font-size: 13px; margin: 4px 0;">Items Subtotal: <strong>\${{order.subtotal}}</strong></p>
    <p style="color: #CBD5E1; font-size: 13px; margin: 4px 0;">Total Paid: <strong style="color: #10B981; font-size: 16px;">\${{order.total}}</strong></p>
    <p style="color: #A7F3D0; font-size: 12px; margin-top: 8px;">✨ Earned +{{order.embers}} Forge Embers!</p>
  </div>
</div>`,
    blocks: [
      {
        id: 'or-1',
        type: 'header',
        title: 'Order Confirmed!',
        content: 'Order #{{order.id}} · {{order.date}}',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '16px' }
      },
      {
        id: 'or-2',
        type: 'text',
        title: 'Hi {{user.name}},',
        content: 'Thank you for your order! Your equipment is being forged and will ship soon.<br/><br/><strong>Items Subtotal:</strong> ${{order.subtotal}}<br/><strong>Total Paid:</strong> ${{order.total}}<br/>✨ Earned +{{order.embers}} Forge Embers!',
        styles: { backgroundColor: '#0F172A', textColor: '#FFFFFF', textAlign: 'left', padding: '24px' }
      },
      {
        id: 'or-3',
        type: 'footer',
        content: '© 2026 Fantasy Forge Creations · Questions? Reply directly to this email.',
        styles: { backgroundColor: '#0F172A', textColor: '#94A3B8', textAlign: 'center', padding: '16px' }
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tpl-perk-drop',
    name: 'Special Perk & Ember Drop Notification',
    subject: '🔥 Special Loot Drop: You Received {{perk.title}}!',
    category: 'perk',
    editorMode: 'visual',
    htmlContent: '',
    blocks: [
      {
        id: 'p1',
        type: 'header',
        title: 'SPECIAL GUILD DROP',
        content: 'Exclusive Member Reward',
        styles: { backgroundColor: '#312E81', textColor: '#A5B4FC', textAlign: 'center', padding: '16px' }
      },
      {
        id: 'p2',
        type: 'perk',
        title: 'Special Perk Unlocked!',
        content: 'You have been awarded an exclusive perk drop! Use your reward code or embers on your next purchase.',
        perkType: 'embers',
        perkCode: 'VALUE:',
        perkValue: '250',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '24px' }
      },
      {
        id: 'p3',
        type: 'button',
        buttonText: 'Claim Loot in Armory Shop',
        buttonUrl: 'https://fantasyforge.shop',
        styles: { backgroundColor: '#10B981', textColor: '#FFFFFF', textAlign: 'center', padding: '16px' }
      }
    ],
    attachedPerk: {
      perkType: 'embers',
      perkValue: 250,
      description: '250 Loyalty Bonus Embers'
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'tpl-onetime-signup-code',
    name: 'One-Time Signup Discount Code Dispatch',
    subject: 'Your Exclusive One-Time Code for {{promotion.name}} ({{perk.code}})',
    category: 'perk',
    editorMode: 'visual',
    htmlContent: `<div style="background-color: #0F172A; color: #F8FAFC; font-family: sans-serif; padding: 32px; max-width: 600px; margin: 0 auto; border-radius: 16px; border: 1px solid #334155;">
  <div style="text-align: center; margin-bottom: 24px;">
    <h1 style="color: #F59E0B; margin: 0; font-size: 24px; letter-spacing: 1px;">FANTASY FORGE CREATIONS</h1>
    <p style="color: #94A3B8; font-size: 13px; margin-top: 4px;">Single-Use Personal Guild Bounty Scroll</p>
  </div>
  <div style="background-color: #1E293B; padding: 24px; border-radius: 12px; margin-bottom: 20px; border: 1px solid #334155;">
    <h2 style="color: #FFFFFF; font-size: 18px; margin-top: 0;">Hail, {{user.name}}!</h2>
    <p style="color: #CBD5E1; font-size: 14px; line-height: 1.6;">
      Thank you for signing up! Here is your exclusive, single-use discount code for <strong>{{promotion.name}}</strong>:
    </p>
    <div style="background-color: #0F172A; border: 2px dashed #F59E0B; padding: 20px; border-radius: 10px; margin-top: 18px; text-align: center;">
      <p style="color: #FDE68A; font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; margin: 0 0 6px 0;">{{perk.description}}</p>
      <div style="display: inline-block; background-color: #D97706; color: #0F172A; font-family: monospace; font-size: 22px; font-weight: 900; padding: 10px 22px; border-radius: 8px; letter-spacing: 2px;">
        {{perk.code}}
      </div>
      <p style="color: #94A3B8; font-size: 11px; margin: 12px 0 0 0;">
        🔒 Locked to <strong>{{user.email}}</strong> · Valid for one-time use at checkout.
      </p>
    </div>
  </div>
  <div style="text-align: center; color: #64748B; font-size: 12px;">
    <p>Fantasy Forge Creations · Enter this code with {{user.email}} at checkout to redeem.</p>
  </div>
</div>`,
    blocks: [
      {
        id: 'ot-1',
        type: 'header',
        title: 'FANTASY FORGE CREATIONS',
        content: 'Single-Use Personal Guild Bounty Scroll',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '16px' }
      },
      {
        id: 'ot-2',
        type: 'text',
        title: 'Hail, {{user.name}}!',
        content: 'Thank you for signing up! Here is your exclusive, single-use discount code for <strong>{{promotion.name}}</strong>:',
        styles: { backgroundColor: '#0F172A', textColor: '#FFFFFF', textAlign: 'center', padding: '20px' }
      },
      {
        id: 'ot-3',
        type: 'perk',
        title: '{{promotion.name}}',
        content: '{{perk.description}}<br/><span style="font-size:11px;opacity:0.8;">🔒 Locked to {{user.email}} · Valid for one-time use at checkout.</span>',
        perkCode: 'CODE:',
        perkValue: '{{perk.code}}',
        perkType: 'coupon',
        styles: { backgroundColor: '#1E293B', textColor: '#F59E0B', textAlign: 'center', padding: '20px' }
      },
      {
        id: 'ot-4',
        type: 'footer',
        content: 'Fantasy Forge Creations · Enter this code with {{user.email}} at checkout to redeem.',
        styles: { backgroundColor: '#0F172A', textColor: '#94A3B8', textAlign: 'center', padding: '16px' }
      }
    ],
    attachedPerk: {
      perkType: 'coupon',
      perkValue: 'UNIQUE-CODE',
      description: 'Exclusive Single-Use Signup Discount'
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const DEFAULT_EMAIL_TRIGGERS: EmailTrigger[] = [
  {
    id: 'trig-signup',
    eventType: 'account_signup',
    templateId: 'tpl-account-verify',
    isActive: true,
    updatedAt: new Date().toISOString()
  },
  {
    id: 'trig-form',
    eventType: 'form_submitted',
    templateId: 'tpl-form-bonus',
    isActive: true,
    updatedAt: new Date().toISOString()
  },
  {
    id: 'trig-order',
    eventType: 'order_placed',
    templateId: 'tpl-order-receipt',
    isActive: true,
    updatedAt: new Date().toISOString()
  },
  {
    id: 'trig-perk',
    eventType: 'perk_drop',
    templateId: 'tpl-perk-drop',
    isActive: true,
    updatedAt: new Date().toISOString()
  }
];

export const GOOGLE_FONT_URLS: Record<string, string> = {
  'Cinzel': 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700;900&display=swap',
  'Playfair Display': 'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&display=swap',
  'Plus Jakarta Sans': 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&display=swap',
  'Outfit': 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;800&display=swap',
  'Bricolage Grotesque': 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;700;800&display=swap',
  'Cormorant Garamond': 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&display=swap',
  'JetBrains Mono': 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&display=swap',
  'Montserrat': 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;800&display=swap',
  'Roboto': 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap'
};

/**
 * Generates the inner HTML markup for a single EmailBlock based on its visual fields.
 * Used both for standard rendering and to seed the per-block HTML editor when switching a block to HTML mode.
 */
export function generateBlockInnerHtml(block: EmailBlock, template: Partial<EmailTemplate> = {}): string {
  const defaultFontName = template.fontFamily || 'Plus Jakarta Sans';
  const accent = template.accentColor || '#D97706';
  const borderCol = template.borderColor || '#334155';
  const textCol = template.textColor || '#FFFFFF';
  const bTextCol = block.styles?.textColor || textCol;
  const align = block.styles?.textAlign || 'center';
  const bFont = block.styles?.fontFamily || defaultFontName;

  if (block.type === 'header') {
    const headerTitle = block.title !== undefined ? block.title : 'FANTASY FORGE';
    const lines: string[] = [];
    if (headerTitle) {
      lines.push(`<h1 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: 1px; color: ${accent}; font-family: '${bFont}', sans-serif;">${headerTitle}</h1>`);
    }
    if (block.content) {
      lines.push(`<p style="margin: 4px 0 0 0; font-size: 13px; opacity: 0.85; font-family: '${bFont}', sans-serif;">${block.content}</p>`);
    }
    return lines.join('\n');
  }

  if (block.type === 'hero') {
    const imgTag = block.imageUrl ? `<img src="${block.imageUrl}" alt="${block.imageAlt || 'Hero'}" style="width: ${block.imageWidth || '100%'}; max-height: 280px; object-fit: cover; border-radius: 8px; margin-bottom: 16px; display: block;" />` : '';
    const linkedImg = block.imageLinkUrl ? `<a href="${block.imageLinkUrl}" target="_blank" style="text-decoration: none;">${imgTag}</a>` : imgTag;
    const lines: string[] = [];
    if (linkedImg) lines.push(linkedImg);
    if (block.title) lines.push(`<h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 800; font-family: '${bFont}', sans-serif;">${block.title}</h2>`);
    if (block.content) lines.push(`<p style="margin: 0; font-size: 14px; line-height: 1.6; opacity: 0.9; font-family: '${bFont}', sans-serif;">${block.content}</p>`);
    return lines.join('\n');
  }

  if (block.type === 'image') {
    const imgTag = block.imageUrl ? `<img src="${block.imageUrl}" alt="${block.imageAlt || 'Image'}" style="max-width: 100%; width: ${block.imageWidth || '100%'}; height: auto; border-radius: 8px; display: inline-block;" />` : `<div style="padding: 20px; background: rgba(255,255,255,0.05); border: 1px dashed ${accent}; text-align: center; color: #94A3B8;">[No Image URL Provided]</div>`;
    const linkedImg = block.imageLinkUrl ? `<a href="${block.imageLinkUrl}" target="_blank" style="text-decoration: none;">${imgTag}</a>` : imgTag;
    const lines: string[] = [];
    if (block.title) lines.push(`<h3 style="margin: 0 0 10px 0; font-size: 16px; font-weight: 800; color: ${bTextCol}; font-family: '${bFont}', sans-serif;">${block.title}</h3>`);
    lines.push(linkedImg);
    if (block.imageCaption) lines.push(`<p style="margin: 6px 0 0 0; font-size: 12px; font-style: italic; opacity: 0.8; font-family: '${bFont}', sans-serif;">${block.imageCaption}</p>`);
    return lines.join('\n');
  }

  if (block.type === 'text') {
    const lines: string[] = [];
    if (block.title) lines.push(`<h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 700; font-family: '${bFont}', sans-serif;">${block.title}</h3>`);
    lines.push(`<div style="margin: 0; font-size: 14px; line-height: 1.6; font-family: '${bFont}', sans-serif;">${block.content || ''}</div>`);
    return lines.join('\n');
  }

  if (block.type === 'button') {
    const lines: string[] = [];
    if (block.title) lines.push(`<div style="margin: 0 0 10px 0; font-size: 14px; font-weight: 700; font-family: '${bFont}', sans-serif;">${block.title}</div>`);
    lines.push(`<a href="${block.buttonUrl || '#'}" style="display: inline-block; background-color: ${accent}; color: #FFFFFF; text-decoration: none; font-weight: 800; font-size: 14px; padding: 12px 26px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2); font-family: '${bFont}', sans-serif;">${block.buttonText !== undefined ? block.buttonText : 'Click Here'}</a>`);
    if (block.content) lines.push(`<div style="margin: 10px 0 0 0; font-size: 12px; opacity: 0.85; font-family: '${bFont}', sans-serif;">${block.content}</div>`);
    return lines.join('\n');
  }

  if (block.type === 'links') {
    const linkItems = (block.linksList || [
      { id: 'l1', label: 'Armory Shop', url: 'https://fantasyforge.shop', style: 'button' },
      { id: 'l2', label: 'View Vault Drops', url: 'https://fantasyforge.shop/seasonal', style: 'outline' }
    ]).map(link => {
      if (link.style === 'button') {
        return `<a href="${link.url}" style="display: inline-block; margin: 4px; padding: 8px 16px; background-color: ${accent}; color: #FFFFFF; text-decoration: none; font-weight: 700; font-size: 13px; border-radius: 6px; font-family: '${bFont}', sans-serif;">${link.label}</a>`;
      }
      if (link.style === 'outline') {
        return `<a href="${link.url}" style="display: inline-block; margin: 4px; padding: 7px 15px; border: 1px solid ${accent}; color: ${accent}; text-decoration: none; font-weight: 700; font-size: 13px; border-radius: 6px; font-family: '${bFont}', sans-serif;">${link.label}</a>`;
      }
      return `<a href="${link.url}" style="display: inline-block; margin: 4px 10px; color: ${accent}; text-decoration: underline; font-weight: 700; font-size: 13px; font-family: '${bFont}', sans-serif;">${link.label} →</a>`;
    }).join('\n  ');

    return `${block.title ? `<h4 style="margin: 0 0 10px 0; font-size: 14px; font-weight: 700; color: ${bTextCol}; font-family: '${bFont}', sans-serif;">${block.title}</h4>\n` : ''}<div style="text-align: ${align};">\n  ${linkItems}\n</div>`;
  }

  if (block.type === 'gallery') {
    const items = block.galleryItems || [
      { id: 'g1', imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=600', title: 'Sorcerer Crest Tee', subtitle: '$24.99 USD' },
      { id: 'g2', imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600', title: 'Dragon Ember Hoodie', subtitle: '$39.99 USD' }
    ];

    const cells = items.map(item => `    <td width="50%" valign="top" style="padding: 6px;">
      <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; overflow: hidden; padding: 8px; text-align: center;">
        ${item.linkUrl ? `<a href="${item.linkUrl}" target="_blank">` : ''}<img src="${item.imageUrl}" alt="${item.title || 'Product'}" style="width: 100%; height: 130px; object-fit: cover; border-radius: 6px; display: block;" />${item.linkUrl ? `</a>` : ''}
        ${item.title ? `<div style="font-size: 12px; font-weight: 700; color: ${bTextCol}; margin-top: 6px; font-family: '${bFont}', sans-serif;">${item.title}</div>` : ''}
        ${item.subtitle ? `<div style="font-size: 11px; font-weight: 800; color: ${accent}; margin-top: 2px; font-family: '${bFont}', sans-serif;">${item.subtitle}</div>` : ''}
      </div>
    </td>`).join('\n');

    return `${block.title ? `<h3 style="margin: 0 0 10px 0; text-align: ${align}; font-size: 16px; font-weight: 800; color: ${bTextCol}; font-family: '${bFont}', sans-serif;">${block.title}</h3>\n` : ''}<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">\n  <tr>\n${cells}\n  </tr>\n</table>`;
  }

  if (block.type === 'quote') {
    return `${block.title ? `<h3 style="margin: 0 0 10px 0; text-align: ${align}; font-size: 15px; font-weight: 800; color: ${bTextCol}; font-family: '${bFont}', sans-serif;">${block.title}</h3>\n` : ''}<div style="border-left: 4px solid ${accent}; background: rgba(255,255,255,0.04); padding: 16px 20px; border-radius: 0 12px 12px 0;">
  ${block.content ? `<p style="margin: 0; font-size: 15px; font-style: italic; line-height: 1.6; color: ${bTextCol}; font-family: '${bFont}', sans-serif;">"${block.content}"</p>` : ''}
  ${(block.quoteAuthor || block.quoteAvatarUrl) ? `<div style="margin-top: 12px; display: flex; align-items: center; gap: 10px;">
    ${block.quoteAvatarUrl ? `<img src="${block.quoteAvatarUrl}" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 1px solid ${accent}; display: inline-block; vertical-align: middle;" />` : ''}
    ${block.quoteAuthor ? `<span style="font-size: 12px; font-weight: 800; color: ${accent}; font-family: '${bFont}', sans-serif; vertical-align: middle;">— ${block.quoteAuthor}</span>` : ''}
  </div>` : ''}
</div>`;
  }

  if (block.type === 'social') {
    const socialList = (block.socialLinks || [
      { platform: 'website', url: 'https://fantasyforge.shop', label: '🌐 Web' },
      { platform: 'instagram', url: 'https://instagram.com', label: '📸 Instagram' },
      { platform: 'discord', url: 'https://discord.gg', label: '💬 Discord' }
    ]).map(s => {
      const defaultIconText = s.platform === 'website' ? '🌐 Web' : s.platform === 'instagram' ? '📸 Instagram' : s.platform === 'tiktok' ? '🎵 TikTok' : s.platform === 'youtube' ? '▶️ YouTube' : s.platform === 'discord' ? '💬 Discord' : '🐦 Twitter/X';
      const badgeText = s.label !== undefined && s.label.trim() !== '' ? s.label : defaultIconText;
      return `<a href="${s.url}" target="_blank" style="display: inline-block; margin: 4px 6px; padding: 6px 12px; background: rgba(255,255,255,0.08); border-radius: 6px; color: ${bTextCol}; font-size: 11px; font-weight: 700; text-decoration: none; font-family: '${bFont}', sans-serif;">${badgeText}</a>`;
    }).join('\n  ');

    return `${block.title ? `<div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: ${accent}; margin-bottom: 8px;">${block.title}</div>\n` : ''}<div style="text-align: ${align};">\n  ${socialList}\n</div>`;
  }

  if (block.type === 'richHtml') {
    return block.htmlSnippet || '<div style="padding: 12px; background: #000; color: #F59E0B; text-align: center;">[Custom Rich HTML Content Here]</div>';
  }

  if (block.type === 'perk') {
    const prefixLabel = block.perkCode !== undefined ? block.perkCode : 'VALUE:';
    return `<div style="border: 2px dashed ${accent}; background-color: rgba(245, 158, 11, 0.1); padding: 18px; border-radius: 12px;">
  <span style="font-size: 24px;">🎁</span>
  ${block.title ? `<h3 style="margin: 8px 0 4px 0; color: ${accent}; font-size: 16px; font-weight: 800; font-family: '${bFont}', sans-serif;">${block.title}</h3>` : ''}
  ${block.content ? `<p style="margin: 0 0 8px 0; font-size: 13px; font-family: '${bFont}', sans-serif;">${block.content}</p>` : ''}
  ${block.perkValue ? `<span style="display: inline-block; background-color: ${accent}; color: #0F172A; font-family: monospace; font-weight: 900; padding: 6px 14px; border-radius: 6px; font-size: 15px;">${prefixLabel ? `${prefixLabel} ` : ''}${block.perkValue}</span>` : ''}
</div>`;
  }

  if (block.type === 'divider') {
    return `<hr style="border: none; border-top: 1px solid ${borderCol}; margin: 0;" />`;
  }

  if (block.type === 'footer') {
    return `${block.title ? `<div style="font-weight: 700; margin-bottom: 4px; font-family: '${bFont}', sans-serif;">${block.title}</div>\n` : ''}<p style="margin: 0; opacity: 0.8; font-family: '${bFont}', sans-serif;">${block.content || ''}</p>`;
  }

  return '';
}

/**
 * Render an EmailTemplate into raw HTML string using provided context variables
 */
export function renderTemplateToHtml(template: EmailTemplate, data: Record<string, any> = {}): string {
  let rawHtml = '';
  const defaultFontName = template.fontFamily || 'Plus Jakarta Sans';
  const outerBg = template.outerBackgroundColor || '#0B0F17';
  const cardBg = template.cardBackgroundColor || '#1E293B';
  const borderCol = template.borderColor || '#334155';
  const radius = template.borderRadius || '16px';
  const textCol = template.textColor || '#FFFFFF';

  // Collect all unique font names used across template and block overrides
  const usedFontNames = new Set<string>();
  usedFontNames.add(defaultFontName);
  if (template.blocks) {
    template.blocks.forEach(b => {
      if (b.styles?.fontFamily) {
        usedFontNames.add(b.styles.fontFamily);
      }
    });
  }

  const googleFontImports = Array.from(usedFontNames)
    .map(fontName => GOOGLE_FONT_URLS[fontName])
    .filter(Boolean)
    .map(url => `<link href="${url}" rel="stylesheet" />`)
    .join('\n');

  if (template.editorMode === 'html' && template.htmlContent) {
    rawHtml = `${googleFontImports}<div style="font-family: '${defaultFontName}', sans-serif; background-color: ${outerBg}; padding: 20px;">${template.htmlContent}</div>`;
  } else if (template.blocks && template.blocks.length > 0) {
    // Generate clean responsive HTML table layout from blocks
    const blockRows = template.blocks.map(block => {
      const bg = block.styles?.backgroundColor || cardBg;
      const bTextCol = block.styles?.textColor || textCol;
      const align = block.styles?.textAlign || 'center';
      const pad = block.styles?.padding || (block.type === 'divider' ? '12px 20px' : '20px');
      const bFont = block.styles?.fontFamily || defaultFontName;
      const fontSizeStyle = block.type === 'footer' ? ' font-size: 12px;' : '';

      // If this block is in per-block Custom HTML mode (or is a richHtml block), render its htmlSnippet directly
      const innerContent =
        (block.useCustomHtml && block.htmlSnippet !== undefined) || block.type === 'richHtml'
          ? block.htmlSnippet || ''
          : generateBlockInnerHtml(block, template);

      return `<tr><td style="background-color: ${bg}; color: ${bTextCol}; text-align: ${align}; padding: ${pad}; font-family: '${bFont}', sans-serif;${fontSizeStyle}">
        ${innerContent}
      </td></tr>`;
    }).join('');

    rawHtml = `${googleFontImports}<div style="background-color: ${outerBg}; padding: 28px 12px; font-family: '${defaultFontName}', sans-serif;">
      <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; border-radius: ${radius}; overflow: hidden; border: 1px solid ${borderCol}; background-color: ${cardBg}; box-shadow: 0 10px 30px rgba(0,0,0,0.3);">
        ${blockRows}
      </table>
    </div>`;
  } else if (template.htmlContent) {
    rawHtml = `${googleFontImports}<div style="font-family: '${defaultFontName}', sans-serif; background-color: ${outerBg}; padding: 20px;">${template.htmlContent}</div>`;
  }

  // Substitute Variables
  const resolvedCode = data.perkCode || data.discountCode || data.code || (typeof template.attachedPerk?.perkValue === 'string' ? template.attachedPerk.perkValue : 'GUILD-BONUS-2026');
  const context: Record<string, string> = {
    'user.name': data.userName || data.name || data.userEmail?.split('@')[0] || 'Valued Adventurer',
    'user.email': data.userEmail || data.email || 'adventurer@fantasyforge.shop',
    'verification_link': data.verificationLink || 'https://fantasyforge.shop/verify?token=demo-token-12345',
    'form.title': data.formTitle || data.formName || 'Customer Feedback',
    'promotion.name': data.promotionName || data.perkTitle || template.attachedPerk?.description || 'Welcome Promotion',
    'perk.title': data.perkTitle || data.promotionName || template.attachedPerk?.description || '100 Forge Embers',
    'perk.description': data.perkDescription || template.attachedPerk?.description || '100 Forge Embers Bonus',
    'perk.code': resolvedCode,
    'discount_code': resolvedCode,
    'code': resolvedCode,
    'order.id': data.orderId || 'FF-88492',
    'order.subtotal': data.orderSubtotal ? String(data.orderSubtotal) : '39.99',
    'order.total': data.orderTotal ? String(data.orderTotal) : '44.99',
    'order.date': data.orderDate || new Date().toLocaleDateString(),
    'order.embers': data.orderEmbers ? String(data.orderEmbers) : '50'
  };

  let rendered = rawHtml;
  Object.entries(context).forEach(([key, val]) => {
    const regex = new RegExp(`\\{\\{\\s*${key.replace('.', '\\.')}\\s*\\}\\}`, 'g');
    rendered = rendered.replace(regex, val);
  });

  return rendered;
}

/**
 * Ensures initial seed templates and trigger mappings exist in Firestore
 */
export async function initializeEmailSystem(): Promise<{ templates: EmailTemplate[]; triggers: EmailTrigger[] }> {
  try {
    const tSnap = await getDocs(collection(db, 'email_templates'));
    let templates: EmailTemplate[] = [];

    if (tSnap.empty) {
      for (const tpl of DEFAULT_EMAIL_TEMPLATES) {
        await setDoc(doc(db, 'email_templates', tpl.id), tpl);
      }
      templates = DEFAULT_EMAIL_TEMPLATES;
    } else {
      templates = tSnap.docs.map(d => {
        const loaded = { id: d.id, ...d.data() } as EmailTemplate;
        const matchingDefault = DEFAULT_EMAIL_TEMPLATES.find(def => def.id === loaded.id);
        if (matchingDefault && (!loaded.blocks || loaded.blocks.length === 0) && matchingDefault.blocks) {
          loaded.blocks = matchingDefault.blocks;
        }
        return loaded;
      });
      // Ensure the One-Time Signup Code template exists
      for (const defaultTpl of DEFAULT_EMAIL_TEMPLATES) {
        if (!templates.some(t => t.id === defaultTpl.id)) {
          try {
            await setDoc(doc(db, 'email_templates', defaultTpl.id), defaultTpl);
          } catch {}
          templates.push(defaultTpl);
        }
      }
    }

    const trSnap = await getDocs(collection(db, 'email_triggers'));
    let triggers: EmailTrigger[] = [];

    if (trSnap.empty) {
      for (const trg of DEFAULT_EMAIL_TRIGGERS) {
        await setDoc(doc(db, 'email_triggers', trg.id), trg);
      }
      triggers = DEFAULT_EMAIL_TRIGGERS;
    } else {
      triggers = trSnap.docs.map(d => ({ id: d.id, ...d.data() } as EmailTrigger));
    }

    return { templates, triggers };
  } catch (err) {
    console.warn("Could not initialize email templates from Firestore, using fallbacks:", err);
    return { templates: DEFAULT_EMAIL_TEMPLATES, triggers: DEFAULT_EMAIL_TRIGGERS };
  }
}

/**
 * Execute an automated trigger event (e.g. Account Signup, Form Submission, Order Placed, Perk Drop)
 */
export async function executeEmailTrigger(
  eventType: 'account_signup' | 'form_submitted' | 'order_placed' | 'perk_drop',
  contextData: Record<string, any>
): Promise<{ success: boolean; logId?: string; templateName?: string }> {
  try {
    const { templates, triggers } = await initializeEmailSystem();

    const activeTrigger = triggers.find(t => t.eventType === eventType && t.isActive && (!t.formId || t.formId === contextData.formId));
    if (!activeTrigger) {
      return { success: false };
    }

    const template = templates.find(t => t.id === activeTrigger.templateId);
    if (!template) {
      return { success: false };
    }

    const recipientEmail = contextData.userEmail || contextData.email || 'customer@fantasyforge.shop';
    const renderedHtml = renderTemplateToHtml(template, contextData);

    let perkGranted: string | undefined = undefined;

    // Execute attached perk if present
    if (template.attachedPerk) {
      perkGranted = `${template.attachedPerk.perkType.toUpperCase()}: ${template.attachedPerk.perkValue}`;
      
      // If perk is embers and userUid is known, credit smileCredits to user document
      if (template.attachedPerk.perkType === 'embers' && contextData.userUid) {
        try {
          const uRef = doc(db, 'users', contextData.userUid);
          const uSnap = await getDoc(uRef);
          if (uSnap.exists()) {
            const curCreds = uSnap.data().smileCredits || 0;
            const bonusNum = Number(template.attachedPerk.perkValue) || 100;
            await updateDoc(uRef, { smileCredits: curCreds + bonusNum });
          }
        } catch (_) {}
      }
    }

    // Record delivery log
    const logId = `log-${Date.now()}`;
    const logEntry: EmailLog = {
      id: logId,
      triggerEvent: eventType,
      recipientEmail,
      templateId: template.id,
      templateName: template.name,
      subject: template.subject,
      renderedHtml,
      perkGranted,
      status: 'delivered',
      sentAt: new Date().toISOString()
    };

    await setDoc(doc(db, 'email_logs', logId), logEntry);

    return { success: true, logId, templateName: template.name };
  } catch (err) {
    console.error("Failed to execute email trigger:", err);
    return { success: false };
  }
}
