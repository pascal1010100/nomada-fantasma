import { spawn, execFileSync, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { randomUUID } from 'node:crypto';

type SupabaseEnv = {
  API_URL: string;
  ANON_KEY: string;
  SERVICE_ROLE_KEY: string;
};

type ShuttleRoute = {
  id: string;
  agency_id: string | null;
  origin: string;
  destination: string;
  type: 'shared' | 'private';
  schedule: string[] | null;
  price: number | null;
};

type Tour = {
  id: string;
  title: string;
  start_times: string[];
  price_min: number;
};

type ApiResponse = {
  success?: boolean;
  bookingId?: string;
  reservation?: {
    id?: string;
  };
};

const E2E_PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://127.0.0.1:${E2E_PORT}`;
const KEEP_RECORDS = process.env.E2E_KEEP_RECORDS === '1';
const REQUEST_TIMEOUT_MS = 20_000;
const SERVER_START_TIMEOUT_MS = 60_000;

function parseEnvOutput(output: string): Record<string, string> {
  return Object.fromEntries(
    output
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const separatorIndex = line.indexOf('=');
        const key = line.slice(0, separatorIndex);
        let value = line.slice(separatorIndex + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        return [key, value];
      })
  );
}

function getSupabaseEnv(): SupabaseEnv {
  const explicitEnv = {
    API_URL: process.env.E2E_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    ANON_KEY: process.env.E2E_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SERVICE_ROLE_KEY: process.env.E2E_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  if (explicitEnv.API_URL && explicitEnv.ANON_KEY && explicitEnv.SERVICE_ROLE_KEY) {
    return explicitEnv as SupabaseEnv;
  }

  try {
    const output = execFileSync('supabase', ['status', '-o', 'env'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const supabaseEnv = parseEnvOutput(output);
    if (supabaseEnv.API_URL && supabaseEnv.ANON_KEY && supabaseEnv.SERVICE_ROLE_KEY) {
      return supabaseEnv as SupabaseEnv;
    }
  } catch (error) {
    throw new Error(
      `Could not read Supabase local status. Start Supabase with "supabase start" or provide E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY, and E2E_SUPABASE_SERVICE_ROLE_KEY. ${String(error)}`
    );
  }

  throw new Error('Supabase local status did not include API_URL, ANON_KEY, and SERVICE_ROLE_KEY.');
}

function assertLocalUrl(url: string, label: string): void {
  const parsed = new URL(url);
  const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
  if (!localHosts.has(parsed.hostname)) {
    throw new Error(`${label} must be local for this payment E2E test; remote execution is forbidden.`);
  }
}

function startServer(supabaseEnv: SupabaseEnv): ChildProcessWithoutNullStreams | null {
  if (process.env.E2E_USE_EXISTING_SERVER === '1') throw new Error('Payment E2E requires its own server with isolated database and email configuration.');

  const child = spawn(
    'pnpm',
    ['exec', 'next', 'dev', '--turbopack', '--hostname', '127.0.0.1', '--port', String(E2E_PORT)],
    {
      env: {
        ...process.env,
        NEXT_PUBLIC_SUPABASE_URL: supabaseEnv.API_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseEnv.ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY: supabaseEnv.SERVICE_ROLE_KEY,
        RATE_LIMIT_STORE: 'supabase',
        RESEND_API_KEY: '',
        VERCEL_ENV: '',
        ADMIN_EMAIL: 'e2e-ops@example.com',
        INTERNAL_ADMIN_EMAILS: '',
        DEFAULT_AGENCY_EMAIL: 'e2e-agency@example.com',
        NEXT_PUBLIC_SITE_URL: BASE_URL,
      },
    }
  );

  const logs: string[] = [];
  const collectLog = (chunk: Buffer) => {
    logs.push(chunk.toString());
    if (logs.length > 40) logs.shift();
  };
  child.stdout.on('data', collectLog);
  child.stderr.on('data', collectLog);
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(logs.join(''));
    }
  });

  return child;
}

async function stopServer(child: ChildProcessWithoutNullStreams | null): Promise<void> {
  if (!child || child.killed) return;
  child.kill('SIGINT');
  await new Promise<void>((resolve) => {
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      resolve();
    }, 5_000);
    child.once('exit', () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

async function waitForServer(): Promise<void> {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  let lastError: unknown = null;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE_URL}/es`, { signal: AbortSignal.timeout(5_000) });
      if (response.status < 500) return;
      lastError = `${response.status} ${response.statusText}`;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  throw new Error(`Next server did not become ready at ${BASE_URL}. Last error: ${String(lastError)}`);
}

async function postJson(path: string, body: unknown, ip: string): Promise<{ status: number; json: ApiResponse | null }> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'accept-language': 'es',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json };
}

function futureDate(): string {
  return new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function main() {
  const supabaseEnv = getSupabaseEnv();
  assertLocalUrl(BASE_URL, 'E2E_BASE_URL');
  assertLocalUrl(supabaseEnv.API_URL, 'E2E_SUPABASE_URL');

  const supabase = createClient(supabaseEnv.API_URL, supabaseEnv.SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  const server = startServer(supabaseEnv);
  const createdIds: { shuttle?: string; tour?: string; privateShuttle?: string; agency?: string; tourFixture?: string; authUser?: string; adminEmail?: string; routeFixtures?: string[] } = {};
  const testIp = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;

  try {
    await waitForServer();

    // Dedicated fixtures: no dependency on historical seed/catalog data.
    const runId = Date.now();
    const travelDate = futureDate();
    const suffix = randomUUID().slice(0, 8);
    const agencyId = randomUUID();
    const adminEmail = `e2e-${suffix}@example.com`;
    const password = randomUUID() + 'A!9';
    const origin = `E2E Origin ${suffix}`;
    const destination = `E2E Destination ${suffix}`;
    const route: ShuttleRoute = { id: `e2e-shuttle-${suffix}`, agency_id: agencyId, origin, destination, price: 425, type: 'shared', schedule: ['09:00'] };
    const tour: Tour = { id: randomUUID(), title: 'E2E Test Tour', start_times: ['10:00'], price_min: 350 };

    const agency = await supabase.from('agencies').insert({ id: agencyId, slug: `e2e-${suffix}`, name: 'E2E Agency', email: 'e2e-agency@example.com', is_active: true });
    if (agency.error) throw agency.error;
    createdIds.agency = agencyId;

    const routeIds = [route.id, randomUUID()];
    const routes = await supabase.from('shuttle_routes').insert([
      { ...route, duration: '2h' },
      { ...route, id: routeIds[1], price: 350, schedule: ['07:00'], duration: '2h' },
    ]);
    if (routes.error) throw routes.error;
    createdIds.routeFixtures = routeIds;

    const tourFixture = await supabase.from('tours').insert({
      ...tour, slug: `e2e-${suffix}`, pueblo_slug: 'san-pedro-la-laguna', agency_id: agencyId,
      is_active: true, min_guests: 1, max_guests: 5, currency: 'GTQ', price: tour.price_min,
      available_days: ['Todos los días'],
    });
    if (tourFixture.error) throw tourFixture.error;
    createdIds.tourFixture = tour.id;

    // Exercise the real cookie-based reception authorization, never bypass it.
    const userResult = await supabase.auth.admin.createUser({ email: adminEmail, password, email_confirm: true });
    if (userResult.error || !userResult.data.user) throw userResult.error ?? new Error('Could not create test admin');
    createdIds.authUser = userResult.data.user.id;
    const profile = await supabase.from('internal_admin_users').insert({ email: adminEmail, role: 'ops', is_active: true, display_name: 'E2E Reception' });
    if (profile.error) throw profile.error;
    createdIds.adminEmail = adminEmail;

    const cookieJar = new Map<string, string>();
    const client = createServerClient(supabaseEnv.API_URL, supabaseEnv.ANON_KEY, {
      cookies: {
        getAll: () => [...cookieJar].map(([name, value]) => ({ name, value })),
        setAll: (values) => { for (const { name, value } of values) cookieJar.set(name, value); },
      },
    });
    const login = await client.auth.signInWithPassword({ email: adminEmail, password });
    if (login.error || !login.data.session || cookieJar.size === 0) throw login.error ?? new Error('Could not sign in as test reception.');
    const cookie = [...cookieJar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join('; ');
    async function adminRequest(path: string, body: unknown, expected: number, method = 'PATCH', authenticated = true) {
      const response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...(authenticated ? { cookie } : {}) },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.status !== expected) {
        throw new Error(`${path}: expected ${expected}, got ${response.status}: ${await response.text()}`);
      }
    }
    const statusPath = '/api/internal/requests/status';
    const paymentPath = '/api/internal/requests/payment';
    const emailPath = '/api/internal/requests/send-email';

    const ambiguous = await postJson('/api/shuttles/reserve', {
      customerName: 'E2E Ambiguous', customerEmail: 'ambiguous@example.com', customerWhatsapp: '50255550000',
      routeOrigin: origin, routeDestination: destination, date: travelDate, time: '09:00', passengers: 2,
      pickupLocation: 'Hotel E2E San Pedro', type: 'shared',
    }, testIp);
    if (ambiguous.status !== 400) throw new Error(`Ambiguous shared route accepted: ${ambiguous.status}`);
    console.log('PASS: legacy ambiguous route rejected');
    const shuttleResponse = await postJson(
      '/api/shuttles/reserve',
      {
        customerName: `E2E Shuttle ${runId}`,
        customerEmail: `e2e-shuttle-${runId}@booking-test.invalid`,
        customerWhatsapp: '50255550002',
        routeId: route.id,
        routeOrigin: route.origin,
        routeDestination: route.destination,
        date: travelDate,
        time: route.schedule?.[0] ?? '09:00',
        passengers: 2,
        pickupLocation: 'Hotel E2E San Pedro',
        type: route.type,
      },
      testIp
    );

    if (shuttleResponse.status !== 200 || !shuttleResponse.json?.success || !shuttleResponse.json?.bookingId) {
      throw new Error(`Shuttle request failed: ${shuttleResponse.status} ${JSON.stringify(shuttleResponse.json)}`);
    }
    createdIds.shuttle = shuttleResponse.json.bookingId;

    const tourResponse = await postJson(
      '/api/reservations',
      {
        name: `E2E Tour ${runId}`,
        email: `e2e-tour-${runId}@booking-test.invalid`,
        phone: '50255550001',
        date: travelDate,
        time: tour.start_times?.[0] ?? '10:00',
        guests: 2,
        type: 'tour',
        tourId: tour.id,
        totalPrice: 1, // Malicious client total; database must retain catalog price.
        notes: 'Automated local E2E test',
      },
      testIp
    );

    if (tourResponse.status !== 201 || !tourResponse.json?.success || !tourResponse.json?.reservation?.id) {
      throw new Error(`Tour request failed: ${tourResponse.status} ${JSON.stringify(tourResponse.json)}`);
    }
    createdIds.tour = tourResponse.json.reservation.id;

    const [shuttleResult, tourResult, notificationResult, jobResult, bucketResult] = await Promise.all([
      supabase
        .from('shuttle_bookings')
        .select('id, route_id, agency_id, price, status, email_delivery_status, email_attempts, admin_notes')
        .eq('id', createdIds.shuttle)
        .single(),
      supabase
        .from('reservations')
        .select('id, tour_id, total_price, status, email_delivery_status, email_attempts, admin_notes')
        .eq('id', createdIds.tour)
        .single(),
      supabase
        .from('internal_request_notifications')
        .select('request_kind, request_id, recipient_type, delivery_status')
        .in('request_id', [createdIds.shuttle, createdIds.tour]),
      supabase
        .from('notification_jobs')
        .select('request_kind, request_id, recipient_type, status')
        .in('request_id', [createdIds.shuttle, createdIds.tour]),
      supabase
        .from('rate_limit_buckets')
        .select('identifier, count')
        .eq('identifier', testIp)
        .single(),
    ]);

    if (shuttleResult.error) throw shuttleResult.error;
    if (tourResult.error) throw tourResult.error;
    if (notificationResult.error) throw notificationResult.error;
    if (jobResult.error) throw jobResult.error;
    if (bucketResult.error) throw bucketResult.error;

    if (shuttleResult.data.route_id !== route.id) throw new Error('Shuttle route_id was not persisted.');
    if (shuttleResult.data.agency_id !== route.agency_id) throw new Error('Shuttle agency_id was not persisted.');
    if (Number(shuttleResult.data.price) !== Number(route.price)) throw new Error('Shuttle price was not persisted.');
    if (shuttleResult.data.email_delivery_status !== 'sent') throw new Error('Shuttle email status was not sent.');
    if (tourResult.data.tour_id !== tour.id) throw new Error('Tour id was not persisted.');
    if (Number(tourResult.data.total_price) !== tour.price_min * 2) throw new Error('Client-supplied tour price was trusted.');
    if (tourResult.data.email_delivery_status !== 'sent') throw new Error('Tour email status was not sent.');
    if ((notificationResult.data?.length ?? 0) !== 6) throw new Error('Expected 6 internal notifications.');
    if ((jobResult.data?.length ?? 0) !== 6) throw new Error('Expected 6 notification jobs.');
    if (jobResult.data?.some((job) => job.status !== 'sent')) throw new Error('Expected notification jobs to be marked sent.');
    if (bucketResult.data.count !== 3) throw new Error('Expected three public booking requests in rate limit bucket.');

    // Competing workers must claim only once. Historical failures and obsolete customer addresses cannot send.
    const workerPath = '/api/internal/jobs/process-notifications';
    await adminRequest(workerPath, {}, 401, 'POST', false);
    const fixtureTime = new Date(Date.now() - 60_000).toISOString();
    const keys = [`e2e-worker-pending-${runId}`, `e2e-worker-historic-${runId}`, `e2e-worker-stale-${runId}`];
    const workerFixtures = await supabase.from('notification_jobs').insert([
      { request_kind: 'shuttle', request_id: createdIds.shuttle, recipient_type: 'customer', recipient_email: `e2e-shuttle-${runId}@booking-test.invalid`, template: 'booking_received_customer', idempotency_key: keys[0], status: 'pending', attempts: 0, scheduled_at: fixtureTime },
      { request_kind: 'shuttle', request_id: createdIds.shuttle, recipient_type: 'customer', recipient_email: `e2e-shuttle-${runId}@booking-test.invalid`, template: 'booking_received_customer', idempotency_key: keys[1], status: 'failed', attempts: 1, scheduled_at: fixtureTime, last_error: 'Historical auth failure' },
      { request_kind: 'tour', request_id: createdIds.tour, recipient_type: 'customer', recipient_email: 'obsolete@booking-test.invalid', template: 'booking_received_customer', idempotency_key: keys[2], status: 'pending', attempts: 0, scheduled_at: fixtureTime },
    ]);
    if (workerFixtures.error) throw workerFixtures.error;
    const runWorker = () => fetch(`${BASE_URL}${workerPath}`, { method: 'POST', headers: { cookie }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    const workerResults = await Promise.all([runWorker(), runWorker()]);
    if (workerResults.some(result => !result.ok)) throw new Error(`Worker request failed: ${workerResults.map(result => result.status).join(',')}`);
    const workerSummaries = await Promise.all(workerResults.map(result => result.json() as Promise<{ summary: { sent: number; failed: number } }>));
    if (workerSummaries.reduce((sum, result) => sum + result.summary.sent, 0) !== 1 ||
        workerSummaries.reduce((sum, result) => sum + result.summary.failed, 0) !== 1) throw new Error('Concurrent worker sent or processed an incorrect number of jobs.');
    const checkedJobs = await supabase.from('notification_jobs').select('idempotency_key,status,attempts,provider_message_id,last_error').in('idempotency_key', keys);
    if (checkedJobs.error) throw checkedJobs.error;
    const checked = checkedJobs.data ?? [];
    const getJob = (index: number) => checked.find(job => job.idempotency_key === keys[index]);
    const sentJob = getJob(0), historicalJob = getJob(1), staleJob = getJob(2);
    if (sentJob?.status !== 'sent' || sentJob.attempts !== 1 || !sentJob.provider_message_id?.startsWith('simulated_')) throw new Error('Pending job was not processed exactly once in simulation.');
    if (historicalJob?.status !== 'failed' || historicalJob.attempts !== 1 || historicalJob.last_error !== 'Historical auth failure') throw new Error('Historical failure was retried unexpectedly.');
    if (staleJob?.status !== 'failed' || staleJob.attempts !== 1 || staleJob.provider_message_id != null || !staleJob.last_error?.includes('recipient')) throw new Error('Obsolete recipient was not blocked.');
    const workerAudit = await supabase.from('internal_request_notifications').select('delivery_status').eq('request_id', createdIds.shuttle).eq('triggered_by', 'notification_worker');
    if (workerAudit.error) throw workerAudit.error;
    if (workerAudit.data.filter(record => record.delivery_status === 'sent').length !== 1) throw new Error('Worker recorded more than one successful delivery.');
    console.log('PASS: concurrent workers claim exactly once, historical failed jobs remain untouched, stale customer recipient is blocked');

    // Full manual payment flow on both booking types.
    const cases = [
      { kind: 'shuttle', id: createdIds.shuttle, expected: 425 * 2, table: 'shuttle_bookings', location: 'mandalas_pueblo' },
      { kind: 'tour', id: createdIds.tour, expected: 350 * 2, table: 'reservations', location: 'mandalas_hideout' },
    ] as const;
    for (const booking of cases) {
      const { kind, id, expected, table, location } = booking;
      await adminRequest(paymentPath, { kind, id, paymentStatus: 'paid', paymentAmount: expected }, 401, 'PATCH', false);
      await adminRequest(statusPath, { kind, id, currentStatus: 'pending', nextStatus: 'processing' }, 200);
      await adminRequest(statusPath, { kind, id, currentStatus: 'processing', nextStatus: 'confirmed' }, 409);
      await adminRequest(emailPath, { kind, id, template: 'booking_confirmed' }, 409, 'POST');
      await adminRequest(emailPath, { kind, id, template: 'payment_instructions' }, 200, 'POST');
      await adminRequest(paymentPath, { kind, id, paymentStatus: 'paid', paymentAmount: expected - 1, paymentMethod: 'cash' }, 400);

      const before = await supabase.from(table).select('status,payment_status,payment_confirmed_at').eq('id', id).single();
      if (before.error) throw before.error;
      if (before.data.status !== 'processing' || before.data.payment_status !== 'payment_requested' || before.data.payment_confirmed_at !== null) {
        throw new Error(`${kind}: unpaid/partial payment unexpectedly changed confirmation state`);
      }

      await adminRequest(paymentPath, { kind, id, paymentStatus: 'paid', paymentMethod: 'cash', paymentAmount: expected }, 400);
      await adminRequest(paymentPath, { kind, id, paymentStatus: 'paid', paymentMethod: 'cash', paymentAmount: expected, paymentLocation: location }, 200);
      await adminRequest(statusPath, { kind, id, currentStatus: 'processing', nextStatus: 'confirmed' }, 200);
      await adminRequest(emailPath, { kind, id, template: 'booking_confirmed' }, 200, 'POST');
      await adminRequest(paymentPath, { kind, id, paymentStatus: 'unpaid' }, 409);
      const after = await supabase.from(table).select('status,payment_status,payment_method,payment_location,payment_amount,payment_confirmed_at').eq('id', id).single();
      if (after.error) throw after.error;
      if (after.data.status !== 'confirmed' || after.data.payment_status !== 'paid' || after.data.payment_method !== 'cash' || after.data.payment_location !== location ||
          Number(after.data.payment_amount) !== expected || !after.data.payment_confirmed_at) {
        throw new Error(`${kind}: final confirmed payment state incorrect`);
      }
      const transitions = await supabase.from('internal_request_transitions').select('from_status,to_status').eq('request_id', id);
      if (transitions.error) throw transitions.error;
      if (!transitions.data.some(row => row.from_status === 'processing' && row.to_status === 'confirmed')) {
        throw new Error(`${kind}: successful confirmation missing transition audit`);
      }
      console.log(`PASS: ${kind} verified full payment, rejected unauthenticated/partial/unpaid confirmation and simulated confirmation email`);
    }

    // A custom/private booking is unpriced until reception records the agreed total.
    const custom = await postJson('/api/shuttles/reserve', {
      customerName: 'E2E Private Quote', customerEmail: `e2e-private-${runId}@booking-test.invalid`, customerWhatsapp: '50255550003',
      routeOrigin: `Custom ${origin}`, routeDestination: destination, date: travelDate, time: '09:00',
      passengers: 2, pickupLocation: 'Hotel E2E San Pedro', type: 'private',
    }, testIp);
    if (custom.status !== 200 || !custom.json?.bookingId) throw new Error(`Custom private request failed: ${JSON.stringify(custom.json)}`);
    createdIds.privateShuttle = custom.json.bookingId;
    const privateId = createdIds.privateShuttle;
    await adminRequest(statusPath, { kind: 'shuttle', id: privateId, currentStatus: 'pending', nextStatus: 'processing' }, 200);
    await adminRequest(emailPath, { kind: 'shuttle', id: privateId, template: 'payment_instructions' }, 409, 'POST');
    await adminRequest(paymentPath, { kind: 'shuttle', id: privateId, paymentStatus: 'paid', paymentAmount: 1, paymentMethod: 'bank_transfer' }, 409);
    await adminRequest(paymentPath, { kind: 'shuttle', id: privateId, action: 'quote', quotedTotal: 1250 }, 200);
    await adminRequest(paymentPath, { kind: 'shuttle', id: privateId, action: 'quote', quotedTotal: 1 }, 409);
    await adminRequest(emailPath, { kind: 'shuttle', id: privateId, template: 'payment_instructions' }, 200, 'POST');
    await adminRequest(paymentPath, { kind: 'shuttle', id: privateId, paymentStatus: 'paid', paymentAmount: 1249, paymentMethod: 'bank_transfer' }, 400);
    await adminRequest(paymentPath, { kind: 'shuttle', id: privateId, paymentStatus: 'paid', paymentAmount: 1250, paymentMethod: 'bank_transfer' }, 200);
    await adminRequest(statusPath, { kind: 'shuttle', id: privateId, currentStatus: 'processing', nextStatus: 'confirmed' }, 200);
    const customRow = await supabase.from('shuttle_bookings').select('status,price,quoted_total,payment_status,payment_amount,payment_location').eq('id', privateId).single();
    if (customRow.error) throw customRow.error;
    if (customRow.data.status !== 'confirmed' || customRow.data.price !== null || Number(customRow.data.quoted_total) !== 1250 || customRow.data.payment_status !== 'paid' || Number(customRow.data.payment_amount) !== 1250 || customRow.data.payment_location !== null) throw new Error('Custom quote and verified payment not persisted correctly.');
    console.log('PASS: unpriced private shuttle requires separate quote, verified full transfer, and preserves custom amount');

    console.log('Booking E2E passed');
    console.log(`- Shuttle booking: ${createdIds.shuttle}`);
    console.log(`- Tour reservation: ${createdIds.tour}`);
    console.log('- Internal notifications: 6');
    console.log('- Notification jobs: 6');
    console.log(`- Rate limit bucket: ${testIp} count=3 (initial booking checks)`);
  } finally {
    if (!KEEP_RECORDS) {
      const ids = [createdIds.shuttle, createdIds.tour, createdIds.privateShuttle].filter(Boolean) as string[];
      if (ids.length > 0) {
        await supabase.from('internal_request_notifications').delete().in('request_id', ids);
        await supabase.from('notification_jobs').delete().in('request_id', ids);
        await supabase.from('internal_request_transitions').delete().in('request_id', ids);
      }
      if (createdIds.shuttle) {
        await supabase.from('shuttle_bookings').delete().eq('id', createdIds.shuttle);
      }
      if (createdIds.privateShuttle) await supabase.from('shuttle_bookings').delete().eq('id', createdIds.privateShuttle);
      if (createdIds.tour) {
        await supabase.from('reservations').delete().eq('id', createdIds.tour);
      }
      await supabase.from('rate_limit_buckets').delete().eq('identifier', testIp);
      if (createdIds.routeFixtures) await supabase.from('shuttle_routes').delete().in('id', createdIds.routeFixtures);
      if (createdIds.tourFixture) await supabase.from('tours').delete().eq('id', createdIds.tourFixture);
      if (createdIds.agency) await supabase.from('agencies').delete().eq('id', createdIds.agency);
      if (createdIds.adminEmail) await supabase.from('internal_admin_users').delete().eq('email', createdIds.adminEmail);
      if (createdIds.authUser) await supabase.auth.admin.deleteUser(createdIds.authUser);
    }
    await stopServer(server);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
