import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import supabaseConfig from '../../supabase-config.json' with { type: 'json' };

const supabaseUrl = process.env['SUPABASE_URL'] || supabaseConfig.url;
const supabasePublishableKey =
  process.env['SUPABASE_PUBLISHABLE_KEY'] || supabaseConfig.publishableKey;
const supabaseSecretKey = process.env['SUPABASE_SECRET_KEY'] || '';

// Public client (uses publishable key for RLS-safe public inserts)
export const supabasePublic: SupabaseClient | null =
  supabaseUrl && supabasePublishableKey
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

// Privileged server client when SUPABASE_SECRET_KEY is configured
export const supabaseAdmin: SupabaseClient | null =
  supabaseUrl && supabaseSecretKey
    ? createClient(supabaseUrl, supabaseSecretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export interface SupabaseSyncResult {
  configured: boolean;
  synced: boolean;
  error?: string;
}

export async function syncAppointmentToSupabase(payload: {
  bookingReference: string;
  customerName: string;
  phone: string;
  email: string;
  serviceId: number;
  serviceName: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  fitnessGoal: string;
  experienceLevel: string;
  message: string;
  status: string;
}): Promise<SupabaseSyncResult> {
  const client = supabaseAdmin || supabasePublic;
  if (!client) {
    return { configured: false, synced: false };
  }

  try {
    const { error } = await client.from('appointments').insert({
      booking_reference: payload.bookingReference,
      customer_name: payload.customerName,
      phone: payload.phone,
      email: payload.email,
      service_id: payload.serviceId,
      service_name: payload.serviceName,
      appointment_date: payload.appointmentDate,
      start_time: payload.startTime,
      end_time: payload.endTime,
      fitness_goal: payload.fitnessGoal,
      experience_level: payload.experienceLevel,
      message: payload.message || '',
      status: payload.status,
    });

    if (error) {
      console.error('Supabase appointment sync error:', error.code, error.message);
      return { configured: true, synced: false, error: error.message };
    }
    return { configured: true, synced: true };
  } catch (err) {
    console.error('Supabase appointment sync exception:', err);
    return { configured: true, synced: false, error: 'Supabase request failed.' };
  }
}

export async function syncAppointmentUpdateToSupabase(payload: {
  bookingReference: string;
  customerName?: string;
  phone?: string;
  email?: string;
  serviceId?: number;
  serviceName?: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  fitnessGoal?: string;
  experienceLevel?: string;
  message?: string;
  status: string;
}): Promise<SupabaseSyncResult> {
  if (!supabaseAdmin) {
    return {
      configured: Boolean(supabasePublic),
      synced: false,
      error: 'SUPABASE_SECRET_KEY not set for server-side updates.',
    };
  }

  try {
    const updatePatch: Record<string, unknown> = {
      status: payload.status,
      appointment_date: payload.appointmentDate,
      start_time: payload.startTime,
      end_time: payload.endTime,
    };
    if (payload.customerName !== undefined) updatePatch['customer_name'] = payload.customerName;
    if (payload.phone !== undefined) updatePatch['phone'] = payload.phone;
    if (payload.email !== undefined) updatePatch['email'] = payload.email;
    if (payload.serviceId !== undefined) updatePatch['service_id'] = payload.serviceId;
    if (payload.serviceName !== undefined) updatePatch['service_name'] = payload.serviceName;
    if (payload.fitnessGoal !== undefined) updatePatch['fitness_goal'] = payload.fitnessGoal;
    if (payload.experienceLevel !== undefined) updatePatch['experience_level'] = payload.experienceLevel;
    if (payload.message !== undefined) updatePatch['message'] = payload.message;

    const { error } = await supabaseAdmin
      .from('appointments')
      .update(updatePatch)
      .eq('booking_reference', payload.bookingReference);

    if (error) {
      console.error('Supabase appointment update error:', error.code, error.message);
      return { configured: true, synced: false, error: error.message };
    }
    return { configured: true, synced: true };
  } catch (err) {
    console.error('Supabase appointment update exception:', err);
    return { configured: true, synced: false, error: 'Supabase update failed.' };
  }
}

export async function syncAppointmentDeleteToSupabase(
  bookingReference: string,
): Promise<SupabaseSyncResult> {
  if (!supabaseAdmin) {
    return {
      configured: Boolean(supabasePublic),
      synced: false,
      error: 'SUPABASE_SECRET_KEY not set for server-side deletions.',
    };
  }

  try {
    const { error } = await supabaseAdmin
      .from('appointments')
      .delete()
      .eq('booking_reference', bookingReference);

    if (error) {
      console.error('Supabase appointment delete error:', error.code, error.message);
      return { configured: true, synced: false, error: error.message };
    }
    return { configured: true, synced: true };
  } catch (err) {
    console.error('Supabase appointment delete exception:', err);
    return { configured: true, synced: false, error: 'Supabase delete failed.' };
  }
}

export async function bulkSyncAppointmentsToSupabase(
  rows: Array<{
    bookingReference: string;
    customerName: string;
    phone: string;
    email: string;
    serviceId: number;
    serviceName: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    fitnessGoal: string;
    experienceLevel: string;
    message: string;
    status: string;
  }>,
): Promise<{ syncedCount: number; skippedCount: number; error?: string }> {
  if (rows.length === 0) {
    return { syncedCount: 0, skippedCount: 0 };
  }

  const mapped = rows.map((r) => ({
    booking_reference: r.bookingReference,
    customer_name: r.customerName,
    phone: r.phone,
    email: r.email,
    service_id: r.serviceId,
    service_name: r.serviceName,
    appointment_date: r.appointmentDate,
    start_time: r.startTime,
    end_time: r.endTime,
    fitness_goal: r.fitnessGoal,
    experience_level: r.experienceLevel,
    message: r.message || '',
    status: r.status,
  }));

  if (supabaseAdmin) {
    const { error } = await supabaseAdmin
      .from('appointments')
      .upsert(mapped, { onConflict: 'booking_reference' });
    if (error) {
      return { syncedCount: 0, skippedCount: rows.length, error: error.message };
    }
    return { syncedCount: rows.length, skippedCount: 0 };
  }

  if (!supabasePublic) {
    return { syncedCount: 0, skippedCount: rows.length, error: 'Supabase not configured.' };
  }

  let syncedCount = 0;
  let skippedCount = 0;
  let lastError: string | undefined;

  for (const row of mapped) {
    const { error } = await supabasePublic.from('appointments').insert(row);
    if (!error) {
      syncedCount += 1;
    } else if (error.code === '23505') {
      // Already exists in Supabase
      skippedCount += 1;
    } else {
      skippedCount += 1;
      lastError = error.message;
    }
  }

  return { syncedCount, skippedCount, error: lastError };
}

export async function fetchSupabaseAppointments(): Promise<{
  available: boolean;
  records: Array<Record<string, unknown>>;
  error?: string;
}> {
  if (!supabaseAdmin) {
    return {
      available: false,
      records: [],
      error: 'Add SUPABASE_SECRET_KEY in Secrets to query Supabase rows directly.',
    };
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('appointments')
      .select('*')
      .order('appointment_date', { ascending: false })
      .order('start_time', { ascending: true });

    if (error) {
      return { available: false, records: [], error: error.message };
    }
    return { available: true, records: data ?? [] };
  } catch {
    return { available: false, records: [], error: 'Failed to fetch Supabase records.' };
  }
}

export async function syncMembershipEnquiryToSupabase(payload: {
  customerName: string;
  phone: string;
  email: string;
  planId: number | null;
  planName: string;
  message: string;
  status: string;
}): Promise<SupabaseSyncResult> {
  const client = supabaseAdmin || supabasePublic;
  if (!client) {
    return { configured: false, synced: false };
  }

  try {
    const { error } = await client.from('membership_enquiries').insert({
      customer_name: payload.customerName,
      phone: payload.phone,
      email: payload.email,
      plan_id: payload.planId,
      plan_name: payload.planName,
      message: payload.message || '',
      status: payload.status,
    });

    if (error) {
      console.error('Supabase membership enquiry sync error:', error.code, error.message);
      return { configured: true, synced: false, error: error.message };
    }
    return { configured: true, synced: true };
  } catch (err) {
    console.error('Supabase membership enquiry sync exception:', err);
    return { configured: true, synced: false, error: 'Supabase request failed.' };
  }
}

export async function syncContactEnquiryToSupabase(payload: {
  name: string;
  phone: string;
  email: string;
  message: string;
  status: string;
}): Promise<SupabaseSyncResult> {
  const client = supabaseAdmin || supabasePublic;
  if (!client) {
    return { configured: false, synced: false };
  }

  try {
    const { error } = await client.from('contact_enquiries').insert({
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      message: payload.message,
      status: payload.status,
    });

    if (error) {
      console.error('Supabase contact enquiry sync error:', error.code, error.message);
      return { configured: true, synced: false, error: error.message };
    }
    return { configured: true, synced: true };
  } catch (err) {
    console.error('Supabase contact enquiry sync exception:', err);
    return { configured: true, synced: false, error: 'Supabase request failed.' };
  }
}

export async function getSupabaseHealthStatus(): Promise<{
  projectId: string;
  url: string;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  appointmentsTableReady: boolean;
  message: string;
}> {
  const base = {
    projectId: supabaseConfig.projectId,
    url: supabaseUrl,
    hasPublishableKey: Boolean(supabasePublishableKey),
    hasSecretKey: Boolean(supabaseSecretKey),
  };

  const client = supabaseAdmin || supabasePublic;
  if (!client) {
    return {
      ...base,
      appointmentsTableReady: false,
      message: 'Supabase client is not configured.',
    };
  }

  try {
    // HEAD request checks whether table exists in PostgREST schema cache
    const { error } = await client
      .from('appointments')
      .select('id', { count: 'exact', head: true });

    if (error && error.code === 'PGRST205') {
      return {
        ...base,
        appointmentsTableReady: false,
        message:
          'Connected to Supabase project, but tables are not created yet. Run supabase/migrations/001_wild_fitness_tables.sql in your Supabase SQL Editor.',
      };
    }

    if (error) {
      return {
        ...base,
        appointmentsTableReady: true,
        message: `Connected to Supabase project (${error.message}).`,
      };
    }

    return {
      ...base,
      appointmentsTableReady: true,
      message: 'Connected and ready: appointments table verified.',
    };
  } catch {
    return {
      ...base,
      appointmentsTableReady: false,
      message: 'Unable to reach Supabase right now.',
    };
  }
}
