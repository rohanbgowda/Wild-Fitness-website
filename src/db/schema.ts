import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface TrainerScheduleItem {
  id: string;
  name: string;
  specialty: string;
  days: string[];
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  role: text('role').notNull().default('member'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Training'),
  description: text('description').notNull(),
  duration: integer('duration').notNull().default(60),
  price: text('price'),
  imageUrl: text('image_url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  isBookable: boolean('is_bookable').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appointments = pgTable(
  'appointments',
  {
    id: serial('id').primaryKey(),
    bookingReference: text('booking_reference').notNull().unique(),
    customerName: text('customer_name').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    serviceId: integer('service_id')
      .references(() => services.id, { onDelete: 'restrict' })
      .notNull(),
    appointmentDate: text('appointment_date').notNull(), // YYYY-MM-DD in Asia/Kolkata
    startTime: text('start_time').notNull(), // HH:mm in Asia/Kolkata
    endTime: text('end_time').notNull(), // HH:mm in Asia/Kolkata
    fitnessGoal: text('fitness_goal').notNull(),
    experienceLevel: text('experience_level').notNull(),
    message: text('message'),
    status: text('status').notNull().default('pending'), // pending | confirmed | cancelled | rejected
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_appointments_date_time_status').on(
      table.appointmentDate,
      table.startTime,
      table.status,
    ),
    index('idx_appointments_reference').on(table.bookingReference),
  ],
);

export const membershipPlans = pgTable('membership_plans', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  duration: text('duration').notNull(),
  price: text('price'), // null renders "Contact Us for Membership Pricing."
  benefits: jsonb('benefits').$type<string[]>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const membershipEnquiries = pgTable('membership_enquiries', {
  id: serial('id').primaryKey(),
  customerName: text('customer_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  planId: integer('plan_id').references(() => membershipPlans.id, {
    onDelete: 'set null',
  }),
  planName: text('plan_name').notNull(),
  message: text('message'),
  status: text('status').notNull().default('new'), // new | contacted | converted | closed
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactEnquiries = pgTable('contact_enquiries', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'), // new | resolved
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessSettings = pgTable('business_settings', {
  id: serial('id').primaryKey(),
  businessName: text('business_name').notNull(),
  address: text('address').notNull(),
  openingTime: text('opening_time').notNull().default('05:00'),
  closingTime: text('closing_time').notNull().default('23:00'),
  timezone: text('timezone').notNull().default('Asia/Kolkata'),
  phone: text('phone').default(''),
  whatsappNumber: text('whatsapp_number').default(''),
  email: text('email').default(''),
  instagramUrl: text('instagram_url').default(''),
  facebookUrl: text('facebook_url').default(''),
  youtubeUrl: text('youtube_url').default(''),
  googleMapsUrl: text('google_maps_url').default(''),
  slotIntervalMinutes: integer('slot_interval_minutes').notNull().default(60),
  defaultDurationMinutes: integer('default_duration_minutes').notNull().default(60),
  maxCapacityPerSlot: integer('max_capacity_per_slot').notNull().default(3),
  breakStartTime: text('break_start_time').default(''),
  breakEndTime: text('break_end_time').default(''),
  trainerSchedules: jsonb('trainer_schedules')
    .$type<TrainerScheduleItem[]>()
    .notNull()
    .default([]),
  yogaEnabled: boolean('yoga_enabled').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const blockedSlots = pgTable(
  'blocked_slots',
  {
    id: serial('id').primaryKey(),
    blockedDate: text('blocked_date').notNull(), // YYYY-MM-DD
    startTime: text('start_time'), // HH:mm or null for full-day closure
    endTime: text('end_time'), // HH:mm or null for full-day closure
    reason: text('reason').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_blocked_slots_date').on(table.blockedDate)],
);

export const adminNotifications = pgTable('admin_notifications', {
  id: serial('id').primaryKey(),
  type: text('type').notNull(), // booking | membership | contact
  title: text('title').notNull(),
  message: text('message').notNull(),
  referenceId: text('reference_id'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
