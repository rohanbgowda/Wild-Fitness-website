import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, asc, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  adminNotifications,
  appointments,
  blockedSlots,
  businessSettings,
  contactEnquiries,
  membershipEnquiries,
  membershipPlans,
  services,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  computeAvailableSlots,
  generateBookingReference,
  getKolkataNow,
  sendBookingConfirmationEmail,
} from './src/lib/booking-engine.ts';
import { requireAdmin, type AuthRequest } from './src/middleware/auth.ts';
import {
  bulkSyncAppointmentsToSupabase,
  fetchSupabaseAppointments,
  getSupabaseHealthStatus,
  syncAppointmentDeleteToSupabase,
  syncAppointmentToSupabase,
  syncAppointmentUpdateToSupabase,
  syncContactEnquiryToSupabase,
  syncMembershipEnquiryToSupabase,
} from './src/lib/supabase.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timezone: 'Asia/Kolkata' });
});

// SEO: robots.txt and sitemap.xml
app.get('/robots.txt', (req, res) => {
  const baseUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`,
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = (process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const routes = ['/', '/about', '/services', '/membership', '/book', '/gallery', '/contact'];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <changefreq>weekly</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

// Public bootstrap data
app.get('/api/bootstrap', async (_req, res) => {
  try {
    await ensureSeeded();
    const [settings] = await db.select().from(businessSettings).limit(1);
    const activeServices = await db
      .select()
      .from(services)
      .where(eq(services.isActive, true))
      .orderBy(asc(services.sortOrder), asc(services.id));
    const activePlans = await db
      .select()
      .from(membershipPlans)
      .where(eq(membershipPlans.isActive, true))
      .orderBy(asc(membershipPlans.sortOrder), asc(membershipPlans.id));

    res.json({
      businessSettings: settings,
      services: activeServices,
      membershipPlans: activePlans,
      kolkataNow: getKolkataNow(),
    });
  } catch (error) {
    console.error('Failed to load bootstrap data:', error);
    res.status(500).json({ error: 'Unable to load gym information right now.' });
  }
});

// Public upcoming closed dates for date picker
app.get('/api/closed-dates', async (_req, res) => {
  try {
    await ensureSeeded();
    const kolkata = getKolkataNow();
    const rows = await db
      .select()
      .from(blockedSlots)
      .where(gte(blockedSlots.blockedDate, kolkata.dateStr));
    const fullDayBlocks = rows.filter((r) => !r.startTime || !r.endTime);
    res.json({ closedDates: fullDayBlocks });
  } catch (error) {
    console.error('Failed to load closed dates:', error);
    res.status(500).json({ error: 'Unable to check holiday calendar.' });
  }
});

// Public dynamic availability endpoint
app.get('/api/availability', async (req, res) => {
  try {
    await ensureSeeded();
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const serviceId = Number(req.query.serviceId);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
      return;
    }

    const [settings] = await db.select().from(businessSettings).limit(1);
    if (!settings) {
      res.status(500).json({ error: 'Business schedule settings are not configured.' });
      return;
    }

    let duration = settings.defaultDurationMinutes;
    if (Number.isInteger(serviceId) && serviceId > 0) {
      const [svc] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
      if (!svc || !svc.isActive || !svc.isBookable) {
        res.status(400).json({ error: 'Selected service is not currently available for booking.' });
        return;
      }
      duration = svc.duration;
    }

    const blockedRows = await db
      .select()
      .from(blockedSlots)
      .where(eq(blockedSlots.blockedDate, date));

    const existingAppointments = await db
      .select({
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        status: appointments.status,
      })
      .from(appointments)
      .where(
        and(
          eq(appointments.appointmentDate, date),
          inArray(appointments.status, ['pending', 'confirmed']),
        ),
      );

    const availability = computeAvailableSlots({
      date,
      serviceDuration: duration,
      openingTime: settings.openingTime,
      closingTime: settings.closingTime,
      slotIntervalMinutes: settings.slotIntervalMinutes,
      maxCapacityPerSlot: settings.maxCapacityPerSlot,
      breakStartTime: settings.breakStartTime,
      breakEndTime: settings.breakEndTime,
      trainerSchedules: settings.trainerSchedules,
      blockedRows,
      existingAppointments,
    });

    res.json({
      date,
      timezone: settings.timezone,
      duration,
      ...availability,
    });
  } catch (error) {
    console.error('Availability lookup failed:', error);
    res.status(500).json({ error: 'Unable to check slot availability.' });
  }
});

// Create appointment (atomic transaction + advisory lock to prevent double booking / over-capacity)
const createAppointmentSchema = z.object({
  serviceId: z.number().int().positive(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid time format'),
  customerName: z.string().trim().min(2, 'Full name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{10,18}$/, 'Enter a valid 10-digit mobile number'),
  email: z.string().trim().email('Enter a valid email address').max(150),
  fitnessGoal: z.string().trim().min(2, 'Select a fitness goal').max(100),
  experienceLevel: z.string().trim().min(2, 'Select an experience level').max(80),
  message: z.string().trim().max(500).optional().default(''),
});

app.post('/api/appointments', async (req, res) => {
  const parsed = createAppointmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please check your booking details.',
    });
    return;
  }

  const data = parsed.data;
  try {
    await ensureSeeded();

    const created = await db.transaction(async (tx) => {
      // Advisory lock keyed on appointment date to serialize concurrent slot checks
      const lockKey = Buffer.from(data.appointmentDate).reduce(
        (acc, b) => (acc * 31 + b) | 0,
        0,
      );
      await tx.execute(sql`SELECT pg_advisory_xact_lock(${lockKey})`);

      const [settings] = await tx.select().from(businessSettings).limit(1);
      if (!settings) {
        throw Object.assign(new Error('Gym settings are unavailable.'), { statusCode: 500 });
      }

      const [svc] = await tx
        .select()
        .from(services)
        .where(eq(services.id, data.serviceId))
        .limit(1);

      if (!svc || !svc.isActive || !svc.isBookable) {
        throw Object.assign(new Error('This service is not available for appointment booking.'), {
          statusCode: 400,
        });
      }

      const blockedRows = await tx
        .select()
        .from(blockedSlots)
        .where(eq(blockedSlots.blockedDate, data.appointmentDate));

      const existing = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.appointmentDate, data.appointmentDate),
            inArray(appointments.status, ['pending', 'confirmed']),
          ),
        );

      const availability = computeAvailableSlots({
        date: data.appointmentDate,
        serviceDuration: svc.duration,
        openingTime: settings.openingTime,
        closingTime: settings.closingTime,
        slotIntervalMinutes: settings.slotIntervalMinutes,
        maxCapacityPerSlot: settings.maxCapacityPerSlot,
        breakStartTime: settings.breakStartTime,
        breakEndTime: settings.breakEndTime,
        trainerSchedules: settings.trainerSchedules,
        blockedRows,
        existingAppointments: existing,
      });

      if (availability.isClosed) {
        throw Object.assign(
          new Error(availability.closureReason || 'The gym is closed on the selected date.'),
          { statusCode: 409 },
        );
      }

      const matchedSlot = availability.slots.find((s) => s.startTime === data.startTime);
      if (!matchedSlot) {
        throw Object.assign(
          new Error('Selected time slot is outside operating hours or invalid.'),
          { statusCode: 400 },
        );
      }
      if (!matchedSlot.available) {
        throw Object.assign(
          new Error(matchedSlot.reason || 'This time slot is no longer available.'),
          { statusCode: 409 },
        );
      }

      // Prevent duplicate booking for the same customer (phone or email) in this slot
      const normalizedPhone = data.phone.replace(/\D/g, '').slice(-10);
      const normalizedEmail = data.email.toLowerCase();
      const duplicate = existing.find((item) => {
        const sameCustomer =
          item.email.toLowerCase() === normalizedEmail ||
          item.phone.replace(/\D/g, '').slice(-10) === normalizedPhone;
        return sameCustomer && item.startTime === data.startTime;
      });
      if (duplicate) {
        throw Object.assign(
          new Error(
            `You already have an active booking (${duplicate.bookingReference}) for this date and time.`,
          ),
          { statusCode: 409 },
        );
      }

      const bookingReference = generateBookingReference(data.appointmentDate);

      const [inserted] = await tx
        .insert(appointments)
        .values({
          bookingReference,
          customerName: data.customerName,
          phone: data.phone,
          email: data.email,
          serviceId: svc.id,
          appointmentDate: data.appointmentDate,
          startTime: matchedSlot.startTime,
          endTime: matchedSlot.endTime,
          fitnessGoal: data.fitnessGoal,
          experienceLevel: data.experienceLevel,
          message: data.message,
          status: 'pending',
        })
        .returning();

      await tx.insert(adminNotifications).values({
        type: 'booking',
        title: `New ${svc.name} Request`,
        message: `${data.customerName} requested ${svc.name} on ${data.appointmentDate} at ${matchedSlot.startTime}.`,
        referenceId: bookingReference,
      });

      return { inserted, svc, settings };
    });

    const emailStatus = await sendBookingConfirmationEmail({
      to: created.inserted.email,
      customerName: created.inserted.customerName,
      bookingReference: created.inserted.bookingReference,
      serviceName: created.svc.name,
      appointmentDate: created.inserted.appointmentDate,
      startTime: created.inserted.startTime,
      endTime: created.inserted.endTime,
      address: created.settings.address,
    });

    const supabaseResult = await syncAppointmentToSupabase({
      bookingReference: created.inserted.bookingReference,
      customerName: created.inserted.customerName,
      phone: created.inserted.phone,
      email: created.inserted.email,
      serviceId: created.inserted.serviceId,
      serviceName: created.svc.name,
      appointmentDate: created.inserted.appointmentDate,
      startTime: created.inserted.startTime,
      endTime: created.inserted.endTime,
      fitnessGoal: created.inserted.fitnessGoal,
      experienceLevel: created.inserted.experienceLevel,
      message: created.inserted.message ?? '',
      status: created.inserted.status,
    });

    res.status(201).json({
      appointment: {
        ...created.inserted,
        serviceName: created.svc.name,
      },
      notifications: {
        onScreenConfirmed: true,
        adminNotified: true,
        emailConfigured: emailStatus.configured,
        emailSent: emailStatus.sent,
        whatsappConfigured: Boolean(created.settings.whatsappNumber?.trim()),
        whatsappNumber: created.settings.whatsappNumber?.trim() || null,
        supabaseSynced: supabaseResult.synced,
      },
    });
  } catch (error: unknown) {
    const statusCode =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number((error as { statusCode: number }).statusCode)
        : 500;
    const message =
      error instanceof Error && statusCode < 500
        ? error.message
        : 'Unable to complete your appointment booking. Please try again.';
    if (statusCode >= 500) {
      console.error('Appointment creation failed:', error);
    }
    res.status(statusCode).json({ error: message });
  }
});

// Public Membership Enquiry
const membershipEnquirySchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{10,18}$/, 'Enter a valid 10-digit phone number'),
  email: z.string().trim().email('Enter a valid email address').max(150),
  planId: z.number().int().positive().nullable().optional(),
  planName: z.string().trim().min(2, 'Select a membership plan').max(100),
  message: z.string().trim().max(500).optional().default(''),
});

app.post('/api/membership-enquiries', async (req, res) => {
  const parsed = membershipEnquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid enquiry details.' });
    return;
  }

  try {
    await ensureSeeded();
    const d = parsed.data;
    const [inserted] = await db
      .insert(membershipEnquiries)
      .values({
        customerName: d.customerName,
        phone: d.phone,
        email: d.email,
        planId: d.planId ?? null,
        planName: d.planName,
        message: d.message,
        status: 'new',
      })
      .returning();

    await db.insert(adminNotifications).values({
      type: 'membership',
      title: 'New Membership Enquiry',
      message: `${d.customerName} enquired about ${d.planName}.`,
      referenceId: String(inserted.id),
    });

    const supabaseResult = await syncMembershipEnquiryToSupabase({
      customerName: inserted.customerName,
      phone: inserted.phone,
      email: inserted.email,
      planId: inserted.planId,
      planName: inserted.planName,
      message: inserted.message ?? '',
      status: inserted.status,
    });

    res.status(201).json({ enquiry: inserted, supabaseSynced: supabaseResult.synced });
  } catch (error) {
    console.error('Membership enquiry save failed:', error);
    res.status(500).json({ error: 'Unable to submit membership enquiry right now.' });
  }
});

// Public Contact Enquiry
const contactEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{10,18}$/, 'Enter a valid phone number'),
  email: z.string().trim().email('Enter a valid email address').max(150),
  message: z.string().trim().min(5, 'Please enter a message').max(1000),
});

app.post('/api/contact-enquiries', async (req, res) => {
  const parsed = contactEnquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact details.' });
    return;
  }

  try {
    await ensureSeeded();
    const d = parsed.data;
    const [inserted] = await db
      .insert(contactEnquiries)
      .values({
        name: d.name,
        phone: d.phone,
        email: d.email,
        message: d.message,
        status: 'new',
      })
      .returning();

    await db.insert(adminNotifications).values({
      type: 'contact',
      title: 'New Contact Message',
      message: `${d.name} sent a message via Contact Us.`,
      referenceId: String(inserted.id),
    });

    const supabaseResult = await syncContactEnquiryToSupabase({
      name: inserted.name,
      phone: inserted.phone,
      email: inserted.email,
      message: inserted.message,
      status: inserted.status,
    });

    res.status(201).json({ enquiry: inserted, supabaseSynced: supabaseResult.synced });
  } catch (error) {
    console.error('Contact enquiry save failed:', error);
    res.status(500).json({ error: 'Unable to send your message right now.' });
  }
});

// ============================================================================
// PROTECTED ADMIN ROUTES (Firebase ID Token + Admin Role Verified)
// ============================================================================

app.get('/api/admin/me', requireAdmin, async (req: AuthRequest, res) => {
  res.json({ profile: req.profile });
});

app.get('/api/admin/supabase-status', requireAdmin, async (_req: AuthRequest, res) => {
  const status = await getSupabaseHealthStatus();
  res.json(status);
});

app.get('/api/admin/overview', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const kolkata = getKolkataNow();
    const allAppointments = await db.select().from(appointments);
    const allMembershipEnquiries = await db.select().from(membershipEnquiries);
    const allContactEnquiries = await db.select().from(contactEnquiries);
    const unreadNotifs = await db
      .select()
      .from(adminNotifications)
      .where(eq(adminNotifications.isRead, false));

    res.json({
      totalAppointments: allAppointments.length,
      todaysAppointments: allAppointments.filter((a) => a.appointmentDate === kolkata.dateStr)
        .length,
      pendingBookings: allAppointments.filter((a) => a.status === 'pending').length,
      confirmedBookings: allAppointments.filter((a) => a.status === 'confirmed').length,
      cancelledBookings: allAppointments.filter(
        (a) => a.status === 'cancelled' || a.status === 'rejected',
      ).length,
      totalMembershipEnquiries: allMembershipEnquiries.length,
      totalContactEnquiries: allContactEnquiries.length,
      unreadNotifications: unreadNotifs.length,
      todayDate: kolkata.dateStr,
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Unable to load dashboard metrics.' });
  }
});

// Admin Notifications
app.get('/api/admin/notifications', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(adminNotifications)
      .orderBy(desc(adminNotifications.createdAt))
      .limit(30);
    res.json({ notifications: rows });
  } catch (error) {
    console.error('Failed to load admin notifications:', error);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

app.patch('/api/admin/notifications/read', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await db.update(adminNotifications).set({ isRead: true });
    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to mark notifications read:', error);
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});

// Admin Appointments
app.get('/api/admin/appointments', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        id: appointments.id,
        bookingReference: appointments.bookingReference,
        customerName: appointments.customerName,
        phone: appointments.phone,
        email: appointments.email,
        serviceId: appointments.serviceId,
        serviceName: services.name,
        appointmentDate: appointments.appointmentDate,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        fitnessGoal: appointments.fitnessGoal,
        experienceLevel: appointments.experienceLevel,
        message: appointments.message,
        status: appointments.status,
        createdAt: appointments.createdAt,
      })
      .from(appointments)
      .leftJoin(services, eq(appointments.serviceId, services.id))
      .orderBy(desc(appointments.appointmentDate), asc(appointments.startTime));

    res.json({ appointments: rows });
  } catch (error) {
    console.error('Admin appointments fetch failed:', error);
    res.status(500).json({ error: 'Unable to load appointments.' });
  }
});

const updateAppointmentSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'rejected']).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  serviceId: z.number().int().positive().optional(),
  customerName: z.string().trim().min(2).max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{10,18}$/, 'Enter a valid 10-digit phone number')
    .optional(),
  email: z.string().trim().email('Enter a valid email address').max(150).optional(),
  fitnessGoal: z.string().trim().min(2).max(120).optional(),
  experienceLevel: z.string().trim().min(2).max(60).optional(),
  message: z.string().trim().max(500).optional(),
});

app.patch('/api/admin/appointments/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid appointment ID.' });
    return;
  }

  const parsed = updateAppointmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
    return;
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(appointments)
        .where(eq(appointments.id, id))
        .limit(1);

      if (!existing) {
        throw Object.assign(new Error('Appointment not found.'), { statusCode: 404 });
      }

      const nextDate = parsed.data.appointmentDate ?? existing.appointmentDate;
      const nextStart = parsed.data.startTime ?? existing.startTime;
      const nextStatus = parsed.data.status ?? existing.status;
      const nextServiceId = parsed.data.serviceId ?? existing.serviceId;
      const nextCustomerName = parsed.data.customerName ?? existing.customerName;
      const nextPhone = parsed.data.phone ?? existing.phone;
      const nextEmail = parsed.data.email ?? existing.email;
      const nextFitnessGoal = parsed.data.fitnessGoal ?? existing.fitnessGoal;
      const nextExperienceLevel = parsed.data.experienceLevel ?? existing.experienceLevel;
      const nextMessage = parsed.data.message ?? existing.message;

      const [svc] = await tx
        .select()
        .from(services)
        .where(eq(services.id, nextServiceId))
        .limit(1);

      if (!svc) {
        throw Object.assign(new Error('Selected service was not found.'), { statusCode: 404 });
      }

      let nextEnd = existing.endTime;

      // If rescheduling date, time, or changing service, verify slot availability and capacity
      if (
        nextDate !== existing.appointmentDate ||
        nextStart !== existing.startTime ||
        nextServiceId !== existing.serviceId
      ) {
        const [settings] = await tx.select().from(businessSettings).limit(1);
        const blockedRows = await tx
          .select()
          .from(blockedSlots)
          .where(eq(blockedSlots.blockedDate, nextDate));
        const otherAppointments = await tx
          .select()
          .from(appointments)
          .where(
            and(
              eq(appointments.appointmentDate, nextDate),
              ne(appointments.id, existing.id),
              inArray(appointments.status, ['pending', 'confirmed']),
            ),
          );

        const availability = computeAvailableSlots({
          date: nextDate,
          serviceDuration: svc?.duration ?? settings?.defaultDurationMinutes ?? 60,
          openingTime: settings?.openingTime ?? '05:00',
          closingTime: settings?.closingTime ?? '23:00',
          slotIntervalMinutes: settings?.slotIntervalMinutes ?? 60,
          maxCapacityPerSlot: settings?.maxCapacityPerSlot ?? 3,
          breakStartTime: settings?.breakStartTime,
          breakEndTime: settings?.breakEndTime,
          trainerSchedules: settings?.trainerSchedules,
          blockedRows,
          existingAppointments: otherAppointments,
        });

        if (availability.isClosed) {
          throw Object.assign(
            new Error(availability.closureReason || 'Gym is closed on that date.'),
            { statusCode: 409 },
          );
        }

        const slot = availability.slots.find((s) => s.startTime === nextStart);
        if (!slot || !slot.available) {
          throw Object.assign(
            new Error(slot?.reason || 'Target time slot is unavailable.'),
            { statusCode: 409 },
          );
        }
        nextEnd = slot.endTime;
      }

      const [updated] = await tx
        .update(appointments)
        .set({
          status: nextStatus,
          appointmentDate: nextDate,
          startTime: nextStart,
          endTime: nextEnd,
          serviceId: nextServiceId,
          customerName: nextCustomerName,
          phone: nextPhone,
          email: nextEmail,
          fitnessGoal: nextFitnessGoal,
          experienceLevel: nextExperienceLevel,
          message: nextMessage,
        })
        .where(eq(appointments.id, id))
        .returning();

      return { updated, serviceName: svc.name };
    });

    await syncAppointmentUpdateToSupabase({
      bookingReference: result.updated.bookingReference,
      customerName: result.updated.customerName,
      phone: result.updated.phone,
      email: result.updated.email,
      serviceId: result.updated.serviceId,
      serviceName: result.serviceName,
      appointmentDate: result.updated.appointmentDate,
      startTime: result.updated.startTime,
      endTime: result.updated.endTime,
      fitnessGoal: result.updated.fitnessGoal,
      experienceLevel: result.updated.experienceLevel,
      message: result.updated.message ?? '',
      status: result.updated.status,
    });

    res.json({
      appointment: {
        ...result.updated,
        serviceName: result.serviceName,
      },
    });
  } catch (error: unknown) {
    const statusCode =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number((error as { statusCode: number }).statusCode)
        : 500;
    const message =
      error instanceof Error && statusCode < 500
        ? error.message
        : 'Unable to update appointment.';
    if (statusCode >= 500) console.error('Admin appointment update failed:', error);
    res.status(statusCode).json({ error: message });
  }
});

app.delete('/api/admin/appointments/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid appointment ID.' });
    return;
  }

  try {
    const [deleted] = await db
      .delete(appointments)
      .where(eq(appointments.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }

    await syncAppointmentDeleteToSupabase(deleted.bookingReference);
    res.json({ ok: true, bookingReference: deleted.bookingReference });
  } catch (error) {
    console.error('Admin appointment delete failed:', error);
    res.status(500).json({ error: 'Unable to delete appointment.' });
  }
});

app.post('/api/admin/appointments/sync-supabase', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        bookingReference: appointments.bookingReference,
        customerName: appointments.customerName,
        phone: appointments.phone,
        email: appointments.email,
        serviceId: appointments.serviceId,
        serviceName: services.name,
        appointmentDate: appointments.appointmentDate,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        fitnessGoal: appointments.fitnessGoal,
        experienceLevel: appointments.experienceLevel,
        message: appointments.message,
        status: appointments.status,
      })
      .from(appointments)
      .leftJoin(services, eq(appointments.serviceId, services.id));

    const summary = await bulkSyncAppointmentsToSupabase(
      rows.map((r) => ({
        ...r,
        serviceName: r.serviceName || `Service #${r.serviceId}`,
        message: r.message ?? '',
      })),
    );

    res.json(summary);
  } catch (error) {
    console.error('Bulk Supabase sync failed:', error);
    res.status(500).json({ error: 'Unable to sync appointments to Supabase.' });
  }
});

app.get('/api/admin/supabase-appointments', requireAdmin, async (_req: AuthRequest, res) => {
  const result = await fetchSupabaseAppointments();
  res.json(result);
});

// Admin Services CRUD
app.get('/api/admin/services', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(services)
      .orderBy(asc(services.sortOrder), asc(services.id));
    res.json({ services: rows });
  } catch (error) {
    console.error('Admin services fetch failed:', error);
    res.status(500).json({ error: 'Unable to load services.' });
  }
});

const serviceInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(60).default('Training'),
  description: z.string().trim().min(5).max(500),
  duration: z.number().int().min(15).max(180).default(60),
  price: z.string().trim().max(50).nullable().optional(),
  imageUrl: z
    .string()
    .trim()
    .min(1)
    .refine(
      (val) =>
        val.startsWith('/src/assets/') ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        val.startsWith('data:image/'),
      'Provide a valid image URL or uploaded image.',
    ),
  isActive: z.boolean().default(true),
  isBookable: z.boolean().default(true),
  sortOrder: z.number().int().default(10),
});

app.post('/api/admin/services', requireAdmin, async (req: AuthRequest, res) => {
  const parsed = serviceInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service payload.' });
    return;
  }

  try {
    const [created] = await db.insert(services).values(parsed.data).returning();
    res.status(201).json({ service: created });
  } catch (error) {
    console.error('Create service failed:', error);
    res.status(500).json({ error: 'Unable to create service.' });
  }
});

app.patch('/api/admin/services/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid service ID.' });
    return;
  }
  const parsed = serviceInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service payload.' });
    return;
  }

  try {
    const [updated] = await db
      .update(services)
      .set(parsed.data)
      .where(eq(services.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    res.json({ service: updated });
  } catch (error) {
    console.error('Update service failed:', error);
    res.status(500).json({ error: 'Unable to update service.' });
  }
});

app.delete('/api/admin/services/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid service ID.' });
    return;
  }
  try {
    const linked = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(eq(appointments.serviceId, id))
      .limit(1);
    if (linked.length > 0) {
      res.status(409).json({
        error: 'Cannot delete a service with existing appointments. Disable it instead.',
      });
      return;
    }
    await db.delete(services).where(eq(services.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete service failed:', error);
    res.status(500).json({ error: 'Unable to delete service.' });
  }
});

// Admin Schedule / Blocked Slots
app.get('/api/admin/blocked-slots', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(blockedSlots)
      .orderBy(asc(blockedSlots.blockedDate), asc(blockedSlots.startTime));
    res.json({ blockedSlots: rows });
  } catch (error) {
    console.error('Fetch blocked slots failed:', error);
    res.status(500).json({ error: 'Unable to load blocked dates.' });
  }
});

const blockedSlotSchema = z.object({
  blockedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  reason: z.string().trim().min(2).max(150),
});

app.post('/api/admin/blocked-slots', requireAdmin, async (req: AuthRequest, res) => {
  const parsed = blockedSlotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid blocked slot.' });
    return;
  }
  try {
    const [created] = await db
      .insert(blockedSlots)
      .values({
        blockedDate: parsed.data.blockedDate,
        startTime: parsed.data.startTime || null,
        endTime: parsed.data.endTime || null,
        reason: parsed.data.reason,
      })
      .returning();
    res.status(201).json({ blockedSlot: created });
  } catch (error) {
    console.error('Create blocked slot failed:', error);
    res.status(500).json({ error: 'Unable to block date/slot.' });
  }
});

app.delete('/api/admin/blocked-slots/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid blocked slot ID.' });
    return;
  }
  try {
    await db.delete(blockedSlots).where(eq(blockedSlots.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete blocked slot failed:', error);
    res.status(500).json({ error: 'Unable to remove blocked slot.' });
  }
});

// Admin Memberships CRUD
app.get('/api/admin/memberships', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const rows = await db
      .select()
      .from(membershipPlans)
      .orderBy(asc(membershipPlans.sortOrder), asc(membershipPlans.id));
    res.json({ plans: rows });
  } catch (error) {
    console.error('Fetch memberships failed:', error);
    res.status(500).json({ error: 'Unable to load membership plans.' });
  }
});

const membershipPlanSchema = z.object({
  name: z.string().trim().min(2).max(100),
  duration: z.string().trim().min(2).max(60),
  price: z.string().trim().max(50).nullable().optional(),
  benefits: z.array(z.string().trim().min(1).max(160)).default([]),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(10),
});

app.post('/api/admin/memberships', requireAdmin, async (req: AuthRequest, res) => {
  const parsed = membershipPlanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid membership plan.' });
    return;
  }
  try {
    const [created] = await db
      .insert(membershipPlans)
      .values({
        ...parsed.data,
        price: parsed.data.price ? parsed.data.price : null,
      })
      .returning();
    res.status(201).json({ plan: created });
  } catch (error) {
    console.error('Create membership plan failed:', error);
    res.status(500).json({ error: 'Unable to create membership plan.' });
  }
});

app.patch('/api/admin/memberships/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid plan ID.' });
    return;
  }
  const parsed = membershipPlanSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid plan update.' });
    return;
  }
  try {
    const payload = {
      ...parsed.data,
      ...(parsed.data.price !== undefined
        ? { price: parsed.data.price && parsed.data.price.trim() !== '' ? parsed.data.price : null }
        : {}),
    };
    const [updated] = await db
      .update(membershipPlans)
      .set(payload)
      .where(eq(membershipPlans.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Membership plan not found.' });
      return;
    }
    res.json({ plan: updated });
  } catch (error) {
    console.error('Update membership plan failed:', error);
    res.status(500).json({ error: 'Unable to update membership plan.' });
  }
});

app.delete('/api/admin/memberships/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid plan ID.' });
    return;
  }
  try {
    await db.delete(membershipPlans).where(eq(membershipPlans.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete membership plan failed:', error);
    res.status(500).json({ error: 'Unable to delete membership plan.' });
  }
});

// Admin Customer Enquiries (Membership + Contact)
app.get('/api/admin/enquiries', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const membership = await db
      .select()
      .from(membershipEnquiries)
      .orderBy(desc(membershipEnquiries.createdAt));
    const contact = await db
      .select()
      .from(contactEnquiries)
      .orderBy(desc(contactEnquiries.createdAt));
    res.json({ membershipEnquiries: membership, contactEnquiries: contact });
  } catch (error) {
    console.error('Fetch enquiries failed:', error);
    res.status(500).json({ error: 'Unable to load customer enquiries.' });
  }
});

app.patch('/api/admin/membership-enquiries/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const statusParsed = z.enum(['new', 'contacted', 'converted', 'closed']).safeParse(req.body?.status);
  if (!Number.isInteger(id) || id <= 0 || !statusParsed.success) {
    res.status(400).json({ error: 'Invalid enquiry status update.' });
    return;
  }
  try {
    const [updated] = await db
      .update(membershipEnquiries)
      .set({ status: statusParsed.data })
      .where(eq(membershipEnquiries.id, id))
      .returning();
    res.json({ enquiry: updated });
  } catch (error) {
    console.error('Update membership enquiry failed:', error);
    res.status(500).json({ error: 'Unable to update enquiry.' });
  }
});

app.patch('/api/admin/contact-enquiries/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const statusParsed = z.enum(['new', 'resolved']).safeParse(req.body?.status);
  if (!Number.isInteger(id) || id <= 0 || !statusParsed.success) {
    res.status(400).json({ error: 'Invalid contact enquiry status update.' });
    return;
  }
  try {
    const [updated] = await db
      .update(contactEnquiries)
      .set({ status: statusParsed.data })
      .where(eq(contactEnquiries.id, id))
      .returning();
    res.json({ enquiry: updated });
  } catch (error) {
    console.error('Update contact enquiry failed:', error);
    res.status(500).json({ error: 'Unable to update contact enquiry.' });
  }
});

app.delete('/api/admin/membership-enquiries/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid enquiry ID.' });
    return;
  }
  try {
    await db.delete(membershipEnquiries).where(eq(membershipEnquiries.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete membership enquiry failed:', error);
    res.status(500).json({ error: 'Unable to delete membership enquiry.' });
  }
});

app.delete('/api/admin/contact-enquiries/:id', requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid contact enquiry ID.' });
    return;
  }
  try {
    await db.delete(contactEnquiries).where(eq(contactEnquiries.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete contact enquiry failed:', error);
    res.status(500).json({ error: 'Unable to delete contact enquiry.' });
  }
});

// Admin Business Settings & Schedule Settings
app.get('/api/admin/settings', requireAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const [settings] = await db.select().from(businessSettings).limit(1);
    res.json({ settings });
  } catch (error) {
    console.error('Fetch admin settings failed:', error);
    res.status(500).json({ error: 'Unable to load business settings.' });
  }
});

const trainerSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  specialty: z.string().trim().max(80).default('Personal Training'),
  days: z.array(z.string()).default([]),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  isActive: z.boolean().default(true),
});

const updateSettingsSchema = z.object({
  businessName: z.string().trim().min(2).max(120).optional(),
  address: z.string().trim().min(5).max(400).optional(),
  openingTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  closingTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  phone: z.string().trim().max(30).optional(),
  whatsappNumber: z.string().trim().max(30).optional(),
  email: z.string().trim().max(150).optional(),
  instagramUrl: z.string().trim().max(250).optional(),
  facebookUrl: z.string().trim().max(250).optional(),
  youtubeUrl: z.string().trim().max(250).optional(),
  googleMapsUrl: z.string().trim().max(400).optional(),
  slotIntervalMinutes: z.number().int().min(15).max(180).optional(),
  defaultDurationMinutes: z.number().int().min(15).max(180).optional(),
  maxCapacityPerSlot: z.number().int().min(1).max(20).optional(),
  breakStartTime: z.string().max(10).optional(),
  breakEndTime: z.string().max(10).optional(),
  trainerSchedules: z.array(trainerSchema).optional(),
  yogaEnabled: z.boolean().optional(),
});

app.patch('/api/admin/settings', requireAdmin, async (req: AuthRequest, res) => {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings payload.' });
    return;
  }

  try {
    await ensureSeeded();
    const [existing] = await db.select().from(businessSettings).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Settings record not found.' });
      return;
    }

    const [updated] = await db
      .update(businessSettings)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(businessSettings.id, existing.id))
      .returning();

    // Sync Yoga service visibility if yogaEnabled toggled
    if (typeof parsed.data.yogaEnabled === 'boolean') {
      await db
        .update(services)
        .set({ isActive: parsed.data.yogaEnabled })
        .where(eq(services.category, 'Yoga'));
    }

    res.json({ settings: updated });
  } catch (error) {
    console.error('Update settings failed:', error);
    res.status(500).json({ error: 'Unable to save settings.' });
  }
});

async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('WILD FITNESS server listening on http://0.0.0.0:3000');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
