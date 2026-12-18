export type PageRoute =
  | '/'
  | '/about'
  | '/services'
  | '/membership'
  | '/book'
  | '/gallery'
  | '/contact'
  | '/admin';

export interface TrainerScheduleItem {
  id: string;
  name: string;
  specialty: string;
  days: string[];
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface BusinessSettings {
  id: number;
  businessName: string;
  address: string;
  openingTime: string;
  closingTime: string;
  timezone: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  googleMapsUrl: string;
  slotIntervalMinutes: number;
  defaultDurationMinutes: number;
  maxCapacityPerSlot: number;
  breakStartTime: string;
  breakEndTime: string;
  trainerSchedules: TrainerScheduleItem[];
  yogaEnabled: boolean;
}

export interface ServiceItem {
  id: number;
  name: string;
  category: string;
  description: string;
  duration: number;
  price: string | null;
  imageUrl: string;
  isActive: boolean;
  isBookable: boolean;
  sortOrder: number;
}

export interface MembershipPlan {
  id: number;
  name: string;
  duration: string;
  price: string | null;
  benefits: string[];
  isActive: boolean;
  sortOrder: number;
}

export interface SlotCandidate {
  startTime: string;
  endTime: string;
  label: string;
  available: boolean;
  remainingCapacity: number;
  maxCapacity: number;
  reason?: string;
}

export interface AvailabilityResponse {
  date: string;
  timezone: string;
  duration: number;
  isClosed: boolean;
  closureReason: string | null;
  slots: SlotCandidate[];
}

export interface AppointmentRecord {
  id: number;
  bookingReference: string;
  customerName: string;
  phone: string;
  email: string;
  serviceId: number;
  serviceName?: string | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  fitnessGoal: string;
  experienceLevel: string;
  message: string | null;
  status: 'pending' | 'confirmed' | 'cancelled' | 'rejected';
  createdAt: string;
}

export interface MembershipEnquiryRecord {
  id: number;
  customerName: string;
  phone: string;
  email: string;
  planId: number | null;
  planName: string;
  message: string | null;
  status: 'new' | 'contacted' | 'converted' | 'closed';
  createdAt: string;
}

export interface ContactEnquiryRecord {
  id: number;
  name: string;
  phone: string;
  email: string;
  message: string;
  status: 'new' | 'resolved';
  createdAt: string;
}

export interface AdminNotificationRecord {
  id: number;
  type: 'booking' | 'membership' | 'contact';
  title: string;
  message: string;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface BlockedSlotRecord {
  id: number;
  blockedDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string;
}

export interface BootstrapData {
  businessSettings: BusinessSettings;
  services: ServiceItem[];
  membershipPlans: MembershipPlan[];
  kolkataNow: {
    dateStr: string;
    timeStr: string;
    minutesSinceMidnight: number;
    dayName: string;
  };
}
