/**
 * Final-evaluation seed (SP1 Seed List). Run from backend/ with the API running and
 * `stripe listen --forward-to localhost:3000/api/payments/webhook` forwarding webhooks.
 *
 *   npm run seed:eval -- --date=2026-12-13            seed everything for evaluation day D
 *   npm run seed:eval -- --date=2026-12-13 --reset    delete all evaluation data first, then seed again
 *   npm run eval:reapply                              right before the slot: U4 lock + HOLD-F5 pending hold
 *   npm run eval:reapply -- --idle=u2@eval.local      S1: backdate that user's open sessions by 31 minutes
 *   npm run eval:reset                                delete all evaluation data (no re-seed)
 *
 * Everything that the app can do is done through the real HTTP API as the right role
 * (admin, moderators, travelers), and every Confirmed booking is paid with a real Stripe
 * test PaymentIntent (pm_card_visa) confirmed by the webhook. The database is only touched
 * for what no endpoint can do: moving finished stays/flights into the past, ageing holds so
 * the app expires them, backdating a session and one post date.
 *
 * All evaluation accounts use @eval.local emails; reset only touches those accounts and the
 * evaluation airlines/hotels listed below. MONGODB_URI, STRIPE_SECRET_KEY, ADMIN_EMAIL and
 * ADMIN_PASSWORD come from backend/.env (node --env-file); secrets are never printed.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import Stripe from 'stripe';

// ---------------------------------------------------------------- config
const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const flag = (name: string) => process.argv.includes(`--${name}`);
const API = (process.env.EVAL_API_URL || `http://localhost:${process.env.PORT || 3000}/api`).replace(/\/$/, '');
const PASSWORD = 'Eval@2026';
const MOD_TEMP_PASSWORD = 'TempMod@2026';
const DOMAIN = '@eval.local';
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FILES = path.join(ROOT, 'docs', 'evaluation', 'test-files');
const OUT = path.join(ROOT, 'docs', 'evaluation');
const AIRLINE_CODES = ['NL', 'SR', 'OA']; // AL1, AL2, AL4
const HOTEL_NAMES = ['Nile View Hotel', 'Zamalek Garden Inn', 'Karnak Palace Hotel', 'Marina Palms Hotel'];

const mode = flag('reapply') ? 'reapply' : flag('reset-only') ? 'reset' : 'seed';

const uri = process.env.MONGODB_URI;
if (!uri) fail('MONGODB_URI is not set (run from backend/ so .env is loaded)');

function fail(msg: string): never {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
}
const log = (msg: string) => console.log(msg);
const step = (msg: string) => console.log(`\n▶ ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- dates (D = evaluation day)
let D = arg('date') ?? '';
if (mode === 'seed' && !/^\d{4}-\d{2}-\d{2}$/.test(D)) fail('Pass the evaluation date: --date=YYYY-MM-DD');
const dayMs = 86_400_000;
const day = (n: number) => new Date(Date.parse(`${D}T00:00:00Z`) + n * dayMs).toISOString().slice(0, 10);

// ---------------------------------------------------------------- HTTP client with a cookie jar per account
type Json = any;
class Client {
  jar = new Map<string, string>();
  label: string;
  constructor(label: string) {
    this.label = label;
  }
  private absorb(res: Response) {
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      if (!value || /max-age=0|expires=thu, 01 jan 1970/i.test(c)) this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }
  async call(method: string, p: string, body?: unknown, okStatuses: number[] = []): Promise<Json> {
    const headers: Record<string, string> = {};
    if (this.jar.size) headers.cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(`${API}${p}`, { method, headers, body: payload });
    this.absorb(res);
    const text = await res.text();
    let data: Json = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    if (!res.ok && !okStatuses.includes(res.status)) {
      const msg =
        typeof data === 'object' && data
          ? JSON.stringify(data.message ?? data) + (data.errors ? ` ${JSON.stringify(data.errors)}` : '')
          : String(data).slice(0, 300);
      throw new Error(`[${this.label}] ${method} ${p} → ${res.status} ${msg}`);
    }
    return okStatuses.includes(res.status) ? { __status: res.status, ...(typeof data === 'object' ? data : {}) } : data;
  }
  get = (p: string) => this.call('GET', p);
  post = (p: string, b?: unknown) => this.call('POST', p, b ?? {});
  patch = (p: string, b?: unknown) => this.call('PATCH', p, b ?? {});
  put = (p: string, b?: unknown) => this.call('PUT', p, b ?? {});
  async login(email: string, password: string) {
    this.jar.clear();
    await this.post('/auth/login', { email, password });
    return this;
  }
  async upload(p: string, file: string, name = path.basename(file)) {
    const buf = readFileSync(file);
    const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg';
    const fd = new FormData();
    fd.append('file', new Blob([buf], { type }), name);
    return this.call('POST', p, fd);
  }
}
const idOf = (x: Json): string => String(x?.id ?? x?._id ?? '');

// ---------------------------------------------------------------- database helpers
let db: mongoose.mongo.Db;
const col = (name: string) => db.collection(name);
const oid = (id: string) => new mongoose.Types.ObjectId(id);
async function userId(email: string) {
  const u = await col('users').findOne({ email: email.toLowerCase() }, { projection: { _id: 1 } });
  if (!u) throw new Error(`user ${email} not found`);
  return String(u._id);
}

async function waitFor(what: string, check: () => Promise<boolean>, seconds = 90) {
  for (let i = 0; i < seconds; i++) {
    if (await check()) return;
    await sleep(1000);
  }
  fail(
    `Timed out waiting for ${what}.\n  Is \`stripe listen --forward-to localhost:3000/api/payments/webhook\` running, ` +
      `and does STRIPE_WEBHOOK_SECRET in backend/.env match the secret it printed? Then run again with --reset.`,
  );
}

// ---------------------------------------------------------------- Stripe (test mode only)
let stripe: Stripe;
async function pay(paymentId: string) {
  if (!paymentId?.startsWith('pi_')) throw new Error(`unexpected payment id ${paymentId}`);
  await stripe.paymentIntents.confirm(paymentId, {
    payment_method: 'pm_card_visa',
    return_url: 'http://localhost:3001/',
  });
}

// ---------------------------------------------------------------- accounts
const ACCOUNTS = {
  U1: { email: `u1${DOMAIN}`, first: 'Mariam', last: 'Hassan', note: 'Traveler – main (owns I1–I5, P1, P2, FB1, FB2, FB6, HB1, HB2, HB6)' },
  U2: { email: `u2${DOMAIN}`, first: 'Omar', last: 'Farouk', note: 'Traveler – second (P3, I3c, I7, FB3, FB5, FB7, HB4, HB5)' },
  U3: { email: `u3${DOMAIN}`, first: 'Laila', last: 'Mansour', note: 'Suspended traveler' },
  U4: { email: `u4${DOMAIN}`, first: 'Karim', last: 'Adel', note: 'Locked traveler (run eval:reapply right before the slot)' },
  U5: { email: `u5${DOMAIN}`, first: 'Nour', last: 'Sami', note: 'Disposable traveler (P15, I6, comment on P2, review in RV1) – deactivate live' },
  U6: { email: `u6${DOMAIN}`, first: 'Youssef', last: 'Kamal', note: 'Traveler for suspension (FB4, post P14)' },
  U7: { email: `u7${DOMAIN}`, first: 'Salma', last: 'Ibrahim', note: 'Traveler for admin password reset' },
} as const;
type Key = keyof typeof ACCOUNTS;
const BLOGGERS = Array.from({ length: 10 }, (_, i) => ({
  email: `b${i + 1}${DOMAIN}`,
  first: ['Hana', 'Tarek', 'Dina', 'Ziad', 'Rana', 'Amr', 'Mona', 'Sherif', 'Yara', 'Hesham'][i],
  last: 'Traveler',
}));
const MODS = {
  M1: { email: `m1${DOMAIN}`, first: 'Adham', last: 'Nabil', type: 'airline', of: 'AL1' },
  M2: { email: `m2${DOMAIN}`, first: 'Basma', last: 'Fathy', type: 'airline', of: 'AL2' },
  M3: { email: `m3${DOMAIN}`, first: 'Cherif', last: 'Lotfy', type: 'hotel', of: 'H1' },
  M4: { email: `m4${DOMAIN}`, first: 'Dalia', last: 'Saad', type: 'hotel', of: 'H2' },
  M5: { email: `m5${DOMAIN}`, first: 'Essam', last: 'Ragab', type: 'airline', of: 'AL4' },
} as const;

// ---------------------------------------------------------------- reset
async function reset() {
  step('Removing previous evaluation data');
  const users = await col('users').find({ email: { $regex: /@eval\.local$/i } }, { projection: { _id: 1 } }).toArray();
  const uids = users.map((u) => u._id);
  const uidStr = uids.map(String);
  const airlines = await col('airlines').find({ code: { $in: AIRLINE_CODES } }, { projection: { _id: 1 } }).toArray();
  const aids = airlines.map((a) => a._id);
  const hotels = await col('hotels').find({ name: { $in: HOTEL_NAMES } }, { projection: { _id: 1 } }).toArray();
  const hids = hotels.map((h) => h._id);
  const flights = await col('flights').find({ airlineId: { $in: [...aids, ...aids.map(String)] } }, { projection: { _id: 1 } }).toArray();
  const fids = flights.map((f) => f._id);
  const posts = await col('posts').find({ authorId: { $in: uids } }, { projection: { _id: 1 } }).toArray();
  const its = await col('itineraries').find({ userId: { $in: uids } }, { projection: { _id: 1 } }).toArray();
  const hb = await col('hotelbookings').find({ $or: [{ hotelId: { $in: hids } }, { userId: { $in: uids } }] }, { projection: { _id: 1 } }).toArray();
  const fb = await col('flightbookings').find({ $or: [{ userId: { $in: uidStr } }, { 'legs.flightId': { $in: fids } }] }, { projection: { _id: 1 } }).toArray();
  const reviews = await col('reviews').find({ $or: [{ hotelId: { $in: hids } }, { userId: { $in: uids } }] }, { projection: { _id: 1 } }).toArray();
  const rooms = await col('hotelrooms').find({ hotelId: { $in: hids } }, { projection: { _id: 1 } }).toArray();
  const entityIds = [...aids, ...hids, ...posts.map((p) => p._id), ...its.map((i) => i._id)].map(String);
  const targetIds = [...posts.map((p) => p._id), ...its.map((i) => i._id), ...reviews.map((r) => r._id)].map(String);
  const bookingIds = [...hb, ...fb].map((b) => String(b._id));

  const r: Record<string, number> = {};
  const del = async (name: string, filter: object) => {
    if (!(await db.listCollections({ name }).hasNext())) return;
    r[name] = (await col(name).deleteMany(filter)).deletedCount;
  };
  // eval users' comments and likes on posts that survive
  await col('posts').updateMany({}, { $pull: { likes: { $in: uids }, comments: { authorId: { $in: uids } } } as any });
  await del('reports', { $or: [{ reporterId: { $in: uidStr } }, { targetId: { $in: targetIds } }] });
  await del('contentmoderations', { targetId: { $in: targetIds } });
  await del('reviews', { _id: { $in: reviews.map((x) => x._id) } });
  await del('hotelbookings', { _id: { $in: hb.map((x) => x._id) } });
  await del('flightbookings', { _id: { $in: fb.map((x) => x._id) } });
  await del('seatholds', { $or: [{ userId: { $in: uidStr } }, { 'legs.flightId': { $in: fids } }] });
  await del('payments', { $or: [{ userId: { $in: uidStr } }, { bookingId: { $in: bookingIds } }] });
  await del('refunds', { bookingId: { $in: bookingIds } });
  await del('hotelrooms', { _id: { $in: rooms.map((x) => x._id) } });
  await del('flights', { _id: { $in: fids } });
  await del('posts', { _id: { $in: posts.map((x) => x._id) } });
  await del('itineraries', { _id: { $in: its.map((x) => x._id) } });
  await del('uploads', { $or: [{ userId: { $in: uidStr } }, { entityId: { $in: entityIds } }] });
  await del('notifications', { userId: { $in: uidStr } });
  await del('sessions', { userId: { $in: uids } });
  await del('hotels', { _id: { $in: hids } });
  await del('airlines', { _id: { $in: aids } });
  await del('users', { _id: { $in: uids } });
  log(`  removed: ${Object.entries(r).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ') || 'nothing'}`);
  log('  (audit-log entries are kept on purpose – GEN-07)');
}

// ---------------------------------------------------------------- big.jpg (> 5 MB, valid JPEG)
function makeBigJpeg() {
  const base = readFileSync(path.join(FILES, 'valid.jpg'));
  const chunk = Buffer.alloc(65_533, 0x41);
  const segs: Buffer[] = [base.subarray(0, 2)];
  for (let i = 0; i < 90; i++) segs.push(Buffer.from([0xff, 0xfe, 0xff, 0xff]), chunk); // COM segments
  segs.push(base.subarray(2));
  const file = path.join(FILES, 'big.jpg');
  writeFileSync(file, Buffer.concat(segs));
  return file;
}

// ---------------------------------------------------------------- reapply (right before the slot)
async function reapply() {
  const idle = arg('idle');
  if (idle) {
    step(`S1: backdating open sessions of ${idle} by 31 minutes`);
    const id = await userId(idle);
    const res = await col('sessions').updateMany(
      { userId: oid(id), revokedAt: { $exists: false } },
      { $set: { lastActivityAt: new Date(Date.now() - 31 * 60_000) } },
    );
    log(`  ${res.modifiedCount} session(s) backdated – the next request from that browser must be rejected (ACC-06).`);
    return;
  }

  step('U4: 5 real failed logins (locks the account for 15 minutes)');
  const u4 = new Client('U4');
  for (let i = 1; i <= 5; i++) {
    const r = await u4.call('POST', '/auth/login', { email: ACCOUNTS.U4.email, password: `wrong-${i}` }, [400, 401, 403, 423, 429]);
    log(`  attempt ${i}: HTTP ${r.__status} ${r.message ? `– ${r.message}` : ''}`);
  }

  step('HOLD-F5: pending-payment hold on F5 (expires in 10 minutes)');
  const f5 = await col('flights').findOne({ flightNumber: 'NL505' });
  if (!f5) fail('F5 (NL505) not found – run the seed first');
  const b9 = await new Client('B9').login(BLOGGERS[8].email, PASSWORD);
  const hold = await b9.post('/flight-bookings/hold', { legs: [{ flightId: String(f5._id), cabinClass: 'economy' }], seats: 1 });
  const booking = await b9.post('/flight-bookings', {
    holdId: idOf(hold),
    passengers: [{ name: 'Yara Traveler', type: 'adult', dateOfBirth: '1998-04-02', documentNumber: 'A7788123' }],
    contactEmail: BLOGGERS[8].email,
    acceptedPolicies: true,
  });
  log(`  booking ${idOf(booking)} on F5 is Pending Payment until ${new Date(Date.now() + 10 * 60_000).toLocaleTimeString()}`);
}

// ---------------------------------------------------------------- seed
type Ctx = Record<string, any>;
async function seed() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) fail('ADMIN_EMAIL / ADMIN_PASSWORD must be set in backend/.env');
  const sk = process.env.STRIPE_SECRET_KEY ?? '';
  if (!sk.startsWith('sk_test_')) fail('STRIPE_SECRET_KEY must be a Stripe *test* key (sk_test_…)');
  stripe = new Stripe(sk);
  if ((process.env.PLATFORM_CURRENCY || '').toUpperCase() !== 'EGP') fail('Set PLATFORM_CURRENCY=EGP in backend/.env and restart the API');
  try {
    await fetch(`${API}/reference/cities`);
  } catch {
    fail(`The API is not reachable at ${API}. Start it first (npm run start:dev).`);
  }
  if (await col('users').findOne({ email: { $regex: /@eval\.local$/i } })) {
    if (!flag('reset')) fail('Evaluation data already exists. Run again with --reset to rebuild it.');
    await reset();
  }
  const x: Ctx = {}; // everything we create, by Seed List ID

  // ---- reference data (REF): Luxor only if the official datasets contain it
  step('REF: checking the official reference data');
  const cities = await col('cities').find().toArray();
  const airports = await col('airports').find().toArray();
  const cityId = (c: any) => String(c._id);
  const hasCity = (id: string) => cities.some((c) => cityId(c) === id);
  const airportCode = (a: any) => String(a._id);
  if (!hasCity('cairo') || !airports.some((a) => airportCode(a) === 'CAI')) fail('Reference data missing – run `npm run seed` first');
  const luxor = hasCity('luxor') && airports.some((a) => airportCode(a) === 'LXR');
  const L = luxor
    ? { city: 'luxor', cityName: 'Luxor', airport: 'LXR', country: 'EG', hotel: 'Karnak Palace Hotel', hotelCity: 'Luxor', hotelCountry: 'Egypt' }
    : { city: 'dubai', cityName: 'Dubai', airport: 'DXB', country: 'AE', hotel: 'Marina Palms Hotel', hotelCity: 'Dubai', hotelCountry: 'United Arab Emirates' };
  const substitution = luxor
    ? null
    : 'The official Mock_Data has no Luxor / LXR, so Luxor rows use Dubai / DXB (official IDs) – nothing was invented.';
  log(substitution ? `  ⚠ ${substitution}` : '  Luxor / LXR found in the reference data.');

  // ---- admin + travelers
  step('Accounts: travelers (registered through the API)');
  const admin = await new Client('admin').login(adminEmail, adminPassword);
  const c: Record<string, Client> = {};
  const all = [...(Object.keys(ACCOUNTS) as Key[]).map((k) => ({ key: k, ...ACCOUNTS[k] })), ...BLOGGERS.map((b, i) => ({ key: `B${i + 1}`, ...b }))];
  for (const a of all) {
    const cl = new Client(a.key);
    await cl.post('/auth/register', { email: a.email, password: PASSWORD, firstName: a.first, lastName: a.last, acceptTerms: true });
    await cl.login(a.email, PASSWORD);
    await cl.patch('/users/me', { preferences: { currency: 'EGP', language: 'en' } });
    c[a.key] = cl;
    x[a.key] = await userId(a.email);
  }
  log(`  ${all.length} travelers registered (preferred currency EGP)`);

  // ---- airlines + flights
  step('Flights: airlines AL1, AL2, AL4 and moderators M1, M2, M5');
  const airline = async (code: string, name: string, description: string) =>
    idOf(await admin.post('/airlines', { name, code, country: 'Egypt', description }));
  x.AL1 = await airline('NL', 'Nile Airways', 'Evaluation airline AL1 – Cairo hub.');
  x.AL2 = await airline('SR', 'Sahara Air', 'Evaluation airline AL2.');
  x.AL4 = await airline('OA', 'Oasis Air', 'Evaluation airline AL4 (for deactivation).');

  const makeMod = async (k: keyof typeof MODS, providerId: string) => {
    const m = MODS[k];
    await admin.post('/admin/moderators', {
      email: m.email, firstName: m.first, lastName: m.last, password: MOD_TEMP_PASSWORD, providerType: m.type, providerId,
    });
    const cl = await new Client(k).login(m.email, MOD_TEMP_PASSWORD);
    await cl.patch('/auth/change-password', { currentPassword: MOD_TEMP_PASSWORD, newPassword: PASSWORD });
    await cl.login(m.email, PASSWORD);
    c[k] = cl;
  };
  await makeMod('M1', x.AL1);
  await makeMod('M2', x.AL2);
  await makeMod('M5', x.AL4);

  const logo = await c.M1.upload(`/uploads?purpose=airline-logo&entityId=${x.AL1}`, path.join(FILES, 'airline-logo.png'));
  await c.M1.patch(`/airlines/${x.AL1}`, { logo: logo.url });
  for (const id of [x.AL1, x.AL2, x.AL4]) {
    const mod = id === x.AL1 ? c.M1 : id === x.AL2 ? c.M2 : c.M5;
    await mod.put(`/airlines/${id}/cancellation-policy`, {
      tiers: [
        { daysBeforeDeparture: 7, refundPercent: 100 },
        { daysBeforeDeparture: 3, refundPercent: 50 },
        { daysBeforeDeparture: 1, refundPercent: 20 },
      ],
    });
    await mod.put(`/airlines/${id}/baggage-policy`, {
      checkedBaggageKg: 23, cabinBaggageKg: 7, extraBagPriceMinor: 20_000, maxExtraBagsPerPassenger: 2, currency: 'EGP',
    });
  }
  log('  AL1 logo uploaded; tiers 7d=100% / 3d=50% / 1d=20%; 1 free 23 kg bag; extra bag 200 EGP, max 2');

  step('Flights: F1–F11');
  const cabins = (eco: number, bus: number) => [
    { cabinClass: 'economy', capacity: eco, priceMinor: 100_000, currency: 'EGP', freeBags: 1, maxWeightKgPerBag: 23 },
    ...(bus ? [{ cabinClass: 'business', capacity: bus, priceMinor: 200_000, currency: 'EGP', freeBags: 1, maxWeightKgPerBag: 23 }] : []),
  ];
  const flight = async (mod: Client, airlineId: string, flightNumber: string, from: string, to: string, dep: string, arr: string, cab = cabins(30, 8)) =>
    idOf(await mod.post('/flights', { flightNumber, airlineId, departureAirport: from, arrivalAirport: to, departureAt: dep, arrivalAt: arr, cabins: cab }));
  // arrival times are airport-local: Cairo UTC+2, Dubai UTC+4
  const toLArr = luxor ? '09:05:00' : '12:30:00';
  const backLArr = luxor ? '19:05:00' : '19:45:00';
  x.F1 = await flight(c.M1, x.AL1, 'NL501', 'CAI', L.airport, `${day(5)}T08:00:00`, `${day(5)}T${toLArr}`);
  x.F2 = await flight(c.M1, x.AL1, 'NL502', L.airport, 'CAI', `${day(9)}T${luxor ? '18:00:00' : '17:30:00'}`, `${day(9)}T${backLArr}`);
  x.F3 = await flight(c.M1, x.AL1, 'NL503', 'CAI', 'LHR', `${day(6)}T10:00:00`, `${day(6)}T13:30:00`, cabins(1, 4));
  x.F4 = await flight(c.M1, x.AL1, 'NL504', 'CAI', 'RUH', `${day(5)}T13:00:00`, `${day(5)}T16:30:00`);
  x.F5 = await flight(c.M1, x.AL1, 'NL505', 'CAI', 'CDG', `${day(10)}T09:00:00`, `${day(10)}T13:30:00`);
  x.F6 = await flight(c.M1, x.AL1, 'NL506', 'CAI', 'JFK', `${day(3)}T01:00:00`, `${day(3)}T07:30:00`); // moved to the past below
  // F7: London (UTC+0 in December) -> Tokyo (UTC+9), 12 h in the air
  const f7 = { dep: `${day(12)}T10:00:00`, arr: `${day(13)}T07:00:00` };
  x.F7 = await flight(c.M1, x.AL1, 'NL507', 'LHR', 'HND', f7.dep, f7.arr);
  x.F8 = await flight(c.M2, x.AL2, 'SR801', 'DXB', 'LHR', `${day(7)}T08:00:00`, `${day(7)}T12:00:00`);
  x.F9 = await flight(c.M5, x.AL4, 'OA901', 'DXB', 'FRA', `${day(6)}T09:00:00`, `${day(6)}T13:30:00`);
  x.F10 = await flight(c.M2, x.AL2, 'SR810', 'FRA', 'CAI', `${day(5)}T06:00:00`, `${day(5)}T10:30:00`);
  x.F11 = await flight(c.M2, x.AL2, 'SR811', 'CAI', 'FRA', `${day(8)}T15:00:00`, `${day(8)}T18:00:00`);
  log(`  11 flights created by their moderators (F1/F2: CAI ↔ ${L.airport})`);

  // ---- flight bookings, paid through Stripe
  const pax = (name: string) => [{ name, type: 'adult', dateOfBirth: '1996-03-14', documentNumber: `P${Math.floor(1e7 + Math.random() * 9e7)}` }];
  const bookFlight = async (who: string, flightId: string, opts: { pay?: boolean } = {}) => {
    const cl = c[who];
    const hold = await cl.post('/flight-bookings/hold', { legs: [{ flightId, cabinClass: 'economy' }], seats: 1 });
    const acc = who in ACCOUNTS ? ACCOUNTS[who as Key] : BLOGGERS[Number(who.slice(1)) - 1];
    const b = await cl.post('/flight-bookings', { holdId: idOf(hold), passengers: pax(`${acc.first} ${acc.last}`), contactEmail: acc.email, acceptedPolicies: true });
    const id = idOf(b);
    const p = await cl.post('/payments', { bookingType: 'flight', bookingId: id });
    if (opts.pay !== false) {
      await pay(p.paymentId);
      await waitFor(`flight booking ${id} to be Confirmed`, async () => (await col('flightbookings').findOne({ _id: oid(id) }))?.status === 'confirmed');
    }
    return { id, paymentId: p.paymentId as string, holdId: idOf(hold) };
  };
  step('Flight bookings FB1–FB7 (real Stripe test payments, confirmed by the webhook)');
  x.FB1 = (await bookFlight('U1', x.F4)).id;
  x.FB2 = (await bookFlight('U1', x.F1)).id;
  await c.U1.post(`/flight-bookings/${x.FB2}/cancel`, { confirmed: true });
  x.FB3 = (await bookFlight('U2', x.F4)).id;
  x.FB4 = (await bookFlight('U6', x.F9)).id;
  x.FB5 = (await bookFlight('U2', x.F5)).id;
  x.FB6 = (await bookFlight('U1', x.F6)).id;
  const fb7 = await bookFlight('U2', x.F1, { pay: false });
  x.FB7 = fb7.id;
  log('  FB1 FB3 FB4 FB5 FB6 Confirmed, FB2 cancelled (refund), FB7 left unpaid');

  // FLT-05 schedule change on F4 (stays on D+5) -> U1 & U2 get the schedule-change notification
  await c.M1.patch(`/flights/${x.F4}`, { departureAt: `${day(5)}T13:30:00`, arrivalAt: `${day(5)}T17:00:00` });

  // FB6/F6: move into the past; the app's own sweep marks F6 Departed and FB6 Completed
  const past = (iso: string, days: number) => new Date(Date.parse(iso) - days * dayMs);
  const f6 = await col('flights').findOne({ _id: oid(x.F6) });
  const shift6 = 6; // D+3 -> D-3
  await col('flights').updateOne({ _id: f6!._id }, { $set: { departureAt: past(f6!.departureAt, shift6), arrivalAt: past(f6!.arrivalAt, shift6) } });
  const fb6 = await col('flightbookings').findOne({ _id: oid(x.FB6) });
  await col('flightbookings').updateOne(
    { _id: fb6!._id },
    { $set: { legs: fb6!.legs.map((l: any) => ({ ...l, departureAt: past(l.departureAt, shift6), arrivalAt: past(l.arrivalAt, shift6) })), createdAt: past(fb6!.createdAt, 10) } },
  );
  // FB7: age the hold past 10 minutes; the app expires it, releases the seat and cancels the PaymentIntent
  const aged = new Date(Date.now() - 11 * 60_000);
  await col('flightbookings').updateOne({ _id: oid(x.FB7) }, { $set: { paymentExpiresAt: aged, createdAt: new Date(Date.now() - 21 * 60_000) } });
  await col('seatholds').updateOne({ _id: oid(fb7.holdId) }, { $set: { expiresAt: aged } });
  await waitFor('FB7 to expire and FB6 to complete (app sweep)', async () => {
    const [a, b, f] = await Promise.all([
      col('flightbookings').findOne({ _id: oid(x.FB7) }),
      col('flightbookings').findOne({ _id: oid(x.FB6) }),
      col('flights').findOne({ _id: oid(x.F6) }),
    ]);
    return a?.status === 'expired' && b?.status === 'completed' && f?.status === 'departed';
  }, 150);
  const pi7 = await stripe.paymentIntents.retrieve(fb7.paymentId);
  if (pi7.status !== 'canceled') await stripe.paymentIntents.cancel(fb7.paymentId).catch(() => undefined);
  log('  F6 Departed + FB6 Completed; FB7 Expired, seat released, PaymentIntent cancelled');

  // ---- hotels
  step('Hotels: H1, H2, H4 with moderators M3, M4');
  const hotel = async (name: string, city: string, country: string, address: string, starRating: number, amenities: string[]) =>
    idOf(await admin.post('/hotels', { name, city, country, address, starRating, amenities, description: `${name} – evaluation hotel.` }));
  x.H1 = await hotel('Nile View Hotel', 'Cairo', 'Egypt', '12 Corniche El Nil, Garden City', 4, ['wifi', 'pool', 'breakfast', 'gym', 'parking']);
  x.H2 = await hotel('Zamalek Garden Inn', 'Cairo', 'Egypt', '5 Brazil Street, Zamalek', 3, ['wifi', 'breakfast']);
  x.H4 = await hotel(L.hotel, L.hotelCity, L.hotelCountry, luxor ? 'Karnak Temple Road' : 'Dubai Marina Walk', 4, ['wifi', 'pool']);
  await makeMod('M3', x.H1);
  await makeMod('M4', x.H2);
  const photos: string[] = [];
  for (const f of ['image-1.jpg', 'image-2.jpg', 'hotel-photo.jpg']) photos.push((await c.M3.upload(`/uploads?purpose=hotel&entityId=${x.H1}`, path.join(FILES, f))).url);
  await c.M3.patch(`/hotels/${x.H1}`, { photos });
  const tiers = [
    { daysBeforeCheckIn: 7, refundPercent: 100 },
    { daysBeforeCheckIn: 3, refundPercent: 50 },
    { daysBeforeCheckIn: 1, refundPercent: 20 },
  ];
  await c.M3.put(`/hotels/${x.H1}/policies`, { checkInTime: '14:00', checkOutTime: '12:00', cancellationTiers: tiers });
  await c.M4.put(`/hotels/${x.H2}/policies`, { checkInTime: '14:00', checkOutTime: '12:00', cancellationTiers: tiers });
  await admin.put(`/hotels/${x.H4}/policies`, { checkInTime: '14:00', checkOutTime: '12:00', cancellationTiers: tiers });

  const room = async (cl: Client, hotelId: string, name: string, pricePerNight: number, from: number, to: number, blocked: string[] = []) => {
    const id = idOf(await cl.post(`/hotels/${hotelId}/rooms`, { name, type: 'double', bedCount: 1, maxOccupancy: 2, pricePerNight, currency: 'EGP', amenities: ['wifi', 'tv'] }));
    // PATCH sets ranges and blocks; POST only blocks dates
    await cl.patch(`/hotels/${hotelId}/rooms/${id}/availability`, { availabilityRanges: [{ startDate: day(from), endDate: day(to) }], ...(blocked.length ? { blockedDates: blocked } : {}) });
    return id;
  };
  const r5Blocked = [5, 6, 7, 8].map(day);
  const roomsH1: [string, string, number][] = [
    ['R1', 'Room 101', 1000], ['R2', 'Room 102', 1500], ['R3', 'Room 103', 1200], ['R4', 'Room 104', 1100],
    ['R5', 'Room 105', 1000], ['R6', 'Room 106', 2000], ['R7', 'Room 107', 2000], ['R8', 'Room 108', 900],
  ];
  for (const [k, name, price] of roomsH1) x[k] = await room(c.M3, x.H1, name, price, 1, k === 'R7' ? 60 : 30, k === 'R5' ? r5Blocked : []);
  x.H2R1 = await room(c.M4, x.H2, 'Room 201', 800, 1, 30);
  x.H2R2 = await room(c.M4, x.H2, 'Room 202', 800, 1, 30);
  x.H4R1 = await room(admin, x.H4, 'Room 301', 1300, 1, 30);
  x.H4R2 = await room(admin, x.H4, 'Room 302', 1300, 1, 30);
  log(`  H1 (3 photos, 14:00/12:00, tiers) with R1–R8; R5 blocked ${day(5)}…${day(8)}; H2 2×800; H4 in ${L.hotelCity}`);

  const bookHotel = async (who: string, hotelId: string, roomId: string, inDay: number, outDay: number, opts: { pay?: boolean } = {}) => {
    const r = await c[who].post('/hotel-bookings', { hotelId, checkIn: day(inDay), checkOut: day(outDay), rooms: [{ roomId, adults: 1 }], acceptPolicies: true });
    const id = idOf(r.booking ?? r);
    const paymentId = r.payment?.paymentId ?? r.paymentId;
    if (opts.pay !== false) {
      await pay(paymentId);
      await waitFor(`hotel booking ${id} to be Confirmed`, async () => (await col('hotelbookings').findOne({ _id: oid(id) }))?.status === 'confirmed');
    }
    return { id, paymentId: paymentId as string };
  };
  // moves a stay into the past (booking + the room's reservation entry); the app's job marks it Completed
  const moveStayToPast = async (bookingId: string, newIn: number) => {
    const b = await col('hotelbookings').findOne({ _id: oid(bookingId) });
    const nights = Math.round((b!.checkOut.getTime() - b!.checkIn.getTime()) / dayMs);
    const ci = new Date(`${day(newIn)}T00:00:00Z`);
    const co = new Date(ci.getTime() + nights * dayMs);
    const delta = b!.checkIn.getTime() - ci.getTime();
    await col('hotelbookings').updateOne({ _id: b!._id }, { $set: { checkIn: ci, checkOut: co, createdAt: new Date(b!.createdAt.getTime() - delta) } });
    for (const r of b!.rooms) {
      await col('hotelrooms').updateOne(
        { _id: r.roomId, 'reservations.bookingId': b!._id },
        { $set: { 'reservations.$.checkIn': ci, 'reservations.$.checkOut': co } },
      );
    }
  };

  step('Hotel bookings HB1–HB6 and reviews RV1 (real Stripe payments)');
  x.HB2 = (await bookHotel('U1', x.H1, x.R1, 20, 22)).id;
  x.HB4 = (await bookHotel('U2', x.H1, x.R8, 5, 6)).id;
  x.HB5 = (await bookHotel('U2', x.H1, x.R4, 6, 7)).id;
  x.HB6 = (await bookHotel('U1', x.H1, x.R2, 25, 26)).id;
  await c.U1.post(`/hotel-bookings/${x.HB6}/cancel`, {});
  const hb3 = await bookHotel('U2', x.H1, x.R3, 12, 13, { pay: false });
  x.HB3 = hb3.id;
  // HB1 + 11 review stays on R7, booked in the future then moved into the past
  x.HB1 = (await bookHotel('U1', x.H1, x.R7, 31, 32)).id;
  const reviewers = ['U5', 'U2', 'U6', 'U7', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'];
  const reviewStays: string[] = [];
  for (const [i, who] of reviewers.entries()) reviewStays.push((await bookHotel(who, x.H1, x.R7, 33 + i * 2, 34 + i * 2)).id);
  await moveStayToPast(x.HB1, -4); // D-4 .. D-3
  for (const [i, id] of reviewStays.entries()) await moveStayToPast(id, -70 + i * 5);
  await col('hotelbookings').updateOne({ _id: oid(x.HB3) }, { $set: { holdExpiresAt: new Date(Date.now() - 11 * 60_000), createdAt: new Date(Date.now() - 21 * 60_000) } });
  await col('hotelrooms').updateOne({ _id: oid(x.R3), 'reservations.bookingId': oid(x.HB3) }, { $set: { 'reservations.$.expiresAt': new Date(Date.now() - 11 * 60_000) } });
  await waitFor('stays to complete, HB3 to expire and HB6 to be cancelled (app jobs, up to ~2 min)', async () => {
    const done = await col('hotelbookings').countDocuments({ _id: { $in: [x.HB1, ...reviewStays].map(oid) }, status: 'completed' });
    const hb3s = (await col('hotelbookings').findOne({ _id: oid(x.HB3) }))?.status;
    const hb6s = (await col('hotelbookings').findOne({ _id: oid(x.HB6) }))?.status;
    return done === reviewStays.length + 1 && hb3s === 'expired' && hb6s === 'cancelled';
  }, 180);
  const comments = [
    'Lovely Nile view and very friendly staff.', 'Clean rooms, great breakfast.', 'Good location near downtown.',
    'Quiet room and comfortable bed.', 'The pool area was relaxing.', 'Excellent value for the price.',
    'Check-in was quick and easy.', 'Would stay again on my next trip.', 'Nice gym, fast wifi.',
    'Room was smaller than expected but clean.', 'Great service from the front desk.',
  ];
  const ratings = [5, 4, 5, 4, 3, 5, 4, 4, 5, 3, 4];
  for (const [i, who] of reviewers.entries()) await c[who].post(`/hotel-bookings/${reviewStays[i]}/review`, { rating: ratings[i], comment: comments[i] });
  // RV1: each review is dated the day after its stay's check-out, so the 11 reviews show different dates
  for (const r of await col('reviews').find({ hotelId: oid(x.H1) }).toArray()) {
    const stay = await col('hotelbookings').findOne({ _id: r.bookingId }, { projection: { checkOut: 1 } });
    if (!stay?.checkOut) continue;
    const at = new Date(stay.checkOut.getTime() + dayMs);
    await col('reviews').updateOne({ _id: r._id }, { $set: { createdAt: at, updatedAt: at } });
  }
  const pi3 = await stripe.paymentIntents.retrieve(hb3.paymentId);
  if (pi3.status !== 'canceled') await stripe.paymentIntents.cancel(hb3.paymentId).catch(() => undefined);
  log('  HB2 HB4 HB5 Confirmed; HB6 Cancelled (refund); HB3 Expired; HB1 Completed (no review); 11 reviews on H1 incl. U5');

  // ---- FX (FX1)
  step('FX1: cached exchange rates');
  const fx = await admin.post('/fx/refresh').catch((e: Error) => ({ status: 'error', reason: e.message }));
  const cache = await col('fx_rate_cache').find().sort({ rateDate: -1 }).limit(1).next();
  const hasRates = !!cache && cache.rates?.EGP && cache.rates?.USD;
  log(hasRates ? `  cached rates for ${cache!.rateDate} (EGP ${cache!.rates.EGP} per USD), refresh: ${fx.source ?? fx.status}` : `  ⚠ no cached rates – check FXRATES_API_KEY (refresh said: ${JSON.stringify(fx)})`);

  // ---- itineraries
  step('Itineraries I1–I7');
  const egOnly = (ids: string[]) => [...new Set(ids.map((id) => (id === 'cairo' ? 'EG' : id === L.city ? L.country : 'EG')))];
  const act = (title: string, location: string, cost?: [number, string]) => ({ title, location, startTime: '10:00', endTime: '12:00', ...(cost ? { cost: { amount: cost[0], currency: cost[1] } } : {}) });
  const itin = async (cl: Client, title: string, startDay: number, days: { cityId: string; notes?: string; activities?: any[] }[], visibility = 'private') =>
    idOf(await cl.post('/itineraries', { title, startDate: day(startDay), countryCodes: egOnly(days.map((d) => d.cityId)), visibility, days }));
  const itinDoc = async (id: string) => col('itineraries').findOne({ _id: oid(id) });

  x.I1 = await itin(c.U1, `Cairo & ${L.cityName} Getaway`, 5, [
    { cityId: 'cairo', notes: 'Arrive and settle in', activities: [act('Egyptian Museum', 'Tahrir Square')] },
    { cityId: 'cairo', notes: 'Old Cairo day', activities: [act('Khan el-Khalili bazaar', 'Islamic Cairo')] },
    { cityId: L.city, notes: `Travel to ${L.cityName}`, activities: [act(luxor ? 'Karnak Temple' : 'Dubai Mall', L.cityName)] },
    { cityId: L.city, notes: 'Last full day', activities: [act(luxor ? 'Valley of the Kings' : 'Burj Khalifa', L.cityName)] },
  ]);
  x.I2 = await itin(c.U1, 'Nile Highlights in Five Days', 5, [
    { cityId: 'cairo', notes: 'Pyramids day', activities: [act('Giza Pyramids', 'Giza', [600, 'EGP'])] },
    { cityId: 'cairo', notes: 'Nile felucca', activities: [act('Sunset felucca ride', 'Corniche', [300, 'EGP'])] },
    { cityId: 'cairo', notes: 'Museums', activities: [act('Grand Egyptian Museum', 'Giza', [500, 'EGP'])] },
    { cityId: L.city, notes: `${L.cityName} arrival`, activities: [act('City walk', L.cityName)] },
    { cityId: L.city, notes: 'Free day', activities: [act('Local market', L.cityName)] },
  ], 'public');
  {
    const d = await itinDoc(x.I2);
    for (const [i, f] of ['image-3.jpg', 'image-4.jpg'].entries()) {
      const a = d!.days[i].activities[0];
      await c.U1.upload(`/itineraries/${x.I2}/days/${i + 1}/activities/${a._id}/images`, path.join(FILES, f));
    }
    await c.U1.post(`/itineraries/${x.I2}/days/1/budget-entries`, { category: 'food', amount: 400, currency: 'EGP' });
    await c.U1.post(`/itineraries/${x.I2}/days/1/budget-entries`, { category: 'accommodation', amount: 1500, currency: 'EGP' });
    await c.U1.post(`/itineraries/${x.I2}/days/4/transport-entries`, { mode: 'flight', fromCityId: 'cairo', toCityId: L.city, amount: 1000, currency: 'EGP' });
  }
  x.I3 = await itin(c.U1, 'Sixty Days in Cairo', 10, Array.from({ length: 60 }, (_, i) => ({ cityId: 'cairo', notes: `Day ${i + 1}`, activities: [act(`Explore Cairo – day ${i + 1}`, 'Cairo')] })), 'public');
  x.I3c = idOf(await c.U2.post(`/itineraries/public/${x.I3}/clone`));
  x.I4 = await itin(c.U1, 'Budget Check Trip', 5, [
    { cityId: 'cairo', notes: 'Budget day 1', activities: [act('Guided city tour', 'Cairo', [700, 'EGP'])] },
    { cityId: L.city, notes: 'Budget day 2' },
  ]);
  await c.U1.post(`/itineraries/${x.I4}/days/1/budget-entries`, { category: 'food', amount: 500, currency: 'EGP' });
  await c.U1.post(`/itineraries/${x.I4}/days/1/budget-entries`, { category: 'accommodation', amount: 2000, currency: 'EGP' });
  await c.U1.post(`/itineraries/${x.I4}/days/1/budget-entries`, { category: 'local_transportation', amount: 300, currency: 'EGP' });
  await c.U1.post(`/itineraries/${x.I4}/days/2/transport-entries`, { mode: 'train', fromCityId: 'cairo', toCityId: L.city, amount: 1000, currency: 'EGP' });
  x.I5 = await itin(c.U1, 'Mixed Currency Trip', 7, [{ cityId: 'cairo', notes: 'One day', activities: [act('Hot-air balloon booking', 'Cairo', [50, 'USD'])] }]);
  await c.U1.post(`/itineraries/${x.I5}/days/1/budget-entries`, { category: 'food', amount: 1000, currency: 'EGP' });
  x.I6 = await itin(c.U5, 'Weekend in Cairo', 14, [{ cityId: 'cairo', notes: 'Short trip', activities: [act('Citadel visit', 'Cairo')] }, { cityId: 'cairo', notes: 'Day 2', activities: [act('Al-Azhar Park', 'Cairo')] }], 'public');
  x.I7 = await itin(c.U2, 'Cairo Food Tour', 15, [{ cityId: 'cairo', notes: 'Street food', activities: [act('Koshary tasting', 'Downtown')] }], 'public');
  const i4 = await c.U1.get(`/itineraries/${x.I4}/budget`).catch(() => null);
  log(`  I1–I7 + I3c (U2 clone of the 60-day I3). I4 budget: ${i4 ? JSON.stringify(i4.totalsByCurrency ?? i4.total ?? '') : 'see page'}`);

  // ---- blog
  step('Blog P1–P15, C1, L1');
  const post = async (cl: Client, title: string, body: string, tags: string[], status = 'published', images: string[] = []) => {
    const id = idOf(await cl.post('/posts', { title, body, status, tags }));
    for (const f of images) await cl.upload(`/posts/${id}/images`, path.join(FILES, f));
    return id;
  };
  x.P1 = await post(c.U1, 'Draft: Street food guide', 'Notes for a street food guide – koshary, ful and taameya.', ['cairo', 'food'], 'draft', ['image-5.jpg']);
  x.P2 = await post(c.U1, 'Sailing the Nile at sunset', 'Our felucca ride on the Nile was the highlight of the week. Here is how we planned it and what it cost.', ['egypt', 'nile'], 'published', ['valid.jpg', 'valid.png']);
  x.P3 = await post(c.U2, 'Three days in Cairo', 'A short Cairo itinerary that fits a long weekend.', ['cairo']);
  x.P15 = await post(c.U5, 'My first trip abroad', 'A few lessons from my first trip.', ['tips']);
  await c.U2.post(`/posts/${x.P2}/comments`, { content: 'Beautiful photos – which company did you book with?' }); // C1
  await c.U2.put(`/posts/${x.P2}/like`); // L1
  await c.U5.post(`/posts/${x.P2}/comments`, { content: 'Adding this to my list!' });
  await c.B1.post(`/posts/${x.P2}/comments`, { content: 'Spam: visit my page for cheap trips!!!' }); // C2 (reported)
  await c.B2.post(`/posts/${x.P3}/comments`, { content: 'This is off-topic and rude.' }); // C3 (direct moderation)

  // P4–P14: "Luxor" search set; score = likes + comments; P13 and P14 tie (P13 older)
  const authors = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'U6'];
  const scores = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1];
  const pool = ['U1', 'U2', 'U5', 'U7', ...BLOGGERS.map((_, i) => `B${i + 1}`)];
  for (let i = 0; i < 11; i++) {
    const k = `P${i + 4}`;
    x[k] = await post(c[authors[i]], `Luxor tip #${i + 1}: ${['temples at dawn', 'west bank by bike', 'balloon ride', 'felucca to Banana Island', 'Karnak sound & light', 'Valley of the Kings tickets', 'where to eat', 'Luxor Museum', 'souq bargaining', 'Medinet Habu', 'quiet Luxor corners'][i]}`,
      `Practical notes from Luxor (${i + 1}/11). Luxor rewards early starts and comfortable shoes.`, ['luxor', 'egypt'], 'published', i === 0 ? ['image-6.jpg'] : []);
    const others = pool.filter((p) => p !== authors[i]);
    const likes = scores[i] - Math.floor(scores[i] / 3);
    for (let j = 0; j < likes; j++) await c[others[j]].put(`/posts/${x[k]}/like`);
    for (let j = 0; j < scores[i] - likes; j++) await c[others[others.length - 1 - j]].post(`/posts/${x[k]}/comments`, { content: 'Thanks, very useful for Luxor!' });
  }
  await col('posts').updateOne({ _id: oid(x.P13) }, { $set: { createdAt: new Date(Date.now() - 2 * dayMs) } });
  log('  P1 draft (2 tags, 1 image); P2 (egypt, nile, 2 images) + C1/L1 by U2; 11 Luxor posts scored 10…2,1,1');

  // ---- reports, moderation, admin history
  step('Admin: U3 suspended, reports REP1–REP4, audit history');
  await admin.patch(`/admin/accounts/${x.U3}/suspend`, { reason: 'Evaluation: suspended traveler (ACC-S03)' });
  const p2 = await col('posts').findOne({ _id: oid(x.P2) });
  const c2 = p2!.comments.find((cm: any) => String(cm.authorId) === x.B1);
  const p3 = await col('posts').findOne({ _id: oid(x.P3) });
  x.C2 = String(c2._id);
  x.C3 = String(p3!.comments.find((cm: any) => String(cm.authorId) === x.B2)._id);
  const rv = await col('reviews').findOne({ userId: oid(x.B3) });
  x.RV_REPORTED = String(rv!._id);
  await c.U2.post('/reports', { targetType: 'post', targetId: x.P5, reason: 'Misleading information about ticket prices' }); // REP1
  await c.U1.post('/reports', { targetType: 'comment', targetId: x.C2, reason: 'Spam link in comment' }); // REP2
  await c.U7.post('/reports', { targetType: 'review', targetId: x.RV_REPORTED, reason: 'Review seems fake' }); // REP3
  await c.U6.post('/reports', { targetType: 'itinerary', targetId: x.I7, reason: 'Copied content' }); // REP4
  const audits = await col('auditlogs').countDocuments({}).catch(() => 0);
  log(`  4 open reports by U2, U1, U7, U6; P6 and C3 left unreported (MOD1); audit log entries: ${audits}`);

  // ---- notifications check (NOT1)
  await sleep(5000);
  const notes = await col('notifications').find({ userId: x.U1 }).toArray();
  const types = [...new Set(notes.map((n) => n.type))];
  log(`  U1 notifications: ${notes.length} (${types.join(', ')})`);

  // ---- test files + handout
  step('IMG + accounts handout');
  const big = makeBigJpeg();
  log(`  big.jpg ${(readFileSync(big).length / 1024 / 1024).toFixed(1)} MB`);
  const utc = (local: string, offsetH: number) => new Date(Date.parse(`${local}Z`) - offsetH * 3_600_000).toISOString().replace('.000Z', 'Z');
  writeFileSync(path.join(OUT, 'seed-ids.json'), JSON.stringify({ date: D, luxorSubstitution: substitution, ...x }, null, 2));
  writeFileSync(path.join(OUT, 'EVALUATION_ACCOUNTS.md'), handout(x, L, substitution, { f7: { depLocal: f7.dep, depUtc: utc(f7.dep, 0), arrLocal: f7.arr, arrUtc: utc(f7.arr, 9) } }));
  log(`  wrote docs/evaluation/EVALUATION_ACCOUNTS.md and seed-ids.json`);
  log('\n✔ Seed complete. Right before the slot run: npm run eval:reapply');
}

function handout(x: Ctx, L: any, substitution: string | null, t: any) {
  const row = (id: string, email: string, role: string, note: string) => `| ${id} | \`${email}\` | ${role} | ${note} |`;
  return `# Evaluation accounts and seed data (D = ${D})

Generated by \`npm run seed:eval -- --date=${D}\`. All passwords: **\`${PASSWORD}\`** (unless noted).
${substitution ? `\n> **Reference data note:** ${substitution}\n` : ''}
## Accounts

| ID | Email | Role | Notes |
|---|---|---|---|
| A1 | admin from \`backend/.env\` (ADMIN_EMAIL) | admin | Seeded admin, no registration path |
${(Object.keys(ACCOUNTS) as Key[]).map((k) => row(k, ACCOUNTS[k].email, 'traveler', ACCOUNTS[k].note)).join('\n')}
${(Object.keys(MODS) as (keyof typeof MODS)[]).map((k) => row(k, MODS[k].email, `${MODS[k].type} moderator`, `Assigned to ${MODS[k].of} only`)).join('\n')}
${BLOGGERS.map((b, i) => row(`B${i + 1}`, b.email, 'traveler', 'Blog author (P4–P14), reviewer')).join('\n')}

**Prepared for live use (not seeded):**
- NEW-MOD: \`newmod${DOMAIN}\`, temporary password \`TempMod@2026\` (must change on first login)
- Live registration: \`newtraveler${DOMAIN}\` / \`Travel2026\`
- AL3 (create live): name **Desert Wings**, code **DW**, country Egypt, logo \`docs/evaluation/test-files/airline-logo.png\`
- H3 (create live): **Giza Pyramids Lodge**, Cairo, Egypt, address *3 Alexandria Desert Road, Giza*, photo \`docs/evaluation/test-files/hotel-photo.jpg\`

## Flights (airlines: AL1 Nile Airways NL · AL2 Sahara Air SR · AL4 Oasis Air OA)

| ID | Flight | Route | Departs (local) | Notes |
|---|---|---|---|---|
| F1 | NL501 | CAI → ${L.airport} | ${day(5)} 08:00 | Economy 1,000 EGP, Business 2,000 EGP |
| F2 | NL502 | ${L.airport} → CAI | ${day(9)} | Return |
| F3 | NL503 | CAI → LHR | ${day(6)} 10:00 | Exactly 1 Economy seat |
| F4 | NL504 | CAI → RUH | ${day(5)} 13:30 | FB1 (U1), FB3 (U2); schedule changed once (13:00 → 13:30) |
| F5 | NL505 | CAI → CDG | ${day(10)} 09:00 | FB5 (U2); HOLD-F5 via \`eval:reapply\` |
| F6 | NL506 | CAI → JFK | ${day(-3)} 01:00 | Departed; FB6 (U1) Past |
| F7 | NL507 | LHR → HND | ${t.f7.depLocal.replace('T', ' ')} Europe/London = **${t.f7.depUtc}** | Arrives ${t.f7.arrLocal.replace('T', ' ')} Asia/Tokyo = **${t.f7.arrUtc}** |
| F8 | SR801 | DXB → LHR | ${day(7)} 08:00 | AL2 (cross-ownership test with M1) |
| F9 | OA901 | DXB → FRA | ${day(6)} 09:00 | AL4; FB4 (U6) |
| F10 | SR810 | FRA → CAI | ${day(5)} 06:00 | Itinerary flight search (origin FRA) |
| F11 | SR811 | CAI → FRA | ${day(8)} 15:00 | Itinerary flight search return |
| EMPTY | – | CAI → HND | ${day(5)} | No flights on this route |

Bookings: FB1 U1/F4 Confirmed · FB2 U1 Cancelled · FB3 U2/F4 1,000 EGP Confirmed (cancel on D → 50% = 500) · FB4 U6/F9 · FB5 U2/F5 · FB6 U1/F6 Past · FB7 U2 Expired.

## Hotels

- **H1 Nile View Hotel**, Cairo (M3): check-in 14:00 / out 12:00; tiers 7d 100% · 3d 50% · 1d 20%.
  R1 101 1,000 · R2 102 1,500 · R3 103 1,200 · R4 104 (HB5 ${day(6)}→${day(7)}) · R5 105 blocked ${day(5)}…${day(8)} · R6 106 2,000 never reserved · R7 107 2,000 (past HB1) · R8 108 900 (HB4 ${day(5)}→${day(6)}).
- **H2 Zamalek Garden Inn**, Cairo (M4): Room 201/202, 800/night, no reviews.
- **H4 ${L.hotel}**, ${L.hotelCity}: rooms free ${day(7)}…${day(9)}.

Bookings: HB1 U1 Completed (no review yet) · HB2 U1 R1 ${day(20)}→${day(22)} · HB3 Expired · HB4 U2 R8 900 (cancel on D → 450) · HB5 U2 R4 · HB6 U1 Cancelled. RV1: 11 reviews on H1 (one by U5).

## Itineraries
I1 U1 private (Cairo, Cairo, ${L.cityName}, ${L.cityName}, from ${day(5)}) · I2 U1 public "Nile Highlights in Five Days" · I3 U1 public 60 days + I3c (U2 clone) · I4 U1 4,500 EGP budget · I5 U1 1,000 EGP + 50 USD · I6 U5 public · I7 U2 public (reported).

## Blog, reports, admin
P1 U1 draft · P2 U1 published (egypt, nile, 2 images; C1 + L1 by U2, comment by U5, C2 by B1) · P3 U2 · P4–P14 search "Luxor" (scores 10…2, P13 = P14 = 1, P14 newer) · P15 U5.
Reports: REP1 post P5 (U2) · REP2 comment C2 (U1) · REP3 a review on H1 (U7) · REP4 itinerary I7 (U6). MOD1: post P6 and comment C3 (on P3) not reported.

## Right before the slot
1. \`stripe listen --events payment_intent.succeeded,payment_intent.payment_failed,payment_intent.canceled --forward-to localhost:3000/api/payments/webhook\`
2. \`npm run eval:reapply\` → U4 locked for 15 min, HOLD-F5 pending for 10 min.
3. S1: log in as U2 in a browser, then \`npm run eval:reapply -- --idle=${ACCOUNTS.U2.email}\` and refresh the page.
4. FXF: set \`FXRATES_API_URL=http://127.0.0.1:9/latest\` in backend/.env, restart, then \`POST /api/fx/refresh\` as admin (Swagger) → \`cached_fallback / provider_unavailable\`; the budget page keeps the cached rates and their date. Remove the line afterwards.
5. Reset after the evaluation: \`npm run seed:eval -- --date=${D} --reset\`.
`;
}

// ---------------------------------------------------------------- main
await mongoose.connect(uri!);
db = mongoose.connection.db!;
try {
  if (!existsSync(FILES)) mkdirSync(FILES, { recursive: true });
  if (mode === 'reset') await reset();
  else if (mode === 'reapply') await reapply();
  else await seed();
} catch (e) {
  console.error(`\n✖ ${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
