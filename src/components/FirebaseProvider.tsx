import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { auth, db } from '../lib/firebase';
import { 
  onAuthStateChanged, 
  User, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  OAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  serverTimestamp,
  increment,
  collection,
  getDocs,
  deleteDoc,
  onSnapshot,
  query,
  limit
} from 'firebase/firestore';
import { verifyTotpToken, verifyBackupCode } from '../lib/mfa';
import { registerPasskey, authenticateWithPasskey } from '../lib/passkey';
import { PasskeyCredential } from '../types';
import { DEFAULT_PAGES } from '../data/defaultPages';
import { executeEmailTrigger } from '../utils/emailEngine';
import { claimPendingLaunchBonusIfAvailable } from '../lib/launchEarlyAccess';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('resourceexhausted')) {
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('firestore_quota_exceeded', 'true');
        window.dispatchEvent(new CustomEvent('firestore-quota-exceeded'));
      } catch (_) {}
    }
    console.warn(`[Firestore Quota Notice] Quota exceeded on ${operationType} ${path}. Operating with cached state.`);
    return;
  }

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface FirebaseContextType {
  user: User | null;
  profile: any | null;
  loading: boolean;
  wishlist: any[];
  isMfaVerified: boolean;
  mfaRequired: boolean;
  signIn: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signUpEmail: (email: string, pass: string, name: string, emailOptIn?: boolean) => Promise<void>;
  signInEmail: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  updateConsent: (consent: 'none' | 'selected' | 'all') => Promise<void>;
  updateBirthdays: (birthdays: { name: string; date: string }[]) => Promise<void>;
  updateFamilySizes: (sizes: any[]) => Promise<void>;
  addBadge: (badge: string) => Promise<void>;
  addCredits: (amount: number) => Promise<void>;
  toggleWishlist: (product: any) => Promise<void>;
  readingList: any[];
  toggleReadingList: (post: any) => Promise<boolean>;
  isBookmarked: (postId: string) => boolean;
  isQuotaExceeded: boolean;
  brandSettings: any | null;
  pageLayouts: any[];
  refreshBranding: () => Promise<void>;
  enableMfa: (secretBase32: string, backupCodes: string[]) => Promise<void>;
  disableMfa: (totpToken: string) => Promise<{ success: boolean; error?: string }>;
  verifyMfaSession: (tokenOrBackup: string) => Promise<{ success: boolean; error?: string }>;
  updateMfaBackupCodes: (newCodes: string[]) => Promise<void>;
  registerUserPasskey: (customName?: string) => Promise<{ success: boolean; passkey?: PasskeyCredential; error?: string }>;
  deleteUserPasskey: (passkeyId: string) => Promise<{ success: boolean; error?: string }>;
  verifyPasskeySession: () => Promise<{ success: boolean; error?: string }>;
  payoutToStoreCredit: (royaltyId: string, amount: number) => Promise<{ success: boolean; error?: string }>;
  updateForgeEnergyTheme: (newTheme: 'parchment' | 'dark') => Promise<void>;
  updateThemePreference: (newTheme: 'parchment' | 'dark') => Promise<void>;
  updateUserAvatar: (avatarUrl: string, avatarId?: string) => Promise<void>;
  updateNewsletterSubscription: (optIn: boolean, preferences?: string[]) => Promise<{ success: boolean; error?: string }>;
  claimNewsletterSubscriptionBonus: (bonusPoints?: number) => Promise<{ awarded: boolean; reason?: string; points: number }>;
  saveGuildOrientation: (data: { interests: string[]; archetype: string; emailOptIn: boolean }) => Promise<{ success: boolean; error?: string }>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [readingList, setReadingList] = useState<any[]>([]);
  const [brandSettings, setBrandSettings] = useState<any | null>(() => {
    try {
      const cached = localStorage.getItem('fantasy_forge_brand_settings');
      return cached ? JSON.parse(cached) : null;
    } catch (e) {
      return null;
    }
  });
  const validateAndRepairLayouts = (list: any[]): any[] => {
    if (!Array.isArray(list) || list.length === 0) return DEFAULT_PAGES;

    const defaultHome = DEFAULT_PAGES.find(p => p.id === 'home');
    const defaultHomeHero = defaultHome?.sections?.find(s => s.type === 'hero');
    const defaultHomeBento = defaultHome?.sections?.find(s => s.type === 'bento');

    return list.map(page => {
      if (page.id !== 'home') return page;

      const sections = Array.isArray(page.sections) ? [...page.sections] : [];

      let heroIdx = sections.findIndex(s => s.type === 'hero');
      if (heroIdx >= 0) {
        const hero = sections[heroIdx];
        const isOutdatedHero = !hero.title || hero.title === 'Fantasy Forge Creations' || hero.title.includes('Legends Forged') || hero.title === "YOU DIDN'T OUTGROW THE HOBBY. YOU OUTGREW THE MERCH.";
        sections[heroIdx] = {
          ...hero,
          layoutStyle: hero.layoutStyle || 'carousel-fullbleed',
          title: isOutdatedHero && defaultHomeHero ? defaultHomeHero.title : hero.title,
          subtitle: (hero.subtitle && !hero.subtitle.includes('High-quality, custom-forged')) ? hero.subtitle : defaultHomeHero?.subtitle,
          buttonText: (hero.buttonText && hero.buttonText !== 'Examine Armory' && hero.buttonText !== 'SHOP PARTY PACKS →') ? hero.buttonText : (defaultHomeHero?.buttonText || 'Shop Party Packs'),
          buttonLink: hero.buttonLink || defaultHomeHero?.buttonLink || 'party-kit'
        };
      } else if (defaultHomeHero) {
        sections.unshift(defaultHomeHero);
      }

      let bentoIdx = sections.findIndex(s => s.type === 'bento');
      if (bentoIdx >= 0) {
        const bento = sections[bentoIdx];
        const isOutdatedBento = !bento.title || bento.title === 'Why Adventurers Choose Fantasy Forge' || bento.title === 'WHY GUILDS CHOOSE THE FORGE';
        if (isOutdatedBento && defaultHomeBento) {
          sections[bentoIdx] = {
            ...bento,
            title: defaultHomeBento.title,
            subtitle: defaultHomeBento.subtitle,
            columns: defaultHomeBento.columns
          };
        }
      } else if (defaultHomeBento) {
        sections.push(defaultHomeBento);
      }

      return { ...page, sections };
    });
  };

  const [pageLayouts, setPageLayouts] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem('fantasy_forge_page_layouts');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return validateAndRepairLayouts(parsed);
      }
      return DEFAULT_PAGES;
    } catch (e) {
      return DEFAULT_PAGES;
    }
  });
  const [isMfaVerified, setIsMfaVerified] = useState<boolean>(false);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState<boolean>(false);

  const refreshBranding = useCallback(async () => {
    try {
      const brandSnap = await getDoc(doc(db, 'settings', 'brand'));
      if (brandSnap.exists()) {
        const val = brandSnap.data().value;
        setBrandSettings(val);
        try { localStorage.setItem('fantasy_forge_brand_settings', JSON.stringify(val)); } catch (e) {}
      }
      const pagesSnap = await getDoc(doc(db, 'settings', 'pages'));
      if (pagesSnap.exists()) {
        const val = pagesSnap.data().value;
        const repaired = validateAndRepairLayouts(val);
        setPageLayouts(repaired);
        try { localStorage.setItem('fantasy_forge_page_layouts', JSON.stringify(repaired)); } catch (e) {}
      } else {
        setPageLayouts(DEFAULT_PAGES);
      }
    } catch (e) {
      console.warn("Failed to manually load branding:", e);
    }
  }, []);

  useEffect(() => {
    // Realtime listener for brand settings
    const unsubBrand = onSnapshot(doc(db, 'settings', 'brand'), (snap) => {
      if (snap.exists()) {
        const val = snap.data().value;
        setBrandSettings(val);
        try { localStorage.setItem('fantasy_forge_brand_settings', JSON.stringify(val)); } catch (e) {}
      } else {
        setBrandSettings(null);
        try { localStorage.removeItem('fantasy_forge_brand_settings'); } catch (e) {}
      }
    }, (error) => {
      console.warn("Failed to listen to brand settings:", error);
    });

    // Realtime listener for pages
    const unsubPages = onSnapshot(doc(db, 'settings', 'pages'), (snap) => {
      if (snap.exists()) {
        const val = snap.data().value;
        const list = Array.isArray(val) ? val : [];
        const repaired = validateAndRepairLayouts(list);
        setPageLayouts(repaired);
        try { localStorage.setItem('fantasy_forge_page_layouts', JSON.stringify(repaired)); } catch (e) {}
      } else {
        setPageLayouts(DEFAULT_PAGES);
        try { localStorage.removeItem('fantasy_forge_page_layouts'); } catch (e) {}
      }
    }, (error) => {
      console.warn("Failed to listen to page layouts:", error);
      setPageLayouts(prev => (prev && prev.length > 0 ? validateAndRepairLayouts(prev) : DEFAULT_PAGES));
    });

    return () => {
      unsubBrand();
      unsubPages();
    };
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);

      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (user) {
        const verifiedInSession = sessionStorage.getItem('mfa_verified_' + user.uid) === 'true';
        setIsMfaVerified(verifiedInSession);

        // Sync profile
        const userRef = doc(db, 'users', user.uid);
        try {
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            const currentSavedTheme = (typeof window !== 'undefined' ? localStorage.getItem('fantasy_forge_theme') : null) as 'parchment' | 'dark' | null;
            const initialForgeTheme = currentSavedTheme === 'dark' ? 'dark' : 'parchment';
            
            // Check if this email was pre-assigned a role by an Admin
            let preassigned: any = null;
            if (user.email) {
              try {
                const preSnap = await getDoc(doc(db, 'preassigned_roles', user.email.toLowerCase().trim()));
                if (preSnap.exists()) {
                  preassigned = preSnap.data();
                }
              } catch (_) {}
            }

            const isRootAdmin = user.email?.toLowerCase() === 'sithknight2@gmail.com';
            const initialRole = preassigned?.role || (isRootAdmin ? 'admin' : 'customer');

            const newProfile = {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
              photoURL: user.photoURL,
              role: initialRole,
              isAdmin: initialRole === 'admin' || isRootAdmin,
              isBlogger: initialRole === 'blogger',
              isDeveloper: initialRole === 'developer',
              smileCredits: 100, // Welcome gift
              marketingConsent: 'none',
              emailOptIn: false,
              acceptedMarketingTerms: false,
              maxMarketingBonusGranted: 0,
              birthdayBonusGranted: false,
              forgeEnergyTheme: initialForgeTheme,
              theme: initialForgeTheme,
              profileSettings: {
                forgeEnergyTheme: initialForgeTheme,
                theme: initialForgeTheme
              },
              createdAt: serverTimestamp()
            };
            await setDoc(userRef, newProfile);
            setProfile(newProfile);
            try { localStorage.setItem('fantasy_forge_profile_' + user.uid, JSON.stringify(newProfile)); } catch (_) {}
          } else {
            const existingData = userSnap.data();
            
            // If user has a preassigned role that is not yet reflected in their profile, backfill it
            if (user.email && (!existingData.role || existingData.role === 'customer')) {
              try {
                const preSnap = await getDoc(doc(db, 'preassigned_roles', user.email.toLowerCase().trim()));
                if (preSnap.exists()) {
                  const pre = preSnap.data();
                  if (pre?.role && pre.role !== existingData.role) {
                    const roleUpdate = {
                      role: pre.role,
                      isAdmin: pre.role === 'admin',
                      isBlogger: pre.role === 'blogger',
                      isDeveloper: pre.role === 'developer'
                    };
                    await setDoc(userRef, roleUpdate, { merge: true });
                    Object.assign(existingData, roleUpdate);
                  }
                }
              } catch (_) {}
            }

            // Always enforce root admin
            if (user.email?.toLowerCase() === 'sithknight2@gmail.com') {
              existingData.role = 'admin';
              existingData.isAdmin = true;
            }

            // Cross-device auto-merge for Family & Party Sizing Vault
            let localFamily: any[] = [];
            try {
              const rawFam = localStorage.getItem('fantasy_forge_family_vault_backup') || localStorage.getItem('fantasy_forge_family_' + user.uid);
              if (rawFam) localFamily = JSON.parse(rawFam);
            } catch (_) {}

            const cloudFamily = Array.isArray(existingData.familySizes) ? existingData.familySizes : [];
            if (Array.isArray(localFamily) && localFamily.length > 0) {
              const mergedFamily = [...cloudFamily];
              let hasNewLocal = false;
              for (const loc of localFamily) {
                if (!loc || !loc.name) continue;
                const match = mergedFamily.some(c => 
                  c.name?.trim().toLowerCase() === loc.name?.trim().toLowerCase() && 
                  (c.relationship || '').trim().toLowerCase() === (loc.relationship || '').trim().toLowerCase()
                );
                if (!match) {
                  mergedFamily.push(loc);
                  hasNewLocal = true;
                }
              }
              if (hasNewLocal) {
                existingData.familySizes = mergedFamily;
                setDoc(userRef, { familySizes: mergedFamily }, { merge: true }).catch(() => {});
              }
            }

            setProfile(existingData);
            try { 
              localStorage.setItem('fantasy_forge_profile_' + user.uid, JSON.stringify(existingData));
              if (user.email) localStorage.setItem('fantasy_forge_profile_' + user.email.toLowerCase(), JSON.stringify(existingData));
              if (existingData.familySizes) localStorage.setItem('fantasy_forge_family_vault_backup', JSON.stringify(existingData.familySizes));
              if (existingData.childBirthdays) localStorage.setItem('fantasy_forge_birthdays_backup', JSON.stringify(existingData.childBirthdays));
            } catch (_) {}
            // If existing document does not yet have forgeEnergyTheme configured, backfill it seamlessly
            if (!existingData.forgeEnergyTheme && !existingData.theme && !existingData.profileSettings?.forgeEnergyTheme) {
              const currentSavedTheme = (typeof window !== 'undefined' ? localStorage.getItem('fantasy_forge_theme') : null) as 'parchment' | 'dark' | null;
              const fallbackTheme = currentSavedTheme === 'dark' ? 'dark' : 'parchment';
              setDoc(userRef, {
                forgeEnergyTheme: fallbackTheme,
                theme: fallbackTheme,
                profileSettings: {
                  ...(existingData.profileSettings || {}),
                  forgeEnergyTheme: fallbackTheme,
                  theme: fallbackTheme
                }
              }, { merge: true }).catch((err) => {
                console.warn("Could not backfill theme preference:", err);
              });
            }
          }

          // Real-time listener for profile updates (e.g. newsletter unsubscribe, credits, updates)
          unsubProfile = onSnapshot(userRef, (snapshot) => {
            if (snapshot.exists()) {
              const data = snapshot.data();
              setProfile(data);
              try { localStorage.setItem('fantasy_forge_profile_' + user.uid, JSON.stringify(data)); } catch (_) {}
            }
          }, (err) => {
            console.warn("Realtime profile snapshot listener warning:", err);
            const errMsg = err instanceof Error ? err.message : String(err);
            if (errMsg.toLowerCase().includes('quota')) {
              setIsQuotaExceeded(true);
            }
          });
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          if (errMsg.toLowerCase().includes('quota')) {
            setIsQuotaExceeded(true);
          }
          try {
            let cached: any = null;
            const rawUid = localStorage.getItem('fantasy_forge_profile_' + user.uid);
            if (rawUid) cached = JSON.parse(rawUid);
            if (!cached && user.email) {
              const rawEmail = localStorage.getItem('fantasy_forge_profile_' + user.email.toLowerCase());
              if (rawEmail) cached = JSON.parse(rawEmail);
            }

            let backupFamily: any[] = [];
            try {
              const rawFam = localStorage.getItem('fantasy_forge_family_vault_backup') || localStorage.getItem('fantasy_forge_family_' + user.uid);
              if (rawFam) backupFamily = JSON.parse(rawFam);
            } catch (_) {}

            let backupBirthdays: any[] = [];
            try {
              const rawBday = localStorage.getItem('fantasy_forge_birthdays_backup') || localStorage.getItem('fantasy_forge_birthdays_' + user.uid);
              if (rawBday) backupBirthdays = JSON.parse(rawBday);
            } catch (_) {}

            if (cached) {
              if ((!cached.familySizes || cached.familySizes.length === 0) && backupFamily.length > 0) {
                cached.familySizes = backupFamily;
              }
              if ((!cached.childBirthdays || cached.childBirthdays.length === 0) && backupBirthdays.length > 0) {
                cached.childBirthdays = backupBirthdays;
              }
              setProfile(cached);
            } else {
              setProfile({
                uid: user.uid,
                email: user.email,
                displayName: user.displayName || user.email?.split('@')[0] || 'Adventurer',
                photoURL: user.photoURL,
                smileCredits: 100,
                familySizes: backupFamily,
                childBirthdays: backupBirthdays,
                forgeEnergyTheme: 'parchment',
                theme: 'parchment'
              });
            }
          } catch (_) {
            setProfile({
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email?.split('@')[0] || 'Adventurer',
              photoURL: user.photoURL,
              smileCredits: 100,
              forgeEnergyTheme: 'parchment',
              theme: 'parchment'
            });
          }
          try {
            handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
          } catch (_) {}
        } finally {
          setLoading(false);
        }
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      if (unsubProfile) {
        unsubProfile();
      }
    };
  }, []);

  const signIn = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithApple = useCallback(async () => {
    const provider = new OAuthProvider('apple.com');
    await signInWithPopup(auth, provider);
  }, []);

  const signUpEmail = useCallback(async (email: string, pass: string, name: string, emailOptIn: boolean = false) => {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    if (name) {
      await updateProfile(cred.user, { displayName: name });
    }
    const currentSavedTheme = (typeof window !== 'undefined' ? localStorage.getItem('fantasy_forge_theme') : null) as 'parchment' | 'dark' | null;
    const initialForgeTheme = currentSavedTheme === 'dark' ? 'dark' : 'parchment';

    const userRef = doc(db, 'users', cred.user.uid);
    const initialData = {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: name || 'Adventurer',
      name: name || 'Adventurer',
      photoURL: cred.user.photoURL || null,
      smileCredits: 100, // Welcome gift
      marketingConsent: emailOptIn ? 'all' : 'none',
      emailOptIn: Boolean(emailOptIn),
      acceptedMarketingTerms: Boolean(emailOptIn),
      maxMarketingBonusGranted: emailOptIn ? 25 : 0,
      birthdayBonusGranted: false,
      role: 'customer',
      forgeEnergyTheme: initialForgeTheme,
      theme: initialForgeTheme,
      profileSettings: {
        forgeEnergyTheme: initialForgeTheme,
        theme: initialForgeTheme
      },
      createdAt: serverTimestamp()
    };
    try {
      await setDoc(userRef, initialData, { merge: true });
      setProfile(initialData);
      executeEmailTrigger('account_signup', {
        userUid: cred.user.uid,
        userEmail: cred.user.email,
        userName: name || 'Adventurer'
      }).catch(() => {});
    } catch (err) {
      console.warn("Could not save initial profile doc on signup:", err);
    }
  }, []);

  const signInEmail = useCallback(async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  }, []);

  const logout = useCallback(async () => {
    if (user) {
      sessionStorage.removeItem('mfa_verified_' + user.uid);
    }
    setIsMfaVerified(false);
    await signOut(auth);
  }, [user]);

  const enableMfa = useCallback(async (secretBase32: string, backupCodes: string[]) => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    const mfaData = {
      mfaEnabled: true,
      mfaSecret: secretBase32,
      mfaBackupCodes: backupCodes,
      mfaEnabledAt: new Date().toISOString()
    };
    try {
      await setDoc(userRef, mfaData, { merge: true });
      setProfile((prev: any) => ({ ...prev, ...mfaData }));
      setIsMfaVerified(true);
      sessionStorage.setItem('mfa_verified_' + user.uid, 'true');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, [user]);

  const disableMfa = useCallback(async (totpToken: string): Promise<{ success: boolean; error?: string }> => {
    if (!user || !profile?.mfaSecret) {
      return { success: false, error: 'User or 2FA profile not found.' };
    }

    const isValid = verifyTotpToken(profile.mfaSecret, totpToken, user.email || undefined);
    if (!isValid) {
      return { success: false, error: 'Invalid 6-digit Authenticator Code. Please try again.' };
    }

    const userRef = doc(db, 'users', user.uid);
    const mfaReset = {
      mfaEnabled: false,
      mfaSecret: null,
      mfaBackupCodes: [],
      mfaDisabledAt: new Date().toISOString()
    };

    try {
      await setDoc(userRef, mfaReset, { merge: true });
      setProfile((prev: any) => ({ ...prev, ...mfaReset }));
      setIsMfaVerified(true);
      sessionStorage.removeItem('mfa_verified_' + user.uid);
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
      return { success: false, error: 'Failed to disable 2FA in database.' };
    }
  }, [user, profile?.mfaSecret]);

  const verifyMfaSession = useCallback(async (tokenOrBackup: string): Promise<{ success: boolean; error?: string }> => {
    if (!user || !profile?.mfaEnabled) {
      setIsMfaVerified(true);
      return { success: true };
    }

    const cleanInput = tokenOrBackup.trim();

    // 1. Check if valid 6-digit TOTP
    if (profile.mfaSecret && cleanInput.length === 6 && /^\d+$/.test(cleanInput)) {
      const isValidTotp = verifyTotpToken(profile.mfaSecret, cleanInput, user.email || undefined);
      if (isValidTotp) {
        setIsMfaVerified(true);
        sessionStorage.setItem('mfa_verified_' + user.uid, 'true');
        return { success: true };
      }
    }

    // 2. Check if valid backup recovery code
    if (profile.mfaBackupCodes && Array.isArray(profile.mfaBackupCodes)) {
      const { valid, remainingCodes } = verifyBackupCode(cleanInput, profile.mfaBackupCodes);
      if (valid) {
        // Save consumed backup code state to Firestore
        const userRef = doc(db, 'users', user.uid);
        try {
          await setDoc(userRef, { mfaBackupCodes: remainingCodes }, { merge: true });
          setProfile((prev: any) => ({ ...prev, mfaBackupCodes: remainingCodes }));
        } catch (e) {
          console.warn("Failed to persist updated backup codes list:", e);
        }
        setIsMfaVerified(true);
        sessionStorage.setItem('mfa_verified_' + user.uid, 'true');
        return { success: true };
      }
    }

    return { 
      success: false, 
      error: 'Invalid 6-digit Authenticator code or recovery backup code.' 
    };
  }, [user, profile?.mfaEnabled, profile?.mfaSecret, profile?.mfaBackupCodes]);

  const updateMfaBackupCodes = useCallback(async (newCodes: string[]) => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    try {
      await setDoc(userRef, { mfaBackupCodes: newCodes }, { merge: true });
      setProfile((prev: any) => ({ ...prev, mfaBackupCodes: newCodes }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, [user]);

  const registerUserPasskey = useCallback(async (customName?: string): Promise<{ success: boolean; passkey?: PasskeyCredential; error?: string }> => {
    if (!user) {
      return { success: false, error: 'User must be signed in to register a passkey.' };
    }

    try {
      const newPasskey = await registerPasskey({
        uid: user.uid,
        email: user.email || 'adventurer@fantasyforge.com',
        displayName: user.displayName || undefined
      }, customName);

      const existingPasskeys: PasskeyCredential[] = profile?.passkeys || [];
      const updatedPasskeys = [...existingPasskeys.filter(p => p.id !== newPasskey.id), newPasskey];

      const userRef = doc(db, 'users', user.uid);
      const updates = {
        passkeys: updatedPasskeys,
        mfaEnabled: true, // Having a passkey or TOTP activates MFA protection
        passkeyEnabledAt: new Date().toISOString()
      };

      await setDoc(userRef, updates, { merge: true });
      setProfile((prev: any) => ({ ...prev, ...updates }));
      setIsMfaVerified(true);
      sessionStorage.setItem('mfa_verified_' + user.uid, 'true');

      return { success: true, passkey: newPasskey };
    } catch (err: any) {
      console.error('Passkey registration error:', err);
      return { success: false, error: err.message || 'Failed to register passkey.' };
    }
  }, [user, profile?.passkeys]);

  const deleteUserPasskey = useCallback(async (passkeyId: string): Promise<{ success: boolean; error?: string }> => {
    if (!user || !profile) {
      return { success: false, error: 'User not signed in.' };
    }

    try {
      const existingPasskeys: PasskeyCredential[] = profile?.passkeys || [];
      const updatedPasskeys = existingPasskeys.filter(p => p.id !== passkeyId);

      const stillHasMfa = Boolean(profile.mfaSecret) || updatedPasskeys.length > 0;
      const userRef = doc(db, 'users', user.uid);
      const updates: any = {
        passkeys: updatedPasskeys,
        mfaEnabled: stillHasMfa
      };

      await setDoc(userRef, updates, { merge: true });
      setProfile((prev: any) => ({ ...prev, ...updates }));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to delete passkey.' };
    }
  }, [user, profile]);

  const verifyPasskeySession = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (!user) {
      return { success: false, error: 'User not signed in.' };
    }

    try {
      const passkeys: PasskeyCredential[] = profile?.passkeys || [];
      const result = await authenticateWithPasskey(passkeys);

      if (result.success) {
        setIsMfaVerified(true);
        sessionStorage.setItem('mfa_verified_' + user.uid, 'true');

        // Update lastUsedAt if matching passkey found
        if (result.credentialId && profile?.passkeys) {
          const updated = profile.passkeys.map((p: PasskeyCredential) => 
            p.id === result.credentialId ? { ...p, lastUsedAt: new Date().toISOString() } : p
          );
          try {
            await setDoc(doc(db, 'users', user.uid), { passkeys: updated }, { merge: true });
            setProfile((prev: any) => ({ ...prev, passkeys: updated }));
          } catch (e) {
            console.warn('Failed to update passkey lastUsed timestamp:', e);
          }
        }

        return { success: true };
      } else {
        return { success: false, error: result.error || 'Passkey verification failed.' };
      }
    } catch (err: any) {
      return { success: false, error: err.message || 'Passkey authentication failed.' };
    }
  }, [user, profile?.passkeys]);

  const payoutToStoreCredit = useCallback(async (royaltyId: string, amount: number): Promise<{ success: boolean; error?: string }> => {
    if (!user) {
      return { success: false, error: 'User not signed in.' };
    }

    try {
      // $1.00 = 100 Forge Embers
      const creditsToAdd = Math.round(amount * 100);
      const userRef = doc(db, 'users', user.uid);
      const royaltyRef = doc(db, 'royalties', royaltyId);

      // Add embers to user profile
      await setDoc(userRef, { smileCredits: increment(creditsToAdd) }, { merge: true });
      
      // Update royalty status to paid via In-Store Credit (Forge Embers)
      await setDoc(royaltyRef, {
        status: 'paid',
        payoutMethod: 'Instore Credit',
        payoutTxId: `STORE-EMBERS-${Date.now()}`,
        payoutNotes: `Converted to ${creditsToAdd} Forge Embers`,
        payoutDate: new Date().toISOString()
      }, { merge: true });

      setProfile((prev: any) => ({
        ...prev,
        smileCredits: (prev?.smileCredits || 0) + creditsToAdd
      }));

      return { success: true };
    } catch (err: any) {
      console.error('Failed to convert royalty to in-store credit:', err);
      return { success: false, error: err.message || 'Failed to process store credit conversion.' };
    }
  }, [user]);

  const mfaRequired = Boolean(
    user && 
    (profile?.mfaEnabled === true || (profile?.passkeys && Array.isArray(profile.passkeys) && profile.passkeys.length > 0)) && 
    !isMfaVerified
  );

  const updateConsent = useCallback(async (consent: 'none' | 'selected' | 'all') => {
    if (!user) return;
    
    // Guard: If clicking the same consent level that is already confirmed and no bonus is due
    const currentMaxBonus = profile?.maxMarketingBonusGranted || 0;
    const targetBonus = consent === 'all' ? 100 : (consent === 'selected' ? 50 : 0);
    
    if (consent === profile?.marketingConsent && targetBonus <= currentMaxBonus) {
      return; 
    }

    const userRef = doc(db, 'users', user.uid);
    const incrementalBonus = Math.max(0, targetBonus - currentMaxBonus);
    const newMaxBonus = Math.max(currentMaxBonus, targetBonus);
    
    try {
      await setDoc(userRef, { 
        marketingConsent: consent,
        acceptedMarketingTerms: consent !== 'none',
        smileCredits: increment(incrementalBonus),
        maxMarketingBonusGranted: newMaxBonus
      }, { merge: true });

      setProfile((prev: any) => ({ 
        ...prev, 
        marketingConsent: consent, 
        acceptedMarketingTerms: consent !== 'none',
        smileCredits: (prev?.smileCredits || 0) + incrementalBonus,
        maxMarketingBonusGranted: newMaxBonus
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, [user, profile?.marketingConsent, profile?.maxMarketingBonusGranted]);

  const updateBirthdays = useCallback(async (birthdays: { name: string; date: string }[]) => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    
    const birthdayBonusGranted = profile?.birthdayBonusGranted || false;
    const grantBonus = !birthdayBonusGranted && birthdays.length > 0;
    const bonusAmount = 150; // Gift for adding birthdays
    const incrementalCredits = grantBonus ? bonusAmount : 0;

    try {
      localStorage.setItem('fantasy_forge_birthdays_backup', JSON.stringify(birthdays));
      if (user?.uid) localStorage.setItem('fantasy_forge_birthdays_' + user.uid, JSON.stringify(birthdays));
    } catch (_) {}

    try {
      await setDoc(userRef, { 
        childBirthdays: birthdays,
        smileCredits: increment(incrementalCredits),
        birthdayBonusGranted: birthdayBonusGranted || grantBonus
      }, { merge: true });

      setProfile((prev: any) => ({ 
        ...prev, 
        childBirthdays: birthdays,
        smileCredits: (prev?.smileCredits || 0) + incrementalCredits,
        birthdayBonusGranted: prev?.birthdayBonusGranted || grantBonus
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, [user, profile?.birthdayBonusGranted]);

  const updateFamilySizes = useCallback(async (sizes: any[]) => {
    try {
      localStorage.setItem('fantasy_forge_family_vault_backup', JSON.stringify(sizes));
      if (user?.uid) localStorage.setItem('fantasy_forge_family_' + user.uid, JSON.stringify(sizes));
      if (user?.email) localStorage.setItem('fantasy_forge_family_' + user.email.toLowerCase(), JSON.stringify(sizes));
    } catch (_) {}

    setProfile((prev: any) => {
      const updated = { ...prev, familySizes: sizes };
      if (user?.uid) {
        try { localStorage.setItem('fantasy_forge_profile_' + user.uid, JSON.stringify(updated)); } catch (_) {}
      }
      return updated;
    });

    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    try {
      await setDoc(userRef, { familySizes: sizes }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, [user]);

  const addBadge = useCallback(async (badge: string) => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    const newBadges = [...(profile?.badges || []), badge];
    // Remove duplicates
    const uniqueBadges = Array.from(new Set(newBadges));
    try {
      await setDoc(userRef, { badges: uniqueBadges }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
    setProfile((prev: any) => ({ ...prev, badges: uniqueBadges }));
  }, [user, profile?.badges]);

  const addCredits = useCallback(async (amount: number) => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        const currentCredits = Number(existingSnap.data()?.smileCredits ?? 0) || 0;
        const nextCredits = Math.max(0, currentCredits + amount);
        await setDoc(userRef, { smileCredits: nextCredits }, { merge: true });
        setProfile((prev: any) => ({ ...prev, smileCredits: nextCredits }));
      } else {
        const safeInitialCredits = Math.max(0, amount);
        await setDoc(userRef, {
          uid: user.uid,
          email: (user.email || '').trim().toLowerCase(),
          displayName: user.displayName || user.email?.split('@')[0] || 'Guild Adventurer',
          role: 'customer',
          smileCredits: safeInitialCredits,
          createdAt: serverTimestamp()
        }, { merge: true });
        setProfile((prev: any) => ({ ...prev, smileCredits: safeInitialCredits }));
      }
    } catch (error) {
      console.warn(`Notice updating loyalty credits for users/${user.uid}:`, error);
    }
  }, [user]);

  // Synchronize any pending Launch Page early access bonus (50 Embers) upon login
  useEffect(() => {
    if (user && profile && addCredits) {
      claimPendingLaunchBonusIfAvailable(user, profile, addCredits);
    }
  }, [user, profile?.email, addCredits]);

  useEffect(() => {
    let active = true;
    async function loadWishlist() {
      if (user) {
        try {
          const q = query(collection(db, 'users', user.uid, 'savedItems'), limit(50));
          const snap = await getDocs(q);
          if (!active) return;
          const items = snap.docs.map(doc => doc.data());
          
          // Migrate local items
          let localWish = [];
          try {
            localWish = JSON.parse(localStorage.getItem('wishlist') || '[]');
          } catch (e) {}
          
          if (localWish.length > 0) {
            for (const item of localWish) {
              const exists = items.some((i: any) => Number(i.productId) === Number(item.productId));
              if (!exists) {
                const itemRef = doc(db, 'users', user.uid, 'savedItems', String(item.productId));
                const newItem = {
                  userId: user.uid,
                  productId: Number(item.productId),
                  name: item.name,
                  thumbnail_url: item.thumbnail_url || '',
                  createdAt: serverTimestamp()
                };
                await setDoc(itemRef, newItem);
                items.push({
                  ...newItem,
                  createdAt: new Date()
                });
              }
            }
            localStorage.removeItem('wishlist');
          }
          setWishlist(items);
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('resourceexhausted')) {
            setIsQuotaExceeded(true);
            console.warn("Firestore quota reached when loading wishlist, using cache.");
          } else {
            console.error("Error loading wishlist from Firestore:", error);
          }
          try {
            const localWish = JSON.parse(localStorage.getItem('wishlist') || '[]');
            setWishlist(localWish);
          } catch (_) {}
        }
      } else {
        try {
          const localWish = JSON.parse(localStorage.getItem('wishlist') || '[]');
          setWishlist(localWish);
        } catch (e) {
          setWishlist([]);
        }
      }
    }
    loadWishlist();
    return () => {
      active = false;
    };
  }, [user]);

  const toggleWishlist = useCallback(async (product: any) => {
    const isSaved = wishlist.some(item => Number(item.productId) === Number(product.id));
    
    if (user) {
      const itemRef = doc(db, 'users', user.uid, 'savedItems', String(product.id));
      if (isSaved) {
        try {
          await deleteDoc(itemRef);
          setWishlist(prev => prev.filter(item => Number(item.productId) !== Number(product.id)));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/savedItems/${product.id}`);
        }
      } else {
        try {
          const newItem = {
            userId: user.uid,
            productId: Number(product.id),
            name: product.name,
            thumbnail_url: product.thumbnail_url || '',
            createdAt: serverTimestamp()
          };
          await setDoc(itemRef, newItem);
          setWishlist(prev => [...prev, { ...newItem, createdAt: new Date() }]);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/savedItems/${product.id}`);
        }
      }
    } else {
      let localWish = [];
      try {
        localWish = JSON.parse(localStorage.getItem('wishlist') || '[]');
      } catch (e) {
        localWish = [];
      }
      
      if (isSaved) {
        localWish = localWish.filter((item: any) => Number(item.productId) !== Number(product.id));
      } else {
        localWish.push({
          userId: 'guest',
          productId: Number(product.id),
          name: product.name,
          thumbnail_url: product.thumbnail_url || '',
          createdAt: new Date().toISOString()
        });
      }
      localStorage.setItem('wishlist', JSON.stringify(localWish));
      setWishlist(localWish);
    }
  }, [user, wishlist]);

  // Reading List: Load, sync with Firestore users/{uid}/readingList, and local fallback
  useEffect(() => {
    let active = true;
    async function loadReadingList() {
      if (user) {
        try {
          const q = query(collection(db, 'users', user.uid, 'readingList'), limit(50));
          const snap = await getDocs(q);
          if (!active) return;
          const items: any[] = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

          // Migrate any local guest bookmarks
          let localItems: any[] = [];
          try {
            localItems = JSON.parse(localStorage.getItem('forge_reading_list') || '[]');
          } catch (e) {}

          if (localItems.length > 0) {
            for (const item of localItems) {
              const pId = String(item.postId || item.id);
              const exists = items.some((i: any) => String(i.postId || i.id) === pId);
              if (!exists) {
                const itemRef = doc(db, 'users', user.uid, 'readingList', pId);
                const newItem = {
                  postId: pId,
                  title: item.title || 'Untitled Chronicle',
                  excerpt: item.excerpt || '',
                  coverImage: item.coverImage || '',
                  author: item.author || 'Guild Chronicler',
                  category: item.category || 'Lore',
                  date: item.date || new Date().toLocaleDateString(),
                  readTime: item.readTime || '4 min read',
                  savedAt: serverTimestamp()
                };
                await setDoc(itemRef, newItem);
                items.push({ id: pId, ...newItem, savedAt: new Date().toISOString() });
              }
            }
            localStorage.removeItem('forge_reading_list');
          }
          setReadingList(items);
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('resourceexhausted')) {
            setIsQuotaExceeded(true);
            console.warn("Firestore quota reached when loading reading list, using cache.");
          } else {
            console.error("Error loading reading list from Firestore:", err);
          }
          try {
            const localItems = JSON.parse(localStorage.getItem('forge_reading_list') || '[]');
            setReadingList(localItems);
          } catch (_) {}
        }
      } else {
        try {
          const localItems = JSON.parse(localStorage.getItem('forge_reading_list') || '[]');
          setReadingList(localItems);
        } catch (e) {
          setReadingList([]);
        }
      }
    }
    loadReadingList();
    return () => {
      active = false;
    };
  }, [user]);

  const isBookmarked = useCallback((postId: string): boolean => {
    if (!postId) return false;
    const targetId = String(postId);
    return readingList.some(item => String(item.postId || item.id) === targetId);
  }, [readingList]);

  const toggleReadingList = useCallback(async (post: any): Promise<boolean> => {
    if (!post) return false;
    const pId = String(post.id || post.postId);
    const currentlySaved = isBookmarked(pId);

    const payload = {
      postId: pId,
      title: post.title || 'Untitled Chronicle',
      excerpt: post.excerpt || (post.sections?.[0]?.content ? String(post.sections[0].content).slice(0, 160) : ''),
      coverImage: post.coverImage || '',
      author: post.author || 'Guild Chronicler',
      category: post.category || 'Lore',
      date: post.date || new Date().toLocaleDateString(),
      readTime: post.readTime || '4 min read',
      savedAt: new Date().toISOString()
    };

    if (user) {
      const docRef = doc(db, 'users', user.uid, 'readingList', pId);
      if (currentlySaved) {
        try {
          await deleteDoc(docRef);
          setReadingList(prev => prev.filter(item => String(item.postId || item.id) !== pId));
          return false;
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/readingList/${pId}`);
          return true;
        }
      } else {
        try {
          await setDoc(docRef, { ...payload, savedAt: serverTimestamp() });
          setReadingList(prev => [payload, ...prev.filter(item => String(item.postId || item.id) !== pId)]);
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/readingList/${pId}`);
          return false;
        }
      }
    } else {
      let localList: any[] = [];
      try {
        localList = JSON.parse(localStorage.getItem('forge_reading_list') || '[]');
      } catch (e) {
        localList = [];
      }

      if (currentlySaved) {
        localList = localList.filter((item: any) => String(item.postId || item.id) !== pId);
        localStorage.setItem('forge_reading_list', JSON.stringify(localList));
        setReadingList(localList);
        return false;
      } else {
        localList = [payload, ...localList.filter((item: any) => String(item.postId || item.id) !== pId)];
        localStorage.setItem('forge_reading_list', JSON.stringify(localList));
        setReadingList(localList);
        return true;
      }
    }
  }, [user, isBookmarked]);

  const updateForgeEnergyTheme = useCallback(async (newTheme: 'parchment' | 'dark') => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    const themeUpdate = {
      forgeEnergyTheme: newTheme,
      theme: newTheme,
      'profileSettings.forgeEnergyTheme': newTheme,
      'profileSettings.theme': newTheme,
      updatedAt: new Date().toISOString()
    };
    try {
      await setDoc(userRef, themeUpdate, { merge: true });
      setProfile((prev: any) => prev ? {
        ...prev,
        forgeEnergyTheme: newTheme,
        theme: newTheme,
        profileSettings: {
          ...(prev.profileSettings || {}),
          forgeEnergyTheme: newTheme,
          theme: newTheme
        }
      } : null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, [user?.uid]);

  const updateUserAvatar = useCallback(async (avatarUrl: string, avatarId?: string) => {
    if (!user) return;
    try {
      await updateProfile(user, { photoURL: avatarUrl });
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, { 
        photoURL: avatarUrl, 
        avatarId: avatarId || '',
        updatedAt: new Date().toISOString()
      }, { merge: true });

      setUser({ ...user, photoURL: avatarUrl } as User);
      setProfile((prev: any) => prev ? {
        ...prev,
        photoURL: avatarUrl,
        avatarId: avatarId || ''
      } : { photoURL: avatarUrl, avatarId: avatarId || '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, [user]);

  const updateNewsletterSubscription = useCallback(async (optIn: boolean, preferences?: string[]): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'User not signed in.' };
    const userRef = doc(db, 'users', user.uid);

    const updates: any = {
      emailOptIn: Boolean(optIn),
      marketingConsent: optIn ? 'opted_in' : 'opted_out',
      acceptedMarketingTerms: Boolean(optIn),
      declinedNewsletter: !optIn,
      hasStatedNoNewsletter: !optIn
    };

    if (optIn) {
      updates.newsletterSubscribedAt = profile?.newsletterSubscribedAt || serverTimestamp();
      updates.newsletterUnsubscribedAt = null;
    } else {
      updates.newsletterUnsubscribedAt = serverTimestamp();
    }

    // Crucial safeguard: unsubscribing or resubscribing NEVER revokes or resets the permanent newsletter bonus flags
    if (profile?.newsletterBonusGranted) {
      updates.newsletterBonusGranted = true;
    }
    if (profile?.newsletterBonusClaimed) {
      updates.newsletterBonusClaimed = true;
    }
    if (profile?.newsletterBonusClaimedAt) {
      updates.newsletterBonusClaimedAt = profile.newsletterBonusClaimedAt;
    }

    if (preferences && Array.isArray(preferences)) {
      updates.newsletterPreferences = preferences;
    }

    try {
      await setDoc(userRef, updates, { merge: true });
      setProfile((prev: any) => prev ? { ...prev, ...updates } : updates);
      return { success: true };
    } catch (err: any) {
      if (err?.message?.toLowerCase().includes('quota')) {
        setIsQuotaExceeded(true);
        console.warn('Firestore quota reached when updating newsletter subscription, applied to local state.');
        setProfile((prev: any) => prev ? { ...prev, ...updates } : updates);
        return { success: true };
      }
      console.error('Error updating newsletter subscription in Firestore:', err);
      return { success: false, error: err?.message || 'Failed to update newsletter status.' };
    }
  }, [user, profile?.newsletterSubscribedAt, profile?.newsletterBonusGranted, profile?.newsletterBonusClaimed, profile?.newsletterBonusClaimedAt]);

  // Anti-Abuse Safeguard: Strictly prevents granting bonus Forge Embers more than once per account/email,
  // even if an adventurer subscribes and unsubscribes repeatedly.
  const claimNewsletterSubscriptionBonus = useCallback(async (bonusPoints = 50): Promise<{ awarded: boolean; reason?: string; points: number }> => {
    if (!user) return { awarded: false, reason: 'unauthenticated', points: 0 };

    const emailClean = (user.email || profile?.email || '').toLowerCase().trim();
    const localBonusKey = emailClean ? `fantasy_forge_newsletter_bonus_${emailClean}` : null;
    const userBonusKey = `fantasy_forge_newsletter_bonus_uid_${user.uid}`;

    // 1. Check permanent database flag on profile
    if (profile?.newsletterBonusGranted === true || profile?.newsletterBonusClaimed === true) {
      return { awarded: false, reason: 'already_claimed', points: 0 };
    }

    // 2. Check persistent anti-abuse local token
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem(userBonusKey) === 'claimed') {
          return { awarded: false, reason: 'already_claimed', points: 0 };
        }
        if (localBonusKey && localStorage.getItem(localBonusKey) === 'claimed') {
          return { awarded: false, reason: 'already_claimed', points: 0 };
        }
      } catch (_) {}
    }

    // 3. Confirm directly with Firestore doc to prevent race condition or client state desync
    try {
      const uSnap = await getDoc(doc(db, 'users', user.uid));
      if (uSnap.exists()) {
        const uData = uSnap.data();
        if (uData.newsletterBonusGranted === true || uData.newsletterBonusClaimed === true) {
          return { awarded: false, reason: 'already_claimed', points: 0 };
        }
      }
    } catch (_) {}

    const userRef = doc(db, 'users', user.uid);
    const updates: any = {
      smileCredits: increment(bonusPoints),
      newsletterBonusGranted: true,
      newsletterBonusClaimed: true,
      newsletterBonusClaimedAt: serverTimestamp()
    };

    try {
      await setDoc(userRef, updates, { merge: true });

      // Mark locally so repeated clicks or tab reloads are also immediately safeguarded
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(userBonusKey, 'claimed');
          if (localBonusKey) localStorage.setItem(localBonusKey, 'claimed');
        } catch (_) {}
      }

      setProfile((prev: any) => prev ? {
        ...prev,
        ...updates,
        smileCredits: (prev?.smileCredits || 0) + bonusPoints,
        newsletterBonusGranted: true,
        newsletterBonusClaimed: true
      } : updates);

      return { awarded: true, points: bonusPoints };
    } catch (err: any) {
      console.error('Error claiming newsletter bonus:', err);
      return { awarded: false, reason: err?.message || 'write_failed', points: 0 };
    }
  }, [user, profile?.email, profile?.newsletterBonusGranted, profile?.newsletterBonusClaimed]);

  const saveGuildOrientation = useCallback(async (data: { interests: string[]; archetype: string; emailOptIn: boolean }): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: 'User not signed in.' };
    const userRef = doc(db, 'users', user.uid);

    const alreadyCompleted = profile?.questionnaireCompleted === true;
    const bonusEmbers = alreadyCompleted ? 0 : 50; // Award +50 bonus Embers on first completion

    const existingTags: string[] = Array.isArray(profile?.tags) ? profile.tags : [];
    const orientationTags = [
      data.archetype ? `archetype:${data.archetype.toLowerCase().replace(/\s+/g, '_')}` : '',
      ...(data.interests || []).map(i => `interest:${i.toLowerCase().replace(/\s+/g, '_')}`)
    ].filter(Boolean);

    const newTags = Array.from(new Set([...existingTags, ...orientationTags]));

    const updates: any = {
      questionnaireCompleted: true,
      questionnaireCompletedAt: serverTimestamp(),
      guildInterests: data.interests || [],
      guildArchetype: data.archetype || '',
      emailOptIn: Boolean(data.emailOptIn),
      marketingConsent: data.emailOptIn ? 'opted_in' : (profile?.marketingConsent || 'none'),
      acceptedMarketingTerms: data.emailOptIn || Boolean(profile?.acceptedMarketingTerms),
      tags: newTags
    };

    if (data.emailOptIn && !profile?.newsletterSubscribedAt) {
      updates.newsletterSubscribedAt = serverTimestamp();
    }
    if (bonusEmbers > 0) {
      updates.smileCredits = increment(bonusEmbers);
    }

    try {
      await setDoc(userRef, updates, { merge: true });
      setProfile((prev: any) => prev ? {
        ...prev,
        ...updates,
        smileCredits: (prev?.smileCredits || 0) + bonusEmbers
      } : updates);
      return { success: true };
    } catch (err: any) {
      console.error('Error saving orientation:', err);
      return { success: false, error: err?.message || 'Failed to save orientation answers.' };
    }
  }, [user, profile?.questionnaireCompleted, profile?.tags, profile?.marketingConsent, profile?.acceptedMarketingTerms, profile?.newsletterSubscribedAt]);

  const contextValue = useMemo(() => ({
    user, profile, loading, wishlist, isMfaVerified, mfaRequired, isQuotaExceeded,
    signIn, signInWithApple, 
    signUpEmail, signInEmail, logout, updateConsent,
    updateBirthdays, updateFamilySizes, addBadge, addCredits, toggleWishlist,
    readingList, toggleReadingList, isBookmarked,
    brandSettings, pageLayouts, refreshBranding,
    enableMfa, disableMfa, verifyMfaSession, updateMfaBackupCodes,
    registerUserPasskey, deleteUserPasskey, verifyPasskeySession, payoutToStoreCredit,
    updateForgeEnergyTheme,
    updateThemePreference: updateForgeEnergyTheme,
    updateUserAvatar,
    updateNewsletterSubscription,
    claimNewsletterSubscriptionBonus,
    saveGuildOrientation
  }), [
    user, profile, loading, wishlist, readingList, isMfaVerified, mfaRequired, isQuotaExceeded,
    brandSettings, pageLayouts, refreshBranding,
    signIn, signInWithApple, signUpEmail, signInEmail, logout, updateConsent,
    updateBirthdays, updateFamilySizes, addBadge, addCredits, toggleWishlist,
    toggleReadingList, isBookmarked, enableMfa, disableMfa, verifyMfaSession,
    updateMfaBackupCodes, registerUserPasskey, deleteUserPasskey, verifyPasskeySession,
    payoutToStoreCredit, updateForgeEnergyTheme, updateUserAvatar,
    updateNewsletterSubscription, claimNewsletterSubscriptionBonus, saveGuildOrientation
  ]);

  return (
    <FirebaseContext.Provider value={contextValue}>
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return context;
}
