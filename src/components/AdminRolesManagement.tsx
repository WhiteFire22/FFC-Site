import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  serverTimestamp, 
  query, 
  limit, 
  orderBy 
} from 'firebase/firestore';
import { 
  Crown, 
  Feather, 
  Code, 
  Shield, 
  ShieldAlert, 
  Check, 
  Loader2, 
  Search, 
  UserPlus, 
  Mail, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  Filter, 
  Info, 
  Lock, 
  RefreshCw,
  ExternalLink,
  ChevronRight,
  UserCheck,
  Zap,
  Sliders,
  Layers,
  FileText,
  Compass
} from 'lucide-react';
import { 
  UserRole, 
  ROLE_DEFINITIONS, 
  normalizeUserRole, 
  isAdminUser, 
  canAssignRoles 
} from '../lib/roles';
import { useFirebase } from './FirebaseProvider';

interface ManagedUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  role: UserRole;
  isAdmin?: boolean;
  isBlogger?: boolean;
  isDeveloper?: boolean;
  roleAssignedAt?: any;
  roleAssignedBy?: string;
  roleNote?: string;
  createdAt?: any;
}

export const AdminRolesManagement: React.FC = () => {
  const { user: currentUser, profile: currentProfile } = useFirebase();
  const isSuperAdmin = isAdminUser(currentUser, currentProfile);

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<'all' | UserRole>('all');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New role grant state
  const [inviteEmail, setInviteEmail] = useState<string>('');
  const [inviteRole, setInviteRole] = useState<UserRole>('blogger');
  const [inviteNote, setInviteNote] = useState<string>('');
  const [isSubmittingInvite, setIsSubmittingInvite] = useState<boolean>(false);

  // Modal for changing an existing user's role
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [targetNewRole, setTargetNewRole] = useState<UserRole>('customer');
  const [roleChangeNote, setRoleChangeNote] = useState<string>('');
  const [isSavingRole, setIsSavingRole] = useState<boolean>(false);

  // Active sub-tab
  const [activeView, setActiveView] = useState<'users' | 'matrix' | 'assign'>('users');

  // Load all users from Firestore
  const fetchUsers = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const usersRef = collection(db, 'users');
      const q = query(usersRef, limit(100));
      const snap = await getDocs(q);

      const loadedUsers: ManagedUser[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const role = normalizeUserRole(d.role || (d.isAdmin ? 'admin' : (d.isBlogger ? 'blogger' : (d.isDeveloper ? 'developer' : 'customer'))));
        loadedUsers.push({
          uid: docSnap.id,
          email: d.email || null,
          displayName: d.displayName || d.name || null,
          photoURL: d.photoURL || null,
          role,
          isAdmin: d.isAdmin === true || role === 'admin',
          isBlogger: d.isBlogger === true || role === 'blogger',
          isDeveloper: d.isDeveloper === true || role === 'developer',
          roleAssignedAt: d.roleAssignedAt || null,
          roleAssignedBy: d.roleAssignedBy || null,
          roleNote: d.roleNote || null,
          createdAt: d.createdAt || null
        });
      });

      // Ensure current user is in the list if not returned by Firestore query
      if (currentUser && !loadedUsers.some(u => u.uid === currentUser.uid)) {
        loadedUsers.unshift({
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName || 'Current Account',
          photoURL: currentUser.photoURL,
          role: normalizeUserRole(currentProfile?.role || (isSuperAdmin ? 'admin' : 'customer')),
          isAdmin: isSuperAdmin,
          isBlogger: currentProfile?.isBlogger === true,
          isDeveloper: currentProfile?.isDeveloper === true
        });
      }

      // Add default owner account if missing
      if (!loadedUsers.some(u => u.email?.toLowerCase() === 'sithknight2@gmail.com')) {
        loadedUsers.unshift({
          uid: 'sithknight-owner',
          email: 'sithknight2@gmail.com',
          displayName: 'Guild High Master',
          role: 'admin',
          isAdmin: true,
          roleNote: 'Founding High Master / Owner'
        });
      }

      setUsers(loadedUsers);
    } catch (err: any) {
      console.error('Failed to load user roles from Firestore:', err);
      // Fallback with current user
      if (currentUser) {
        setUsers([{
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName || 'Current User',
          role: isSuperAdmin ? 'admin' : 'customer',
          isAdmin: isSuperAdmin
        }]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [currentUser?.uid]);

  // Handle assigning/updating role for an existing user
  const handleSaveUserRole = async () => {
    if (!editingUser) return;
    if (!isSuperAdmin) {
      setStatusMessage({ type: 'error', text: 'Access Denied: Only Administrators can assign roles.' });
      return;
    }

    setIsSavingRole(true);
    setStatusMessage(null);

    try {
      const userRef = doc(db, 'users', editingUser.uid);
      const updateData = {
        role: targetNewRole,
        isAdmin: targetNewRole === 'admin',
        isBlogger: targetNewRole === 'blogger',
        isDeveloper: targetNewRole === 'developer',
        roleAssignedAt: serverTimestamp(),
        roleAssignedBy: currentUser?.email || 'admin',
        roleNote: roleChangeNote.trim() || `Assigned to ${targetNewRole}`
      };

      await updateDoc(userRef, updateData);

      // If user has an email, also update or create the preassigned role backup
      if (editingUser.email) {
        const cleanEmail = editingUser.email.toLowerCase().trim();
        const preRef = doc(db, 'preassigned_roles', cleanEmail);
        await setDoc(preRef, {
          email: cleanEmail,
          uid: editingUser.uid,
          role: targetNewRole,
          assignedAt: serverTimestamp(),
          assignedBy: currentUser?.email || 'admin'
        }, { merge: true });
      }

      // Update local state
      setUsers(prev => prev.map(u => {
        if (u.uid === editingUser.uid) {
          return {
            ...u,
            role: targetNewRole,
            isAdmin: targetNewRole === 'admin',
            isBlogger: targetNewRole === 'blogger',
            isDeveloper: targetNewRole === 'developer',
            roleNote: roleChangeNote.trim() || undefined
          };
        }
        return u;
      }));

      setStatusMessage({ 
        type: 'success', 
        text: `Role successfully updated to ${ROLE_DEFINITIONS[targetNewRole].title} for ${editingUser.displayName || editingUser.email}!` 
      });
      setEditingUser(null);
    } catch (err: any) {
      console.error('Failed to update role in Firestore:', err);
      setStatusMessage({ 
        type: 'error', 
        text: err.message || 'Failed to update user role in Firestore. Ensure Admin privileges are active.' 
      });
    } finally {
      setIsSavingRole(false);
    }
  };

  // Handle pre-assigning a role by email or UID
  const handleAssignByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = inviteEmail.toLowerCase().trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }

    if (!isSuperAdmin) {
      setStatusMessage({ type: 'error', text: 'Access Denied: Only Administrators can assign roles.' });
      return;
    }

    setIsSubmittingInvite(true);
    setStatusMessage(null);

    try {
      // 1. Check if user already exists in current list
      const existing = users.find(u => u.email?.toLowerCase().trim() === cleanEmail);

      if (existing) {
        // Direct update
        const userRef = doc(db, 'users', existing.uid);
        await updateDoc(userRef, {
          role: inviteRole,
          isAdmin: inviteRole === 'admin',
          isBlogger: inviteRole === 'blogger',
          isDeveloper: inviteRole === 'developer',
          roleAssignedAt: serverTimestamp(),
          roleAssignedBy: currentUser?.email || 'admin',
          roleNote: inviteNote.trim() || `Assigned ${inviteRole}`
        });

        setUsers(prev => prev.map(u => u.uid === existing.uid ? {
          ...u,
          role: inviteRole,
          isAdmin: inviteRole === 'admin',
          isBlogger: inviteRole === 'blogger',
          isDeveloper: inviteRole === 'developer',
          roleNote: inviteNote.trim() || undefined
        } : u));
      }

      // 2. Write to preassigned_roles so when they sign in, their role is guaranteed
      const preassignedRef = doc(db, 'preassigned_roles', cleanEmail);
      await setDoc(preassignedRef, {
        email: cleanEmail,
        role: inviteRole,
        isAdmin: inviteRole === 'admin',
        isBlogger: inviteRole === 'blogger',
        isDeveloper: inviteRole === 'developer',
        note: inviteNote.trim() || `Pre-assigned ${inviteRole}`,
        assignedAt: serverTimestamp(),
        assignedBy: currentUser?.email || 'admin'
      }, { merge: true });

      // If they were not in the local list, add a preview item
      if (!existing) {
        setUsers(prev => [
          {
            uid: `preassigned-${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}`,
            email: cleanEmail,
            displayName: cleanEmail.split('@')[0],
            role: inviteRole,
            isAdmin: inviteRole === 'admin',
            isBlogger: inviteRole === 'blogger',
            isDeveloper: inviteRole === 'developer',
            roleNote: `Pre-assigned (pending login)`
          },
          ...prev
        ]);
      }

      setStatusMessage({
        type: 'success',
        text: `Role '${ROLE_DEFINITIONS[inviteRole].title}' assigned to ${cleanEmail}! Their access will activate immediately.`
      });

      setInviteEmail('');
      setInviteNote('');
    } catch (err: any) {
      console.error('Error assigning role by email:', err);
      setStatusMessage({
        type: 'error',
        text: err.message || 'Failed to assign role. Make sure you are signed in as an Administrator.'
      });
    } finally {
      setIsSubmittingInvite(false);
    }
  };

  // Filtered users
  const filteredUsers = users.filter(u => {
    const matchesFilter = selectedRoleFilter === 'all' || u.role === selectedRoleFilter;
    const matchesQuery = !searchQuery || 
      (u.email?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.displayName?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.uid.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFilter && matchesQuery;
  });

  // Role Counts
  const adminCount = users.filter(u => u.role === 'admin').length;
  const bloggerCount = users.filter(u => u.role === 'blogger').length;
  const developerCount = users.filter(u => u.role === 'developer').length;
  const customerCount = users.filter(u => u.role === 'customer').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 text-stone-100 p-6 sm:p-8 rounded-3xl border border-stone-700/60 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
                <Crown size={14} className="text-amber-400" />
                <span>Role-Based Access Control (RBAC)</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <Lock size={12} />
                <span>Admin Authority Only</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-white flex items-center gap-3">
              <span>Guild Roles & Permissions</span>
            </h1>
            <p className="text-sm text-stone-300 leading-relaxed">
              Designate team members as <span className="text-amber-300 font-bold">Administrators</span>, <span className="text-emerald-300 font-bold">Bloggers / Scribes</span>, or <span className="text-cyan-300 font-bold">Developers / Artificers</span>. By guild decree, only authenticated Admins have authority to assign or revoke roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={fetchUsers}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 border border-stone-600/60 text-xs font-bold text-stone-200 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh Users</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('assign')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-black text-xs transition-colors shadow-md cursor-pointer"
            >
              <UserPlus size={15} />
              <span>Assign New Role</span>
            </button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-stone-700/60">
          <div className="bg-stone-950/60 border border-stone-800 rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Crown size={20} />
            </div>
            <div>
              <div className="text-xs font-mono text-stone-400">Admins</div>
              <div className="text-xl font-black text-amber-300 font-heading">{adminCount}</div>
            </div>
          </div>

          <div className="bg-stone-950/60 border border-stone-800 rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Feather size={20} />
            </div>
            <div>
              <div className="text-xs font-mono text-stone-400">Bloggers / Scribes</div>
              <div className="text-xl font-black text-emerald-300 font-heading">{bloggerCount}</div>
            </div>
          </div>

          <div className="bg-stone-950/60 border border-stone-800 rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Code size={20} />
            </div>
            <div>
              <div className="text-xs font-mono text-stone-400">Developers</div>
              <div className="text-xl font-black text-cyan-300 font-heading">{developerCount}</div>
            </div>
          </div>

          <div className="bg-stone-950/60 border border-stone-800 rounded-2xl p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-stone-700/20 border border-stone-700/40 flex items-center justify-center text-stone-400">
              <Shield size={20} />
            </div>
            <div>
              <div className="text-xs font-mono text-stone-400">Adventurers</div>
              <div className="text-xl font-black text-stone-300 font-heading">{customerCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Status Alert Banner */}
      {statusMessage && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 text-sm font-medium border ${
          statusMessage.type === 'success' 
            ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/30' 
            : 'bg-rose-500/10 text-rose-800 dark:text-rose-300 border-rose-500/30'
        }`}>
          {statusMessage.type === 'success' ? <CheckCircle2 size={18} className="shrink-0" /> : <AlertCircle size={18} className="shrink-0" />}
          <span className="flex-1">{statusMessage.text}</span>
          <button 
            type="button" 
            onClick={() => setStatusMessage(null)} 
            className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex border-b border-stone-200 dark:border-stone-800 gap-2">
        <button
          type="button"
          onClick={() => setActiveView('users')}
          className={`pb-3 px-4 text-xs font-bold font-mono uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
            activeView === 'users'
              ? 'border-amber-500 text-amber-600 dark:text-amber-400'
              : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
          }`}
        >
          <UserCheck size={16} />
          <span>User Role Directory ({users.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('assign')}
          className={`pb-3 px-4 text-xs font-bold font-mono uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
            activeView === 'assign'
              ? 'border-amber-500 text-amber-600 dark:text-amber-400'
              : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
          }`}
        >
          <UserPlus size={16} />
          <span>Grant / Pre-Assign Role</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('matrix')}
          className={`pb-3 px-4 text-xs font-bold font-mono uppercase tracking-wider transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
            activeView === 'matrix'
              ? 'border-amber-500 text-amber-600 dark:text-amber-400'
              : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
          }`}
        >
          <Layers size={16} />
          <span>Permissions & Capabilities Matrix</span>
        </button>
      </div>

      {/* VIEW 1: USER ROLES DIRECTORY */}
      {activeView === 'users' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search by name, email, or UID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-amber-500 font-mono"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setSelectedRoleFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  selectedRoleFilter === 'all'
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                All ({users.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedRoleFilter('admin')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedRoleFilter === 'admin'
                    ? 'bg-amber-500 text-stone-950 font-black'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                <Crown size={13} />
                <span>Admin ({adminCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRoleFilter('blogger')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedRoleFilter === 'blogger'
                    ? 'bg-emerald-600 text-white font-black'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                <Feather size={13} />
                <span>Blogger ({bloggerCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRoleFilter('developer')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedRoleFilter === 'developer'
                    ? 'bg-cyan-600 text-white font-black'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                <Code size={13} />
                <span>Dev ({developerCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRoleFilter('customer')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedRoleFilter === 'customer'
                    ? 'bg-stone-600 text-white font-black'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
              >
                <Shield size={13} />
                <span>Adventurer ({customerCount})</span>
              </button>
            </div>
          </div>

          {/* User Cards List */}
          {loading ? (
            <div className="p-12 text-center text-stone-500 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl flex flex-col items-center justify-center gap-3">
              <Loader2 size={24} className="animate-spin text-amber-500" />
              <span className="text-xs font-mono">Querying Guild Member Registry...</span>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-12 text-center text-stone-500 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl">
              <Info size={32} className="mx-auto mb-2 text-stone-400" />
              <p className="text-sm font-bold">No accounts found matching your query.</p>
              <p className="text-xs text-stone-400 mt-1">Try another search term or assign a role to a new email address.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredUsers.map((item) => {
                const roleDef = ROLE_DEFINITIONS[item.role] || ROLE_DEFINITIONS.customer;
                const isCurrentSelf = currentUser?.uid === item.uid;
                const isFoundingOwner = item.email?.toLowerCase() === 'sithknight2@gmail.com';

                return (
                  <div
                    key={item.uid}
                    className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {item.photoURL ? (
                          <img
                            src={item.photoURL}
                            alt=""
                            className="w-12 h-12 rounded-2xl object-cover border border-stone-200 dark:border-stone-800 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center font-heading font-black text-lg shrink-0">
                            {(item.displayName || item.email || '?')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-heading font-black text-sm text-stone-900 dark:text-stone-100 truncate">
                              {item.displayName || item.email?.split('@')[0] || 'Adventurer'}
                            </span>
                            {isCurrentSelf && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                                You
                              </span>
                            )}
                            {isFoundingOwner && (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                                Owner
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500 dark:text-stone-400 truncate font-mono">
                            {item.email || 'No email attached'}
                          </div>
                          <div className="text-[10px] text-stone-400 font-mono mt-0.5 truncate">
                            UID: {item.uid.substring(0, 16)}...
                          </div>
                        </div>
                      </div>

                      {/* Current Role Badge */}
                      <div className={`px-3 py-1.5 rounded-2xl text-xs font-mono font-bold border flex items-center gap-1.5 shrink-0 ${roleDef.badgeColor.bg} ${roleDef.badgeColor.text} ${roleDef.badgeColor.border}`}>
                        {item.role === 'admin' && <Crown size={14} />}
                        {item.role === 'blogger' && <Feather size={14} />}
                        {item.role === 'developer' && <Code size={14} />}
                        {item.role === 'customer' && <Shield size={14} />}
                        <span>{roleDef.title}</span>
                      </div>
                    </div>

                    <div className="bg-stone-50 dark:bg-stone-950/60 rounded-2xl p-3 border border-stone-200/60 dark:border-stone-800/60 text-xs space-y-1">
                      <div className="text-stone-600 dark:text-stone-300 text-[11px] font-medium leading-relaxed">
                        {roleDef.summary}
                      </div>
                      {item.roleNote && (
                        <div className="text-[10px] font-mono text-amber-600 dark:text-amber-400 italic">
                          Note: {item.roleNote}
                        </div>
                      )}
                    </div>

                    {/* Action footer */}
                    <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800/80">
                      <div className="text-[10px] font-mono text-stone-400">
                        {item.roleAssignedBy ? `By: ${item.roleAssignedBy}` : 'System Default'}
                      </div>

                      {isSuperAdmin && !isFoundingOwner ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUser(item);
                            setTargetNewRole(item.role);
                            setRoleChangeNote(item.roleNote || '');
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900 text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                        >
                          <Sliders size={12} />
                          <span>Change Role</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-stone-400 italic">
                          {isFoundingOwner ? 'Root Owner Protected' : 'Admin Privileges Required'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: GRANT / PRE-ASSIGN ROLE */}
      {activeView === 'assign' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase tracking-wider mb-2">
                <UserPlus size={13} />
                <span>Invite / Elevate Team Member</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-heading font-black text-stone-900 dark:text-stone-100">
                Grant or Pre-Assign Role by Email
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Assign a role immediately. If the user hasn't signed in yet, their role will be pre-provisioned in Firestore and automatically activate the first time they authenticate.
              </p>
            </div>

            <form onSubmit={handleAssignByEmail} className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                  User Email Address *
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="email"
                    required
                    placeholder="e.g. colleague@fantasyforge.com or scribe@gmail.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-2xl pl-10 pr-4 py-3 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              {/* Role Selection Grid */}
              <div className="space-y-2.5">
                <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                  Select Role to Grant *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Admin Option */}
                  <div
                    onClick={() => setInviteRole('admin')}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      inviteRole === 'admin'
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-stone-200 dark:border-stone-800 hover:border-amber-400/50 bg-stone-50/50 dark:bg-stone-950/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2 text-amber-600 dark:text-amber-400 font-heading font-black text-sm">
                      <Crown size={16} />
                      <span>Admin</span>
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug">
                      Full access: Store, orders, finances, site builder, blog, and role delegation.
                    </p>
                  </div>

                  {/* Blogger Option */}
                  <div
                    onClick={() => setInviteRole('blogger')}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      inviteRole === 'blogger'
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-stone-200 dark:border-stone-800 hover:border-emerald-400/50 bg-stone-50/50 dark:bg-stone-950/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2 text-emerald-600 dark:text-emerald-400 font-heading font-black text-sm">
                      <Feather size={16} />
                      <span>Blogger</span>
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug">
                      Create, edit, draft, delete, and publish blog chronicles. Moderate comments.
                    </p>
                  </div>

                  {/* Developer Option */}
                  <div
                    onClick={() => setInviteRole('developer')}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      inviteRole === 'developer'
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : 'border-stone-200 dark:border-stone-800 hover:border-cyan-400/50 bg-stone-50/50 dark:bg-stone-950/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2 text-cyan-600 dark:text-cyan-400 font-heading font-black text-sm">
                      <Code size={16} />
                      <span>Developer</span>
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-snug">
                      Visual Page Builder, layout widgets, custom styling, SEO audit, and dev tools.
                    </p>
                  </div>
                </div>
              </div>

              {/* Optional Memo / Note */}
              <div className="space-y-2">
                <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
                  Role Note / Department (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lead Storyteller, Frontend Engineer, Senior Scribe"
                  value={inviteNote}
                  onChange={(e) => setInviteNote(e.target.value)}
                  className="w-full bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-2xl px-4 py-2.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex items-center justify-between">
                <div className="text-[11px] font-mono text-stone-500 flex items-center gap-1.5">
                  <ShieldAlert size={14} className="text-amber-500" />
                  <span>Enforced with Firestore security verification</span>
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingInvite || !isSuperAdmin}
                  className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-heading font-black text-xs transition-all shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingInvite ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Assigning Role...</span>
                    </>
                  ) : (
                    <>
                      <Check size={16} />
                      <span>Confirm & Assign Role</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Role Guideline Card */}
          <div className="bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 space-y-4">
            <h3 className="font-heading font-black text-sm text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Compass size={16} className="text-amber-500" />
              <span>Role Privilege Guidelines</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                <div className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5 mb-1">
                  <Crown size={14} />
                  <span>Admin</span>
                </div>
                <p className="text-[11px] text-stone-600 dark:text-stone-300">
                  Only grant this to trusted leadership. Admins can view customer orders, modify payment/pricing parameters, run vulnerability scans, and assign roles to others.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 mb-1">
                  <Feather size={14} />
                  <span>Blogger / Scribe</span>
                </div>
                <p className="text-[11px] text-stone-600 dark:text-stone-300">
                  Perfect for authors and content creators. They have complete freedom over blog posts, cover images, categories, and post comment moderation, but cannot see finances or store orders.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20">
                <div className="font-bold text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5 mb-1">
                  <Code size={14} />
                  <span>Developer / Artificer</span>
                </div>
                <p className="text-[11px] text-stone-600 dark:text-stone-300">
                  Ideal for site designers and coders. Grants access to Page Builder, visual widgets, SEO audit, AI prompt configuration, and performance optimization tools.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: CAPABILITIES MATRIX */}
      {activeView === 'matrix' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs">
          <div className="p-6 border-b border-stone-200 dark:border-stone-800">
            <h2 className="text-lg font-heading font-black text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Layers size={18} className="text-amber-500" />
              <span>Full Role Capabilities Matrix</span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Cross-reference access rights across website modules for each user role.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-stone-50 dark:bg-stone-950 text-stone-700 dark:text-stone-300 border-b border-stone-200 dark:border-stone-800 font-mono text-[11px] uppercase">
                  <th className="py-3.5 px-4 font-bold">Feature / Capability</th>
                  <th className="py-3.5 px-4 font-bold text-amber-600 dark:text-amber-400">Admin</th>
                  <th className="py-3.5 px-4 font-bold text-emerald-600 dark:text-emerald-400">Blogger</th>
                  <th className="py-3.5 px-4 font-bold text-cyan-600 dark:text-cyan-400">Developer</th>
                  <th className="py-3.5 px-4 font-bold text-stone-500">Customer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    Assign & Revoke User Roles
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                    <Check size={14} /> Full Authority
                  </td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                </tr>

                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    Write, Edit & Draft Blog Posts
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} />
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} /> Full Access
                  </td>
                  <td className="py-3 px-4 text-stone-400 font-mono">Read Only</td>
                  <td className="py-3 px-4 text-stone-400 font-mono">Read Only</td>
                </tr>

                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    Change Blog Cover Images & Media
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} />
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} /> Full Access
                  </td>
                  <td className="py-3 px-4 text-stone-400 font-mono">Read Only</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                </tr>

                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    Visual Page Builder (Layouts & Themes)
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} />
                  </td>
                  <td className="py-3 px-4 text-stone-400 font-mono">Blog Posts Only</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} /> Full Access
                  </td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                </tr>

                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    Finance, Margins & Sales Tax
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} /> Full Access
                  </td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                </tr>

                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    Customer Orders & Fulfillment
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} /> Full Access
                  </td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-stone-400 font-mono">Personal Orders</td>
                </tr>

                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    Security Rules & CVE Vulnerability Auditor
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} /> Full Access
                  </td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                </tr>

                <tr>
                  <td className="py-3 px-4 font-bold text-stone-800 dark:text-stone-200">
                    SEO Audit, Schema JSON-LD & Performance
                  </td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} />
                  </td>
                  <td className="py-3 px-4 text-stone-400 font-mono">Article SEO</td>
                  <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-bold">
                    <Check size={14} /> Full Access
                  </td>
                  <td className="py-3 px-4 text-rose-500 font-mono">No Access</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: CHANGE EXISTING USER ROLE */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div 
            className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono font-bold uppercase text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                  <Crown size={14} />
                  <span>Admin Authority</span>
                </span>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
              <h2 className="text-xl font-heading font-black text-stone-900 dark:text-stone-100 mt-2">
                Modify Role for {editingUser.displayName || editingUser.email}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 font-mono">
                {editingUser.email} • UID: {editingUser.uid.substring(0, 16)}...
              </p>
            </div>

            {/* Role Options */}
            <div className="space-y-3">
              {(['admin', 'blogger', 'developer', 'customer'] as UserRole[]).map((r) => {
                const def = ROLE_DEFINITIONS[r];
                const isSelected = targetNewRole === r;

                return (
                  <div
                    key={r}
                    onClick={() => setTargetNewRole(r)}
                    className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? `${def.badgeColor.border} ${def.badgeColor.bg}`
                        : 'border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-heading font-black text-xs text-stone-900 dark:text-stone-100">
                        {r === 'admin' && <Crown size={14} className="text-amber-500" />}
                        {r === 'blogger' && <Feather size={14} className="text-emerald-500" />}
                        {r === 'developer' && <Code size={14} className="text-cyan-500" />}
                        {r === 'customer' && <Shield size={14} className="text-stone-400" />}
                        <span>{def.title}</span>
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {def.summary}
                      </p>
                    </div>

                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected ? 'border-amber-500 bg-amber-500 text-stone-950' : 'border-stone-300 dark:border-stone-700'
                    }`}>
                      {isSelected && <Check size={12} />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <label className="block text-xs font-mono font-bold uppercase text-stone-700 dark:text-stone-300">
                Reason / Assignment Note
              </label>
              <input
                type="text"
                placeholder="e.g. Promoted to Senior Scribe"
                value={roleChangeNote}
                onChange={(e) => setRoleChangeNote(e.target.value)}
                className="w-full bg-stone-50 dark:bg-stone-950 border border-stone-200 dark:border-stone-800 rounded-xl px-3.5 py-2 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-amber-500 font-mono"
              />
            </div>

            {/* Confirmation actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveUserRole}
                disabled={isSavingRole}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-heading font-black text-xs transition-colors flex items-center gap-2 cursor-pointer shadow-md"
              >
                {isSavingRole ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                <span>Apply Role Assignment</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminRolesManagement;
