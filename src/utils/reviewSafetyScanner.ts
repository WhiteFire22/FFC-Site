/**
 * Review Safety & Content Moderation Engine
 * Scans user reviews for profanity, inappropriate language, external spam/phishing links,
 * telephone/PII numbers, and irrelevant character spam.
 */

// Common high-severity inappropriate terms and hate speech roots
const PROHIBITED_TERMS = [
  'nigger', 'nigga', 'faggot', 'fag', 'cunt', 'whore', 'slut', 'bitch', 'asshole',
  'dick', 'pussy', 'penis', 'vagina', 'porn', 'porno', 'xxx', 'hentai', 'sex',
  'kill yourself', 'kys', 'nazi', 'hitler', 'rape', 'retard', 'scam', 'fraud',
  'stolen credit', 'free money', 'crypto giveaway', 'bitcoin gift', 'telegram', 'whatsapp'
];

// Mild or suspicious patterns that warrant administrative review flag rather than immediate hard rejection
const FLAGGED_TERMS = [
  'fake', 'counterfeit', 'ripoff', 'garbage', 'trash', 'dumb', 'idiot', 'stupid',
  'refund now', 'sue you', 'lawyer'
];

export interface SafetyScanResult {
  isAutoRejected: boolean;
  rejectionReason?: string;
  safetyScore: 'clean' | 'flagged' | 'rejected';
  safetyFlags: string[];
  details: string;
}

export function scanReviewContent(comment: string, title: string = '', authorName: string = ''): SafetyScanResult {
  const fullText = `${title} ${comment} ${authorName}`.toLowerCase();
  const flags: string[] = [];

  // 1. Check for malicious external links (phishing, telegram/whatsapp recruitment, external shops)
  const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.(xyz|top|ru|tk|cn|biz|click|download)[^\s]*)/i;
  if (urlRegex.test(fullText)) {
    flags.push('external_link_detected');
    return {
      isAutoRejected: true,
      rejectionReason: 'For community safety, customer reviews may not contain external web links or URL addresses.',
      safetyScore: 'rejected',
      safetyFlags: flags,
      details: 'Detected external URL or suspicious hyperlink pattern.'
    };
  }

  // 2. Check for phone numbers / PII sequences
  const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
  if (phoneRegex.test(fullText)) {
    flags.push('phone_or_pii_detected');
    return {
      isAutoRejected: true,
      rejectionReason: 'For personal safety and privacy, reviews cannot contain telephone numbers or personal contact info.',
      safetyScore: 'rejected',
      safetyFlags: flags,
      details: 'Detected phone number or personal identifiable information.'
    };
  }

  // 3. Check for severe prohibited terms (auto-reject)
  for (const term of PROHIBITED_TERMS) {
    // Word boundary check to avoid false positives on partial matches
    const regex = new RegExp(`\\b${term}\\b`, 'i');
    if (regex.test(fullText)) {
      flags.push(`prohibited_term:${term}`);
      return {
        isAutoRejected: true,
        rejectionReason: 'Review was automatically blocked because it contains language that violates our community safety guidelines.',
        safetyScore: 'rejected',
        safetyFlags: flags,
        details: `Violated terms of service with prohibited phrase: "${term}".`
      };
    }
  }

  // 4. Check for repetitive character spam (e.g. "aaaaaaa", "!!!!!!", "????????")
  const repetitiveCharRegex = /(.)\1{7,}/;
  if (repetitiveCharRegex.test(fullText)) {
    flags.push('repetitive_character_spam');
    return {
      isAutoRejected: true,
      rejectionReason: 'Review contains excessive repetitive characters or gibberish. Please provide clear feedback on the gear.',
      safetyScore: 'rejected',
      safetyFlags: flags,
      details: 'Spam pattern: excessive character repetition.'
    };
  }

  // 5. Check for flagged terms (soft flag: goes to admin queue with warning label, not hard-rejected)
  for (const term of FLAGGED_TERMS) {
    const regex = new RegExp(`\\b${term}\\b`, 'i');
    if (regex.test(fullText)) {
      flags.push(`flagged_term:${term}`);
    }
  }

  // Check for ALL CAPS screaming (if comment is long enough and > 75% uppercase)
  const lettersOnly = comment.replace(/[^a-zA-Z]/g, '');
  if (lettersOnly.length > 20) {
    const upperCount = (lettersOnly.match(/[A-Z]/g) || []).length;
    if (upperCount / lettersOnly.length > 0.8) {
      flags.push('excessive_uppercase');
    }
  }

  if (flags.length > 0) {
    return {
      isAutoRejected: false,
      safetyScore: 'flagged',
      safetyFlags: flags,
      details: `Requires curator inspection: ${flags.join(', ')}`
    };
  }

  return {
    isAutoRejected: false,
    safetyScore: 'clean',
    safetyFlags: ['clean'],
    details: 'Passed all automated safety and community integrity filters.'
  };
}
