import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bell,
  Calendar,
  CalendarOff,
  Check,
  Clock,
  CreditCard,
  Database,
  Download,
  Eye,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  Trash2,
  UploadCloud,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import { formatReadableDate, formatTime12h } from '../lib/time.ts';
import type {
  AdminNotificationRecord,
  AppointmentRecord,
  BlockedSlotRecord,
  BusinessSettings,
  ContactEnquiryRecord,
  MembershipEnquiryRecord,
  MembershipPlan,
  ServiceItem,
  TrainerScheduleItem,
} from '../types.ts';

interface AdminDashboardPageProps {
  onRefreshPublicData: () => void;
}

type AdminTab =
  | 'overview'
  | 'appointments'
  | 'services'
  | 'schedule'
  | 'memberships'
  | 'enquiries'
  | 'settings';

interface OverviewStats {
  totalAppointments: number;
  todaysAppointments: number;
  pendingBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalMembershipEnquiries: number;
  totalContactEnquiries: number;
  unreadNotifications: number;
  todayDate: string;
}

interface SupabaseHealthStatus {
  projectId: string;
  url: string;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  appointmentsTableReady: boolean;
  message: string;
}

export function AdminDashboardPage({ onRefreshPublicData }: AdminDashboardPageProps) {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<'checking' | 'authorized' | 'denied' | 'signed_out'>(
    'checking',
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Dashboard data
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [notifications, setNotifications] = useState<AdminNotificationRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlotRecord[]>([]);
  const [membershipEnquiries, setMembershipEnquiries] = useState<MembershipEnquiryRecord[]>([]);
  const [contactEnquiries, setContactEnquiries] = useState<ContactEnquiryRecord[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseHealthStatus | null>(null);

  // Appointment filters & modals
  const [apptSearch, setApptSearch] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState<string>('all');
  const [apptDateFilter, setApptDateFilter] = useState<string>('');
  const [viewingAppt, setViewingAppt] = useState<AppointmentRecord | null>(null);
  const [editingAppt, setEditingAppt] = useState<{
    id: number;
    bookingReference: string;
    customerName: string;
    phone: string;
    email: string;
    serviceId: number;
    appointmentDate: string;
    startTime: string;
    fitnessGoal: string;
    experienceLevel: string;
    message: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'rejected';
  } | null>(null);
  const [savingApptEdit, setSavingApptEdit] = useState(false);
  const [confirmDeleteAppt, setConfirmDeleteAppt] = useState<AppointmentRecord | null>(null);
  const [syncingSupabase, setSyncingSupabase] = useState(false);

  // Service form state
  const [editingService, setEditingService] = useState<Partial<ServiceItem> | null>(null);

  // Membership plan form state
  const [editingPlan, setEditingPlan] = useState<{
    id?: number;
    name: string;
    duration: string;
    price: string;
    benefitsText: string;
    isActive: boolean;
    sortOrder: number;
  } | null>(null);

  // Blocked slot form
  const [blockDate, setBlockDate] = useState('');
  const [blockFullDay, setBlockFullDay] = useState(true);
  const [blockStart, setBlockStart] = useState('13:00');
  const [blockEnd, setBlockEnd] = useState('15:00');
  const [blockReason, setBlockReason] = useState('');

  // Enquiry sub-tab & search
  const [enquiryTab, setEnquiryTab] = useState<'membership' | 'contact'>('membership');
  const [enquirySearch, setEnquirySearch] = useState('');

  // Trainer form
  const [newTrainerName, setNewTrainerName] = useState('');
  const [newTrainerSpec, setNewTrainerSpec] = useState('Personal Training');
  const [newTrainerStart, setNewTrainerStart] = useState('06:00');
  const [newTrainerEnd, setNewTrainerEnd] = useState('21:00');

  const notify = (type: 'ok' | 'err', text: string) => {
    setBannerMsg({ type, text });
    setTimeout(() => setBannerMsg(null), 4500);
  };

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ovRes, notifsRes, apptRes, svcRes, blkRes, memRes, enqRes, setRes, sbRes] =
        await Promise.all([
          authFetch('/api/admin/overview'),
          authFetch('/api/admin/notifications'),
          authFetch('/api/admin/appointments'),
          authFetch('/api/admin/services'),
          authFetch('/api/admin/blocked-slots'),
          authFetch('/api/admin/memberships'),
          authFetch('/api/admin/enquiries'),
          authFetch('/api/admin/settings'),
          authFetch('/api/admin/supabase-status'),
        ]);

      if (ovRes.ok) setOverview((await ovRes.json()) as OverviewStats);
      if (notifsRes.ok) {
        const d = (await notifsRes.json()) as { notifications: AdminNotificationRecord[] };
        setNotifications(d.notifications);
      }
      if (apptRes.ok) {
        const d = (await apptRes.json()) as { appointments: AppointmentRecord[] };
        setAppointments(d.appointments);
      }
      if (svcRes.ok) {
        const d = (await svcRes.json()) as { services: ServiceItem[] };
        setServices(d.services);
      }
      if (blkRes.ok) {
        const d = (await blkRes.json()) as { blockedSlots: BlockedSlotRecord[] };
        setBlockedSlots(d.blockedSlots);
      }
      if (memRes.ok) {
        const d = (await memRes.json()) as { plans: MembershipPlan[] };
        setPlans(d.plans);
      }
      if (enqRes.ok) {
        const d = (await enqRes.json()) as {
          membershipEnquiries: MembershipEnquiryRecord[];
          contactEnquiries: ContactEnquiryRecord[];
        };
        setMembershipEnquiries(d.membershipEnquiries);
        setContactEnquiries(d.contactEnquiries);
      }
      if (setRes.ok) {
        const d = (await setRes.json()) as { settings: BusinessSettings };
        setSettings(d.settings);
      }
      if (sbRes.ok) {
        setSupabaseStatus((await sbRes.json()) as SupabaseHealthStatus);
      }
    } catch (err) {
      console.error('Admin data load error:', err);
      notify('err', 'Failed to refresh admin data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError(null);
      if (!user) {
        setAdminStatus('signed_out');
        setAuthLoading(false);
        return;
      }

      setAdminStatus('checking');
      try {
        const res = await authFetch('/api/admin/me');
        if (res.ok) {
          setAdminStatus('authorized');
          await loadAllAdminData();
        } else {
          const json = (await res.json()) as { error?: string };
          setAuthError(json.error || 'Access denied.');
          setAdminStatus('denied');
        }
      } catch {
        setAuthError('Unable to verify administrator session.');
        setAdminStatus('denied');
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, [loadAllAdminData]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed or cancelled.');
    }
  };

  const filteredAppointments = useMemo(() => {
    const q = apptSearch.trim().toLowerCase();
    return appointments.filter((a) => {
      if (apptStatusFilter !== 'all' && a.status !== apptStatusFilter) return false;
      if (apptDateFilter && a.appointmentDate !== apptDateFilter) return false;
      if (!q) return true;
      return (
        a.bookingReference.toLowerCase().includes(q) ||
        a.customerName.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        (a.serviceName ?? '').toLowerCase().includes(q)
      );
    });
  }, [appointments, apptSearch, apptStatusFilter, apptDateFilter]);

  const filteredMembershipEnquiries = useMemo(() => {
    const q = enquirySearch.trim().toLowerCase();
    if (!q) return membershipEnquiries;
    return membershipEnquiries.filter(
      (e) =>
        e.customerName.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.planName.toLowerCase().includes(q),
    );
  }, [membershipEnquiries, enquirySearch]);

  const filteredContactEnquiries = useMemo(() => {
    const q = enquirySearch.trim().toLowerCase();
    if (!q) return contactEnquiries;
    return contactEnquiries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.message.toLowerCase().includes(q),
    );
  }, [contactEnquiries, enquirySearch]);

  const openEditAppointment = (a: AppointmentRecord) => {
    setEditingAppt({
      id: a.id,
      bookingReference: a.bookingReference,
      customerName: a.customerName,
      phone: a.phone,
      email: a.email,
      serviceId: a.serviceId,
      appointmentDate: a.appointmentDate,
      startTime: a.startTime,
      fitnessGoal: a.fitnessGoal,
      experienceLevel: a.experienceLevel,
      message: a.message ?? '',
      status: a.status,
    });
  };

  const updateAppointmentStatus = async (
    id: number,
    status: 'confirmed' | 'rejected' | 'cancelled' | 'pending',
  ) => {
    try {
      const res = await authFetch(`/api/admin/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Unable to update booking.');
        return;
      }
      notify('ok', `Appointment marked as ${status}.`);
      setViewingAppt(null);
      await loadAllAdminData();
    } catch {
      notify('err', 'Request failed while updating appointment.');
    }
  };

  const handleSaveAppointmentEdit = async () => {
    if (!editingAppt) return;
    setSavingApptEdit(true);
    try {
      const res = await authFetch(`/api/admin/appointments/${editingAppt.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          customerName: editingAppt.customerName,
          phone: editingAppt.phone,
          email: editingAppt.email,
          serviceId: Number(editingAppt.serviceId),
          appointmentDate: editingAppt.appointmentDate,
          startTime: editingAppt.startTime,
          fitnessGoal: editingAppt.fitnessGoal,
          experienceLevel: editingAppt.experienceLevel,
          message: editingAppt.message,
          status: editingAppt.status,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Unable to save appointment changes.');
        return;
      }
      notify('ok', `Updated booking ${editingAppt.bookingReference}.`);
      setEditingAppt(null);
      await loadAllAdminData();
    } catch {
      notify('err', 'Failed to update appointment.');
    } finally {
      setSavingApptEdit(false);
    }
  };

  const handleDeleteAppointment = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/appointments/${id}`, { method: 'DELETE' });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Unable to delete appointment.');
        return;
      }
      notify('ok', 'Appointment deleted.');
      setConfirmDeleteAppt(null);
      setViewingAppt(null);
      await loadAllAdminData();
    } catch {
      notify('err', 'Failed to delete appointment.');
    }
  };

  const handleSyncAllToSupabase = async () => {
    setSyncingSupabase(true);
    try {
      const res = await authFetch('/api/admin/appointments/sync-supabase', { method: 'POST' });
      const json = (await res.json()) as {
        syncedCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        notify('err', json.error || 'Unable to sync bookings to Supabase.');
        return;
      }
      if (json.error) {
        notify(
          'err',
          `Synced ${json.syncedCount ?? 0} bookings (${json.skippedCount ?? 0} skipped): ${json.error}`,
        );
      } else {
        notify(
          'ok',
          `Supabase sync complete: ${json.syncedCount ?? 0} synced, ${json.skippedCount ?? 0} already present.`,
        );
      }
      await loadAllAdminData();
    } catch {
      notify('err', 'Network error syncing bookings to Supabase.');
    } finally {
      setSyncingSupabase(false);
    }
  };

  const handleExportAppointmentsCsv = () => {
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = [
      'Booking Reference',
      'Customer Name',
      'Phone',
      'Email',
      'Service',
      'Date',
      'Start Time',
      'End Time',
      'Fitness Goal',
      'Experience Level',
      'Status',
      'Notes',
    ];
    const rows = filteredAppointments.map((a) => [
      a.bookingReference,
      a.customerName,
      a.phone,
      a.email,
      a.serviceName || `#${a.serviceId}`,
      a.appointmentDate,
      a.startTime,
      a.endTime,
      a.fitnessGoal,
      a.experienceLevel,
      a.status,
      a.message ?? '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wild-fitness-appointments-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDeleteEnquiry = async (type: 'membership' | 'contact', id: number) => {
    const endpoint =
      type === 'membership'
        ? `/api/admin/membership-enquiries/${id}`
        : `/api/admin/contact-enquiries/${id}`;
    try {
      const res = await authFetch(endpoint, { method: 'DELETE' });
      if (!res.ok) {
        notify('err', 'Unable to delete enquiry.');
        return;
      }
      notify('ok', 'Enquiry deleted.');
      await loadAllAdminData();
    } catch {
      notify('err', 'Error deleting enquiry.');
    }
  };

  const handleSaveService = async () => {
    if (!editingService) return;
    const isNew = !editingService.id;
    const endpoint = isNew ? '/api/admin/services' : `/api/admin/services/${editingService.id}`;
    const method = isNew ? 'POST' : 'PATCH';

    try {
      const res = await authFetch(endpoint, {
        method,
        body: JSON.stringify({
          name: editingService.name,
          category: editingService.category || 'Training',
          description: editingService.description,
          duration: Number(editingService.duration) || 60,
          price: editingService.price || null,
          imageUrl:
            editingService.imageUrl || '/src/assets/images/facility_strength_1797527709354.jpg',
          isActive: editingService.isActive ?? true,
          isBookable: editingService.isBookable ?? true,
          sortOrder: Number(editingService.sortOrder) || 10,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Failed to save service.');
        return;
      }
      notify('ok', isNew ? 'Service created.' : 'Service updated.');
      setEditingService(null);
      await loadAllAdminData();
      onRefreshPublicData();
    } catch {
      notify('err', 'Error saving service.');
    }
  };

  const handleServiceImageUpload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('err', 'Please select an image smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditingService((prev) => (prev ? { ...prev, imageUrl: reader.result as string } : prev));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteService = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/services/${id}`, { method: 'DELETE' });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Unable to delete service.');
        return;
      }
      notify('ok', 'Service deleted.');
      await loadAllAdminData();
      onRefreshPublicData();
    } catch {
      notify('err', 'Failed to delete service.');
    }
  };

  const handleSavePlan = async () => {
    if (!editingPlan) return;
    const isNew = !editingPlan.id;
    const endpoint = isNew ? '/api/admin/memberships' : `/api/admin/memberships/${editingPlan.id}`;
    const method = isNew ? 'POST' : 'PATCH';

    const benefits = editingPlan.benefitsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await authFetch(endpoint, {
        method,
        body: JSON.stringify({
          name: editingPlan.name,
          duration: editingPlan.duration,
          price: editingPlan.price.trim() || null,
          benefits,
          isActive: editingPlan.isActive,
          sortOrder: editingPlan.sortOrder,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Failed to save membership plan.');
        return;
      }
      notify('ok', isNew ? 'Membership plan created.' : 'Membership plan updated.');
      setEditingPlan(null);
      await loadAllAdminData();
      onRefreshPublicData();
    } catch {
      notify('err', 'Error saving membership plan.');
    }
  };

  const handleDeletePlan = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/memberships/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        notify('err', 'Unable to delete plan.');
        return;
      }
      notify('ok', 'Membership plan removed.');
      await loadAllAdminData();
      onRefreshPublicData();
    } catch {
      notify('err', 'Error deleting plan.');
    }
  };

  const handleAddBlockedSlot = async () => {
    if (!blockDate || !blockReason.trim()) {
      notify('err', 'Date and reason are required.');
      return;
    }
    try {
      const res = await authFetch('/api/admin/blocked-slots', {
        method: 'POST',
        body: JSON.stringify({
          blockedDate: blockDate,
          startTime: blockFullDay ? null : blockStart,
          endTime: blockFullDay ? null : blockEnd,
          reason: blockReason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Unable to block date.');
        return;
      }
      notify('ok', 'Blocked date/slot added.');
      setBlockDate('');
      setBlockReason('');
      await loadAllAdminData();
    } catch {
      notify('err', 'Error blocking date.');
    }
  };

  const handleDeleteBlockedSlot = async (id: number) => {
    try {
      await authFetch(`/api/admin/blocked-slots/${id}`, { method: 'DELETE' });
      notify('ok', 'Block removed.');
      await loadAllAdminData();
    } catch {
      notify('err', 'Unable to remove block.');
    }
  };

  const handleSaveSettings = async (patch: Partial<BusinessSettings>) => {
    try {
      const res = await authFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as { settings?: BusinessSettings; error?: string };
      if (!res.ok) {
        notify('err', json.error || 'Unable to update settings.');
        return;
      }
      if (json.settings) setSettings(json.settings);
      notify('ok', 'Settings saved.');
      await loadAllAdminData();
      onRefreshPublicData();
    } catch {
      notify('err', 'Error saving settings.');
    }
  };

  const handleAddTrainer = () => {
    if (!settings || !newTrainerName.trim()) return;
    const item: TrainerScheduleItem = {
      id: `tr-${Date.now()}`,
      name: newTrainerName.trim(),
      specialty: newTrainerSpec.trim() || 'Personal Training',
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      startTime: newTrainerStart,
      endTime: newTrainerEnd,
      isActive: true,
    };
    const next = [...(settings.trainerSchedules || []), item];
    setNewTrainerName('');
    void handleSaveSettings({ trainerSchedules: next });
  };

  const handleToggleTrainer = (id: string) => {
    if (!settings) return;
    const next = (settings.trainerSchedules || []).map((t) =>
      t.id === id ? { ...t, isActive: !t.isActive } : t,
    );
    void handleSaveSettings({ trainerSchedules: next });
  };

  const handleRemoveTrainer = (id: string) => {
    if (!settings) return;
    const next = (settings.trainerSchedules || []).filter((t) => t.id !== id);
    void handleSaveSettings({ trainerSchedules: next });
  };

  if (authLoading || adminStatus === 'checking') {
    return (
      <div className="min-h-[70vh] bg-[#111111] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#FF6B24] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#A0A0A0]">Verifying administrator session...</p>
        </div>
      </div>
    );
  }

  if (adminStatus === 'signed_out') {
    return (
      <div className="min-h-[70vh] bg-[#111111] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg border border-white/10 bg-[#202020] p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Restricted Access
            </p>
            <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-white">
              ADMIN DASHBOARD
            </h1>
            <p className="text-sm text-[#A0A0A0] leading-relaxed">
              Sign in with an authorized WILD FITNESS Google administrator account to manage appointments, services, schedules, memberships, and enquiries.
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded border border-red-500/40 bg-red-950/30 text-xs text-red-200">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="w-full py-3.5 px-5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  if (adminStatus === 'denied') {
    return (
      <div className="min-h-[70vh] bg-[#111111] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg border border-red-500/30 bg-[#202020] p-8 space-y-5">
          <div className="flex items-center gap-3 text-red-400">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <h1 className="font-display text-3xl font-bold uppercase text-white">Access Denied</h1>
          </div>
          <p className="text-sm text-[#A0A0A0]">
            Signed in as <strong className="text-white">{authUser?.email}</strong>.{' '}
            {authError || 'This account is not authorized as a WILD FITNESS administrator.'}
          </p>
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] border border-white/15 text-white text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const navTabs: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'appointments', label: 'Appointments', icon: Calendar },
    { id: 'services', label: 'Services', icon: Wrench },
    { id: 'schedule', label: 'Schedule', icon: Clock },
    { id: 'memberships', label: 'Memberships', icon: CreditCard },
    { id: 'enquiries', label: 'Enquiries', icon: MessageSquare },
    { id: 'settings', label: 'Business Settings', icon: Settings },
  ];

  return (
    <div className="bg-[#111111] min-h-[82vh] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF6B24]">
              Admin Console · {authUser?.email}
            </p>
            <h1 className="font-display text-4xl font-bold uppercase tracking-tight">
              WILD FITNESS OPERATIONS
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              disabled={loadingData}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#202020] hover:bg-[#2a2a2a] border border-white/15 text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => logOut()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#202020] hover:bg-red-950/60 border border-white/15 text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {bannerMsg && (
          <div
            className={`mt-4 p-3.5 rounded border text-sm ${
              bannerMsg.type === 'ok'
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                : 'border-red-500/40 bg-red-950/30 text-red-200'
            }`}
          >
            {bannerMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8">
          {/* Sidebar */}
          <aside className="lg:col-span-3 space-y-1.5">
            {navTabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FF6B24] text-white font-semibold'
                      : 'bg-[#202020]/50 text-[#A0A0A0] hover:bg-[#202020] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{t.label}</span>
                  </span>
                  {t.id === 'overview' && overview && overview.unreadNotifications > 0 && (
                    <span className="font-mono text-xs tabular-nums">
                      {overview.unreadNotifications}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Main Content */}
          <div className="lg:col-span-9 space-y-8">
            {/* A. OVERVIEW */}
            {activeTab === 'overview' && overview && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {[
                    ['Total Appointments', overview.totalAppointments],
                    ["Today's Appointments", overview.todaysAppointments],
                    ['Pending Bookings', overview.pendingBookings],
                    ['Confirmed Bookings', overview.confirmedBookings],
                    ['Cancelled / Rejected', overview.cancelledBookings],
                    ['Membership Enquiries', overview.totalMembershipEnquiries],
                  ].map(([label, val]) => (
                    <div
                      key={String(label)}
                      className="rounded-lg border border-white/10 bg-[#202020] p-5 space-y-1.5"
                    >
                      <p className="text-xs text-[#A0A0A0] uppercase tracking-wider">{label}</p>
                      <p className="font-mono text-3xl font-bold text-white tabular-nums">{val}</p>
                    </div>
                  ))}
                </div>

                {/* Quick Bookings Snapshot */}
                <div className="rounded-lg border border-white/10 bg-[#202020] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="w-4 h-4 text-[#FF6B24]" />
                      <h2 className="font-display text-2xl font-bold uppercase">
                        Latest Appointments
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('appointments')}
                      className="text-xs font-semibold text-[#FF6B24] hover:underline cursor-pointer"
                    >
                      Manage All ({appointments.length}) →
                    </button>
                  </div>

                  {appointments.length === 0 ? (
                    <p className="text-sm text-[#A0A0A0]">No appointments booked yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[#A0A0A0]">
                            <th className="py-2.5 pr-4">Ref</th>
                            <th className="py-2.5 pr-4">Customer</th>
                            <th className="py-2.5 pr-4">Service</th>
                            <th className="py-2.5 pr-4">Date &amp; Time</th>
                            <th className="py-2.5 pr-4">Status</th>
                            <th className="py-2.5 text-right">Quick Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {appointments.slice(0, 6).map((a) => (
                            <tr key={a.id} className="hover:bg-white/[0.03]">
                              <td className="py-3 pr-4 font-mono text-xs text-[#FF6B24] whitespace-nowrap">
                                {a.bookingReference}
                              </td>
                              <td className="py-3 pr-4">
                                <p className="font-medium text-white">{a.customerName}</p>
                                <p className="font-mono text-xs text-[#A0A0A0]">{a.phone}</p>
                              </td>
                              <td className="py-3 pr-4 text-xs text-white/90 whitespace-nowrap">
                                {a.serviceName || `#${a.serviceId}`}
                              </td>
                              <td className="py-3 pr-4 font-mono text-xs text-white/90 whitespace-nowrap">
                                {a.appointmentDate} · {formatTime12h(a.startTime)}
                              </td>
                              <td className="py-3 pr-4 text-xs font-semibold uppercase whitespace-nowrap">
                                <span
                                  className={
                                    a.status === 'confirmed'
                                      ? 'text-emerald-400'
                                      : a.status === 'pending'
                                      ? 'text-amber-400'
                                      : 'text-red-400'
                                  }
                                >
                                  {a.status}
                                </span>
                              </td>
                              <td className="py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setViewingAppt(a)}
                                    className="px-2 py-1 rounded bg-[#111111] border border-white/15 text-xs hover:border-[#FF6B24] cursor-pointer"
                                    title="View"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditAppointment(a)}
                                    className="px-2 py-1 rounded bg-[#111111] border border-white/15 text-xs hover:border-[#FF6B24] cursor-pointer"
                                    title="Edit"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  {a.status === 'pending' && (
                                    <button
                                      type="button"
                                      onClick={() => void updateAppointmentStatus(a.id, 'confirmed')}
                                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                  )}
                                  {(a.status === 'pending' || a.status === 'confirmed') && (
                                    <button
                                      type="button"
                                      onClick={() => void updateAppointmentStatus(a.id, 'cancelled')}
                                      className="px-2 py-1 rounded bg-[#111111] border border-white/15 text-xs text-red-300 hover:border-red-400 cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-white/10 bg-[#202020] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <Bell className="w-4 h-4 text-[#FF6B24]" />
                      <h2 className="font-display text-2xl font-bold uppercase">
                        Recent Notifications
                      </h2>
                    </div>
                    {notifications.some((n) => !n.isRead) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch('/api/admin/notifications/read', { method: 'PATCH' });
                          await loadAllAdminData();
                        }}
                        className="text-xs font-semibold text-[#FF6B24] hover:underline cursor-pointer"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <p className="text-sm text-[#A0A0A0]">No notifications yet.</p>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {notifications.slice(0, 10).map((n) => (
                        <div
                          key={n.id}
                          className={`py-3 flex items-start justify-between gap-4 ${
                            n.isRead ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-white">
                              {n.title}
                              {!n.isRead && (
                                <span className="ml-2 text-[11px] font-mono text-[#FF6B24]">
                                  NEW
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#A0A0A0]">{n.message}</p>
                          </div>
                          {n.referenceId && (
                            <span className="font-mono text-xs text-[#A0A0A0] shrink-0 tabular-nums">
                              {n.referenceId}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* B. APPOINTMENT MANAGEMENT */}
            {activeTab === 'appointments' && (
              <div className="space-y-5">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row gap-3 justify-between">
                    <input
                      type="search"
                      value={apptSearch}
                      onChange={(e) => setApptSearch(e.target.value)}
                      placeholder="Search booking ID, customer, phone, email, or service..."
                      className="px-4 py-2.5 rounded bg-[#202020] border border-white/15 text-sm text-white flex-1 focus:outline-none focus:border-[#FF6B24]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={apptDateFilter}
                        onChange={(e) => setApptDateFilter(e.target.value)}
                        className="px-3 py-2.5 rounded bg-[#202020] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#FF6B24]"
                        title="Filter by appointment date"
                      />
                      {apptDateFilter && (
                        <button
                          type="button"
                          onClick={() => setApptDateFilter('')}
                          className="px-2.5 py-2 rounded bg-[#202020] border border-white/15 text-xs text-[#A0A0A0] hover:text-white cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1 p-1 bg-[#202020] border border-white/10 rounded-lg overflow-x-auto">
                      {['all', 'pending', 'confirmed', 'cancelled', 'rejected'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setApptStatusFilter(st)}
                          className={`px-3 py-1.5 text-xs font-semibold capitalize rounded transition-colors cursor-pointer whitespace-nowrap ${
                            apptStatusFilter === st
                              ? 'bg-[#FF6B24] text-white'
                              : 'text-[#A0A0A0] hover:text-white'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportAppointmentsCsv}
                        disabled={filteredAppointments.length === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#202020] hover:bg-[#2a2a2a] border border-white/15 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#FF6B24]" />
                        <span>Export CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSyncAllToSupabase()}
                        disabled={syncingSupabase}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#202020] hover:bg-[#2a2a2a] border border-white/15 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                      >
                        <UploadCloud className={`w-3.5 h-3.5 text-[#FF6B24] ${syncingSupabase ? 'animate-pulse' : ''}`} />
                        <span>{syncingSupabase ? 'Syncing...' : 'Sync to Supabase'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#202020] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[#A0A0A0]">
                        <th className="py-3.5 px-4">Booking ID</th>
                        <th className="py-3.5 px-4">Customer</th>
                        <th className="py-3.5 px-4">Contact</th>
                        <th className="py-3.5 px-4">Service</th>
                        <th className="py-3.5 px-4">Date &amp; Time</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {filteredAppointments.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 px-4 text-center text-[#A0A0A0]">
                            No appointments match the selected filter.
                          </td>
                        </tr>
                      ) : (
                        filteredAppointments.map((a) => (
                          <tr key={a.id} className="hover:bg-white/[0.03]">
                            <td className="py-3.5 px-4 font-mono text-xs text-[#FF6B24] tabular-nums whitespace-nowrap">
                              {a.bookingReference}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-white whitespace-nowrap">
                              {a.customerName}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#A0A0A0] whitespace-nowrap">
                              <p className="font-mono tabular-nums text-white/90">{a.phone}</p>
                              <p className="text-[11px]">{a.email}</p>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-white/90 whitespace-nowrap">
                              {a.serviceName || `#${a.serviceId}`}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-white/90 tabular-nums whitespace-nowrap">
                              {a.appointmentDate} · {formatTime12h(a.startTime)}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-semibold uppercase whitespace-nowrap">
                              <span
                                className={
                                  a.status === 'confirmed'
                                    ? 'text-emerald-400'
                                    : a.status === 'pending'
                                    ? 'text-amber-400'
                                    : 'text-red-400'
                                }
                              >
                                {a.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title="View details"
                                  onClick={() => setViewingAppt(a)}
                                  className="px-2 py-1 rounded bg-[#111111] border border-white/15 text-xs hover:border-[#FF6B24] cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Edit appointment"
                                  onClick={() => openEditAppointment(a)}
                                  className="px-2 py-1 rounded bg-[#111111] border border-white/15 text-xs hover:border-[#FF6B24] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {a.status === 'pending' && (
                                  <button
                                    type="button"
                                    onClick={() => void updateAppointmentStatus(a.id, 'confirmed')}
                                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                )}
                                {a.status === 'pending' && (
                                  <button
                                    type="button"
                                    onClick={() => void updateAppointmentStatus(a.id, 'rejected')}
                                    className="px-2.5 py-1 rounded bg-red-600/80 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                )}
                                {(a.status === 'pending' || a.status === 'confirmed') && (
                                  <button
                                    type="button"
                                    onClick={() => void updateAppointmentStatus(a.id, 'cancelled')}
                                    className="px-2.5 py-1 rounded bg-[#111111] border border-white/15 text-xs text-red-300 hover:border-red-400 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="Delete appointment"
                                  onClick={() => setConfirmDeleteAppt(a)}
                                  className="px-2 py-1 rounded bg-[#111111] border border-white/15 text-xs text-red-400 hover:border-red-500 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* C. SERVICE MANAGEMENT */}
            {activeTab === 'services' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-3xl font-bold uppercase">Services Catalogue</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingService({
                        name: '',
                        category: 'Training',
                        description: '',
                        duration: 60,
                        price: '',
                        imageUrl: '/src/assets/images/facility_strength_1797527709354.jpg',
                        isActive: true,
                        isBookable: true,
                        sortOrder: services.length + 1,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Service</span>
                  </button>
                </div>

                {editingService && (
                  <div className="rounded-lg border border-[#FF6B24]/50 bg-[#202020] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-2xl font-bold uppercase">
                        {editingService.id ? 'Edit Service' : 'New Service'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingService(null)}
                        className="text-[#A0A0A0] hover:text-white cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder="Service Name"
                        value={editingService.name ?? ''}
                        onChange={(e) =>
                          setEditingService({ ...editingService, name: e.target.value })
                        }
                        className="px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                      <input
                        type="text"
                        placeholder="Category (e.g. Strength, Cardio, Trial)"
                        value={editingService.category ?? ''}
                        onChange={(e) =>
                          setEditingService({ ...editingService, category: e.target.value })
                        }
                        className="px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                      <input
                        type="number"
                        placeholder="Duration (minutes)"
                        value={editingService.duration ?? 60}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            duration: Number(e.target.value),
                          })
                        }
                        className="px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white font-mono"
                      />
                      <input
                        type="text"
                        placeholder="Optional Price Label (leave empty if none)"
                        value={editingService.price ?? ''}
                        onChange={(e) =>
                          setEditingService({ ...editingService, price: e.target.value })
                        }
                        className="px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                      <div className="sm:col-span-2 space-y-2">
                        <input
                          type="text"
                          placeholder="Image URL"
                          value={editingService.imageUrl ?? ''}
                          onChange={(e) =>
                            setEditingService({ ...editingService, imageUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                        />
                        <label className="inline-block text-xs text-[#FF6B24] hover:underline cursor-pointer">
                          Or upload an image file (max 2MB)
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleServiceImageUpload(e.target.files?.[0])}
                          />
                        </label>
                      </div>
                      <textarea
                        rows={3}
                        placeholder="Service description"
                        value={editingService.description ?? ''}
                        onChange={(e) =>
                          setEditingService({ ...editingService, description: e.target.value })
                        }
                        className="sm:col-span-2 px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-6 text-sm">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingService.isActive ?? true}
                          onChange={(e) =>
                            setEditingService({ ...editingService, isActive: e.target.checked })
                          }
                        />
                        <span>Visible on Website</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingService.isBookable ?? true}
                          onChange={(e) =>
                            setEditingService({ ...editingService, isBookable: e.target.checked })
                          }
                        />
                        <span>Allow Appointment Booking</span>
                      </label>
                    </div>

                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setEditingService(null)}
                        className="px-4 py-2 bg-[#111111] border border-white/15 text-xs font-semibold uppercase rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveService()}
                        className="px-5 py-2 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase rounded cursor-pointer"
                      >
                        Save Service
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {services.map((svc) => (
                    <div
                      key={svc.id}
                      className="rounded-lg border border-white/10 bg-[#202020] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-[#A0A0A0]">
                          <span className="text-[#FF6B24] font-semibold uppercase">
                            {svc.category}
                          </span>
                          <span className="font-mono tabular-nums">
                            {svc.duration}m · {svc.isActive ? 'Active' : 'Disabled'} ·{' '}
                            {svc.isBookable ? 'Bookable' : 'Info Only'}
                          </span>
                        </div>
                        <h3 className="font-display text-2xl font-bold uppercase">{svc.name}</h3>
                        <p className="text-xs text-[#A0A0A0] leading-relaxed">{svc.description}</p>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => setEditingService(svc)}
                          className="text-xs font-semibold text-white hover:text-[#FF6B24] cursor-pointer"
                        >
                          Edit Service
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteService(svc.id)}
                          className="text-xs text-red-400 hover:text-red-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* D. SCHEDULE MANAGEMENT */}
            {activeTab === 'schedule' && settings && (
              <div className="space-y-8">
                {/* Operating Hours & Slot Rules */}
                <div className="rounded-lg border border-white/10 bg-[#202020] p-6 space-y-5">
                  <h2 className="font-display text-3xl font-bold uppercase">
                    Slot &amp; Capacity Rules
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">Opening Time</label>
                      <input
                        type="time"
                        value={settings.openingTime}
                        onChange={(e) =>
                          setSettings({ ...settings, openingTime: e.target.value })
                        }
                        className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">Closing Time</label>
                      <input
                        type="time"
                        value={settings.closingTime}
                        onChange={(e) =>
                          setSettings({ ...settings, closingTime: e.target.value })
                        }
                        className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">
                        Max Capacity / Slot
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={settings.maxCapacityPerSlot}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            maxCapacityPerSlot: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">
                        Slot Interval (min)
                      </label>
                      <select
                        value={settings.slotIntervalMinutes}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            slotIntervalMinutes: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                      >
                        <option value={30}>30 minutes</option>
                        <option value={45}>45 minutes</option>
                        <option value={60}>60 minutes</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">
                        Break Start (Optional)
                      </label>
                      <input
                        type="time"
                        value={settings.breakStartTime || ''}
                        onChange={(e) =>
                          setSettings({ ...settings, breakStartTime: e.target.value })
                        }
                        className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">
                        Break End (Optional)
                      </label>
                      <input
                        type="time"
                        value={settings.breakEndTime || ''}
                        onChange={(e) =>
                          setSettings({ ...settings, breakEndTime: e.target.value })
                        }
                        className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.yogaEnabled}
                        onChange={(e) =>
                          setSettings({ ...settings, yogaEnabled: e.target.checked })
                        }
                      />
                      <span>Enable Yoga Facility &amp; Classes Display</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        void handleSaveSettings({
                          openingTime: settings.openingTime,
                          closingTime: settings.closingTime,
                          maxCapacityPerSlot: settings.maxCapacityPerSlot,
                          slotIntervalMinutes: settings.slotIntervalMinutes,
                          breakStartTime: settings.breakStartTime || '',
                          breakEndTime: settings.breakEndTime || '',
                          yogaEnabled: settings.yogaEnabled,
                        })
                      }
                      className="px-5 py-2.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
                    >
                      Save Schedule Rules
                    </button>
                  </div>
                </div>

                {/* Trainer Schedules */}
                <div className="rounded-lg border border-white/10 bg-[#202020] p-6 space-y-4">
                  <h3 className="font-display text-2xl font-bold uppercase">
                    Trainer Availability Windows
                  </h3>
                  <p className="text-xs text-[#A0A0A0]">
                    Optional: Add trainer shifts to restrict bookable slots to configured coaching hours. Leave empty to allow bookings across all operating hours.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      placeholder="Trainer Name"
                      value={newTrainerName}
                      onChange={(e) => setNewTrainerName(e.target.value)}
                      className="px-3 py-2 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                    <input
                      type="text"
                      placeholder="Specialty"
                      value={newTrainerSpec}
                      onChange={(e) => setNewTrainerSpec(e.target.value)}
                      className="px-3 py-2 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={newTrainerStart}
                        onChange={(e) => setNewTrainerStart(e.target.value)}
                        className="w-full px-2 py-2 rounded bg-[#111111] border border-white/15 text-xs font-mono text-white"
                      />
                      <input
                        type="time"
                        value={newTrainerEnd}
                        onChange={(e) => setNewTrainerEnd(e.target.value)}
                        className="w-full px-2 py-2 rounded bg-[#111111] border border-white/15 text-xs font-mono text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddTrainer}
                      className="px-4 py-2 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase rounded cursor-pointer"
                    >
                      Add Shift
                    </button>
                  </div>

                  {(settings.trainerSchedules || []).length > 0 && (
                    <div className="divide-y divide-white/10 pt-2">
                      {settings.trainerSchedules.map((tr) => (
                        <div key={tr.id} className="py-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {tr.name} ·{' '}
                              <span className="text-xs text-[#A0A0A0]">{tr.specialty}</span>
                            </p>
                            <p className="font-mono text-xs text-[#A0A0A0] tabular-nums">
                              {formatTime12h(tr.startTime)} – {formatTime12h(tr.endTime)} ·{' '}
                              {tr.isActive ? 'Active' : 'Paused'}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleToggleTrainer(tr.id)}
                              className="text-xs text-white hover:text-[#FF6B24] cursor-pointer"
                            >
                              {tr.isActive ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveTrainer(tr.id)}
                              className="text-xs text-red-400 cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Block Unavailable Dates / Holidays */}
                <div className="rounded-lg border border-white/10 bg-[#202020] p-6 space-y-5">
                  <div className="flex items-center gap-2">
                    <CalendarOff className="w-5 h-5 text-[#FF6B24]" />
                    <h3 className="font-display text-2xl font-bold uppercase">
                      Holidays &amp; Blocked Dates
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">Date</label>
                      <input
                        type="date"
                        value={blockDate}
                        onChange={(e) => setBlockDate(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs uppercase text-[#A0A0A0]">Reason</label>
                      <input
                        type="text"
                        placeholder="e.g. Public Holiday / Maintenance"
                        value={blockReason}
                        onChange={(e) => setBlockReason(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={blockFullDay}
                          onChange={(e) => setBlockFullDay(e.target.checked)}
                        />
                        <span>Full Day Closure</span>
                      </label>
                      {!blockFullDay && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={blockStart}
                            onChange={(e) => setBlockStart(e.target.value)}
                            className="w-full px-2 py-1.5 rounded bg-[#111111] border border-white/15 text-xs font-mono text-white"
                          />
                          <input
                            type="time"
                            value={blockEnd}
                            onChange={(e) => setBlockEnd(e.target.value)}
                            className="w-full px-2 py-1.5 rounded bg-[#111111] border border-white/15 text-xs font-mono text-white"
                          />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAddBlockedSlot()}
                      className="px-4 py-2.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase rounded cursor-pointer"
                    >
                      Block Date / Slot
                    </button>
                  </div>

                  {blockedSlots.length > 0 && (
                    <div className="divide-y divide-white/10 pt-2">
                      {blockedSlots.map((blk) => (
                        <div key={blk.id} className="py-3 flex items-center justify-between gap-4">
                          <div className="space-y-0.5">
                            <p className="font-mono text-sm font-semibold text-white tabular-nums">
                              {blk.blockedDate}{' '}
                              {blk.startTime && blk.endTime
                                ? `(${formatTime12h(blk.startTime)} – ${formatTime12h(blk.endTime)})`
                                : '(Full Day Closed)'}
                            </p>
                            <p className="text-xs text-[#A0A0A0]">{blk.reason}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteBlockedSlot(blk.id)}
                            className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* E. MEMBERSHIP MANAGEMENT */}
            {activeTab === 'memberships' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-3xl font-bold uppercase">Membership Plans</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPlan({
                        name: '',
                        duration: '',
                        price: '',
                        benefitsText: 'Full Gym Floor Access (5:00 AM – 11:00 PM)',
                        isActive: true,
                        sortOrder: plans.length + 1,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase rounded cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Plan</span>
                  </button>
                </div>

                {editingPlan && (
                  <div className="rounded-lg border border-[#FF6B24]/50 bg-[#202020] p-6 space-y-4">
                    <h3 className="font-display text-2xl font-bold uppercase">
                      {editingPlan.id ? 'Edit Membership Plan' : 'New Membership Plan'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <input
                        type="text"
                        placeholder="Plan Name"
                        value={editingPlan.name}
                        onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                        className="px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                      <input
                        type="text"
                        placeholder="Duration (e.g. 3 Months)"
                        value={editingPlan.duration}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, duration: e.target.value })
                        }
                        className="px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                      <input
                        type="text"
                        placeholder="Price (leave empty for Contact Us)"
                        value={editingPlan.price}
                        onChange={(e) => setEditingPlan({ ...editingPlan, price: e.target.value })}
                        className="px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                      />
                    </div>
                    <textarea
                      rows={4}
                      placeholder="Benefits (one per line)"
                      value={editingPlan.benefitsText}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, benefitsText: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPlan.isActive}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, isActive: e.target.checked })
                        }
                      />
                      <span>Active (visible to visitors)</span>
                    </label>
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setEditingPlan(null)}
                        className="px-4 py-2 bg-[#111111] border border-white/15 text-xs font-semibold uppercase rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSavePlan()}
                        className="px-5 py-2 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase rounded cursor-pointer"
                      >
                        Save Plan
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {plans.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg border border-white/10 bg-[#202020] p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs text-[#A0A0A0]">
                        <span className="font-mono text-[#FF6B24]">{p.duration}</span>
                        <span>{p.isActive ? 'Enabled' : 'Disabled'}</span>
                      </div>
                      <h3 className="font-display text-2xl font-bold uppercase">{p.name}</h3>
                      <p className="text-sm font-mono text-white">
                        {p.price ? p.price : 'Contact Us for Membership Pricing.'}
                      </p>
                      <ul className="text-xs text-[#A0A0A0] space-y-1">
                        {p.benefits.map((b) => (
                          <li key={b} className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-[#FF6B24] shrink-0" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="pt-3 border-t border-white/10 flex justify-between">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPlan({
                              id: p.id,
                              name: p.name,
                              duration: p.duration,
                              price: p.price ?? '',
                              benefitsText: p.benefits.join('\n'),
                              isActive: p.isActive,
                              sortOrder: p.sortOrder,
                            })
                          }
                          className="text-xs font-semibold text-white hover:text-[#FF6B24] cursor-pointer"
                        >
                          Edit Plan
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePlan(p.id)}
                          className="text-xs text-red-400 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* F. CUSTOMER ENQUIRIES */}
            {activeTab === 'enquiries' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 p-1 bg-[#202020] border border-white/10 rounded-lg w-fit">
                    <button
                      type="button"
                      onClick={() => setEnquiryTab('membership')}
                      className={`px-4 py-2 text-xs font-semibold rounded cursor-pointer ${
                        enquiryTab === 'membership'
                          ? 'bg-[#FF6B24] text-white'
                          : 'text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      Membership Enquiries ({membershipEnquiries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnquiryTab('contact')}
                      className={`px-4 py-2 text-xs font-semibold rounded cursor-pointer ${
                        enquiryTab === 'contact'
                          ? 'bg-[#FF6B24] text-white'
                          : 'text-[#A0A0A0] hover:text-white'
                      }`}
                    >
                      Contact Enquiries ({contactEnquiries.length})
                    </button>
                  </div>
                  <input
                    type="search"
                    value={enquirySearch}
                    onChange={(e) => setEnquirySearch(e.target.value)}
                    placeholder="Search enquiries by name, phone, email..."
                    className="px-4 py-2 rounded bg-[#202020] border border-white/15 text-sm text-white sm:w-72 focus:outline-none focus:border-[#FF6B24]"
                  />
                </div>

                {enquiryTab === 'membership' ? (
                  <div className="rounded-lg border border-white/10 bg-[#202020] overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-xs uppercase text-[#A0A0A0]">
                          <th className="py-3 px-4">Name</th>
                          <th className="py-3 px-4">Contact</th>
                          <th className="py-3 px-4">Plan</th>
                          <th className="py-3 px-4">Message</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Delete</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {filteredMembershipEnquiries.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-[#A0A0A0]">
                              No membership enquiries match your filter.
                            </td>
                          </tr>
                        ) : (
                          filteredMembershipEnquiries.map((e) => (
                            <tr key={e.id}>
                              <td className="py-3 px-4 font-medium text-white">
                                {e.customerName}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#A0A0A0] tabular-nums">
                                <a href={`tel:${e.phone}`} className="hover:text-white block">
                                  {e.phone}
                                </a>
                                <a href={`mailto:${e.email}`} className="hover:text-white block">
                                  {e.email}
                                </a>
                              </td>
                              <td className="py-3 px-4 text-xs text-[#FF6B24] font-semibold">
                                {e.planName}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#A0A0A0] max-w-xs">
                                {e.message || '—'}
                              </td>
                              <td className="py-3 px-4">
                                <select
                                  value={e.status}
                                  onChange={async (ev) => {
                                    await authFetch(`/api/admin/membership-enquiries/${e.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: ev.target.value }),
                                    });
                                    await loadAllAdminData();
                                  }}
                                  className="px-2.5 py-1.5 rounded bg-[#111111] border border-white/15 text-xs text-white"
                                >
                                  <option value="new">New</option>
                                  <option value="contacted">Contacted</option>
                                  <option value="converted">Converted</option>
                                  <option value="closed">Closed</option>
                                </select>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteEnquiry('membership', e.id)}
                                  className="p-1.5 rounded bg-[#111111] border border-white/15 text-red-400 hover:border-red-500 cursor-pointer"
                                  title="Delete enquiry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-lg border border-white/10 bg-[#202020] overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-xs uppercase text-[#A0A0A0]">
                          <th className="py-3 px-4">Name</th>
                          <th className="py-3 px-4">Contact</th>
                          <th className="py-3 px-4">Message</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Delete</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {filteredContactEnquiries.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-[#A0A0A0]">
                              No contact messages match your filter.
                            </td>
                          </tr>
                        ) : (
                          filteredContactEnquiries.map((c) => (
                            <tr key={c.id}>
                              <td className="py-3 px-4 font-medium text-white">{c.name}</td>
                              <td className="py-3 px-4 text-xs text-[#A0A0A0] tabular-nums">
                                <a href={`tel:${c.phone}`} className="hover:text-white block">
                                  {c.phone}
                                </a>
                                <a href={`mailto:${c.email}`} className="hover:text-white block">
                                  {c.email}
                                </a>
                              </td>
                              <td className="py-3 px-4 text-xs text-white/90 max-w-md">
                                {c.message}
                              </td>
                              <td className="py-3 px-4">
                                <select
                                  value={c.status}
                                  onChange={async (ev) => {
                                    await authFetch(`/api/admin/contact-enquiries/${c.id}`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: ev.target.value }),
                                    });
                                    await loadAllAdminData();
                                  }}
                                  className="px-2.5 py-1.5 rounded bg-[#111111] border border-white/15 text-xs text-white"
                                >
                                  <option value="new">New</option>
                                  <option value="resolved">Resolved</option>
                                </select>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteEnquiry('contact', c.id)}
                                  className="p-1.5 rounded bg-[#111111] border border-white/15 text-red-400 hover:border-red-500 cursor-pointer"
                                  title="Delete message"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* G. BUSINESS SETTINGS */}
            {activeTab === 'settings' && settings && (
              <div className="rounded-lg border border-white/10 bg-[#202020] p-6 space-y-5">
                <h2 className="font-display text-3xl font-bold uppercase">Business Settings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">Business Name</label>
                    <input
                      type="text"
                      value={settings.businessName}
                      onChange={(e) =>
                        setSettings({ ...settings, businessName: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">Email Address</label>
                    <input
                      type="email"
                      value={settings.email || ''}
                      onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">
                      Verified Phone Number
                    </label>
                    <input
                      type="text"
                      placeholder="Leave blank if unconfigured"
                      value={settings.phone || ''}
                      onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">
                      WhatsApp Number (with country code)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. +919876543210"
                      value={settings.whatsappNumber || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, whatsappNumber: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">Address</label>
                    <textarea
                      rows={2}
                      value={settings.address}
                      onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">Instagram URL</label>
                    <input
                      type="url"
                      value={settings.instagramUrl || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, instagramUrl: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">Facebook URL</label>
                    <input
                      type="url"
                      value={settings.facebookUrl || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, facebookUrl: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">YouTube URL</label>
                    <input
                      type="url"
                      value={settings.youtubeUrl || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, youtubeUrl: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase text-[#A0A0A0]">
                      Google Maps Listing URL
                    </label>
                    <input
                      type="url"
                      value={settings.googleMapsUrl || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, googleMapsUrl: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSettings({
                      businessName: settings.businessName,
                      address: settings.address,
                      phone: settings.phone || '',
                      whatsappNumber: settings.whatsappNumber || '',
                      email: settings.email || '',
                      instagramUrl: settings.instagramUrl || '',
                      facebookUrl: settings.facebookUrl || '',
                      youtubeUrl: settings.youtubeUrl || '',
                      googleMapsUrl: settings.googleMapsUrl || '',
                    })
                  }
                  className="px-6 py-3 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
                >
                  Save Business Settings
                </button>

                {supabaseStatus && (
                  <div className="mt-6 pt-6 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-[#FF6B24]" />
                        <h3 className="font-display text-xl font-bold uppercase">
                          Supabase Backend Sync
                        </h3>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded text-[11px] font-mono uppercase ${
                          supabaseStatus.appointmentsTableReady
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {supabaseStatus.appointmentsTableReady ? 'Ready' : 'Migration Needed'}
                      </span>
                    </div>
                    <div className="rounded bg-[#111111] border border-white/10 p-4 text-xs space-y-1.5 text-[#A0A0A0]">
                      <p>
                        Project ID:{' '}
                        <span className="font-mono text-white">{supabaseStatus.projectId}</span>
                      </p>
                      <p className="text-white/90">{supabaseStatus.message}</p>
                      {!supabaseStatus.appointmentsTableReady && (
                        <p className="text-amber-300">
                          Run <span className="font-mono">supabase/migrations/001_wild_fitness_tables.sql</span> in your Supabase Dashboard SQL Editor to create the tables and RLS insert policies.
                        </p>
                      )}
                      {!supabaseStatus.hasSecretKey && (
                        <p>
                          Optional: Add <span className="font-mono text-white">SUPABASE_SECRET_KEY</span> in Secrets if you also want Admin Confirm / Cancel / Reschedule edits synced back to Supabase.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* View Appointment Modal */}
      {viewingAppt && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-lg border border-white/15 bg-[#202020] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold uppercase">
                Booking {viewingAppt.bookingReference}
              </h3>
              <button
                type="button"
                onClick={() => setViewingAppt(null)}
                className="text-[#A0A0A0] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-[#A0A0A0]">Customer</p>
                <p className="font-semibold text-white">{viewingAppt.customerName}</p>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Status</p>
                <p className="font-semibold uppercase text-[#FF6B24]">{viewingAppt.status}</p>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Phone</p>
                <a href={`tel:${viewingAppt.phone}`} className="font-mono text-white hover:underline">
                  {viewingAppt.phone}
                </a>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Email</p>
                <a
                  href={`mailto:${viewingAppt.email}`}
                  className="text-white break-all hover:underline"
                >
                  {viewingAppt.email}
                </a>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Service</p>
                <p className="text-white">
                  {viewingAppt.serviceName || `#${viewingAppt.serviceId}`}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Date</p>
                <p className="text-white">{formatReadableDate(viewingAppt.appointmentDate)}</p>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Time (IST)</p>
                <p className="font-mono text-white">
                  {formatTime12h(viewingAppt.startTime)} – {formatTime12h(viewingAppt.endTime)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Fitness Goal</p>
                <p className="text-white">{viewingAppt.fitnessGoal}</p>
              </div>
              <div>
                <p className="text-xs text-[#A0A0A0]">Experience Level</p>
                <p className="text-white">{viewingAppt.experienceLevel}</p>
              </div>
            </div>
            {viewingAppt.message && (
              <div>
                <p className="text-xs text-[#A0A0A0]">Notes</p>
                <p className="text-sm text-white/90 mt-1">{viewingAppt.message}</p>
              </div>
            )}
            <div className="pt-3 border-t border-white/10 flex flex-wrap justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {viewingAppt.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => void updateAppointmentStatus(viewingAppt.id, 'confirmed')}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase rounded cursor-pointer"
                  >
                    Confirm
                  </button>
                )}
                {(viewingAppt.status === 'pending' || viewingAppt.status === 'confirmed') && (
                  <button
                    type="button"
                    onClick={() => void updateAppointmentStatus(viewingAppt.id, 'cancelled')}
                    className="px-3.5 py-2 bg-[#111111] border border-white/15 text-xs text-red-300 hover:border-red-400 uppercase rounded cursor-pointer"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = viewingAppt;
                  setViewingAppt(null);
                  openEditAppointment(target);
                }}
                className="px-4 py-2 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase rounded cursor-pointer"
              >
                Edit Booking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Edit Appointment Modal */}
      {editingAppt && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-xl w-full rounded-lg border border-white/15 bg-[#202020] p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold uppercase">
                Edit Booking {editingAppt.bookingReference}
              </h3>
              <button
                type="button"
                onClick={() => setEditingAppt(null)}
                className="text-[#A0A0A0] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Customer Name</label>
                <input
                  type="text"
                  value={editingAppt.customerName}
                  onChange={(e) =>
                    setEditingAppt({ ...editingAppt, customerName: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Phone</label>
                <input
                  type="text"
                  value={editingAppt.phone}
                  onChange={(e) => setEditingAppt({ ...editingAppt, phone: e.target.value })}
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Email</label>
                <input
                  type="email"
                  value={editingAppt.email}
                  onChange={(e) => setEditingAppt({ ...editingAppt, email: e.target.value })}
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Status</label>
                <select
                  value={editingAppt.status}
                  onChange={(e) =>
                    setEditingAppt({
                      ...editingAppt,
                      status: e.target.value as 'pending' | 'confirmed' | 'cancelled' | 'rejected',
                    })
                  }
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Service</label>
                <select
                  value={editingAppt.serviceId}
                  onChange={(e) =>
                    setEditingAppt({ ...editingAppt, serviceId: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.duration} min)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Appointment Date</label>
                <input
                  type="date"
                  value={editingAppt.appointmentDate}
                  onChange={(e) =>
                    setEditingAppt({ ...editingAppt, appointmentDate: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Start Time (24h IST)</label>
                <input
                  type="time"
                  value={editingAppt.startTime}
                  onChange={(e) => setEditingAppt({ ...editingAppt, startTime: e.target.value })}
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm font-mono text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Fitness Goal</label>
                <input
                  type="text"
                  value={editingAppt.fitnessGoal}
                  onChange={(e) =>
                    setEditingAppt({ ...editingAppt, fitnessGoal: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Experience Level</label>
                <select
                  value={editingAppt.experienceLevel}
                  onChange={(e) =>
                    setEditingAppt({ ...editingAppt, experienceLevel: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs uppercase text-[#A0A0A0]">Notes</label>
                <textarea
                  rows={2}
                  value={editingAppt.message}
                  onChange={(e) => setEditingAppt({ ...editingAppt, message: e.target.value })}
                  className="w-full px-3 py-2.5 rounded bg-[#111111] border border-white/15 text-sm text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingAppt(null)}
                className="px-4 py-2 bg-[#111111] border border-white/15 text-xs uppercase rounded cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingApptEdit}
                onClick={() => void handleSaveAppointmentEdit()}
                className="px-5 py-2 bg-[#FF6B24] hover:bg-[#e85d1a] text-white text-xs font-bold uppercase rounded disabled:opacity-50 cursor-pointer"
              >
                {savingApptEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Appointment Confirmation Modal */}
      {confirmDeleteAppt && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-lg border border-red-500/30 bg-[#202020] p-6 space-y-4">
            <h3 className="font-display text-2xl font-bold uppercase text-white">
              Delete Booking {confirmDeleteAppt.bookingReference}?
            </h3>
            <p className="text-sm text-[#A0A0A0]">
              This will permanently remove the appointment for{' '}
              <strong className="text-white">{confirmDeleteAppt.customerName}</strong> on{' '}
              {confirmDeleteAppt.appointmentDate}. If you only want to mark it as cancelled, use{' '}
              <span className="text-white">Cancel</span> instead.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteAppt(null)}
                className="px-4 py-2 bg-[#111111] border border-white/15 text-xs uppercase rounded cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteAppointment(confirmDeleteAppt.id)}
                className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase rounded cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
