import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Party, Item, Entry } from './models.js';

const app = express();
app.use(express.json({ limit: '2mb' }));
let db;
const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
const wrap = fn => (q, r, next) => fn(q, r).then(d => r.json(d)).catch(next);
const num = (v, min = 0) => { const n = Number(v || 0); if (!Number.isFinite(n) || n < min) fail('Sahi number likhein'); return n; };
const str = v => String(v ?? '').trim();
const unit = v => str(v).toUpperCase() === 'KG' ? 'KG' : str(v);

app.use(async (q, r, next) => {
  try {
    if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) fail('Server environment variables missing', 500);
    db ||= mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await db; next();
  } catch (e) { db = null; next(e); }
});
app.get('/api/health', wrap(async () => { await mongoose.connection.db.admin().ping(); return { database: 'connected' }; }));

app.post('/api/newsletter', wrap(async q => {
  const { email, consent, action } = q.body || {};
  const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (address.length > 254 || !/^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(address))
    fail('Enter a valid email address.');
  const list = mongoose.connection.db.collection('newsletter');
  if (action === 'unsubscribe') {
    await list.deleteOne({ _id: address });
  } else {
    if (action !== 'subscribe' || consent !== true) fail('Please confirm email consent.');
    await list.updateOne({ _id: address }, {
      $setOnInsert: { consent: true, subscribedAt: new Date(), source: 'home' }
    }, { upsert: true });
  }
  return { ok: true };
}));

async function authenticateUser(username, password) {
  const u = await User.findOne({ username: str(username).toLowerCase() });
  if (u?.lockUntil > Date.now()) fail('Bohot ghalat koshishein. 15 minute baad try karein.', 429);
  if (!u || !(await bcrypt.compare(str(password), u.hash))) {
    if (u) await User.updateOne({ _id: u._id }, u.fails >= 4 ? { fails: 0, lockUntil: Date.now() + 900000 } : { $inc: { fails: 1 } });
    fail('Username ya password ghalat hai', 401);
  }
  await User.updateOne({ _id: u._id }, { fails: 0, lockUntil: null });
  if (!u.approved) fail('Account abhi approve nahi hua', 403);
  return u;
}

async function requireAdmin(q, r, next) {
  try {
    const payload = jwt.verify((q.headers.authorization || '').slice(7), process.env.JWT_SECRET);
    if (payload.role !== 'admin') return r.status(403).json({ error: 'Admin access required' });
    if (!(await User.exists({ _id: payload.id, role: 'admin', approved: true }))) return r.status(403).json({ error: 'Admin access required' });
    q.uid = payload.id;
    next();
  } catch {
    r.status(401).json({ error: 'Admin login zaroori hai' });
  }
}

const toAdminUser = u => ({
  _id: u._id,
  name: u.name,
  email: u.email || '',
  username: u.username,
  shop: u.shop,
  mobile: u.mobile || '',
  address: u.address || '',
  cnicLast4: u.cnicLast4 || '',
  role: u.role || 'owner',
  approved: Boolean(u.approved),
  createdAt: u.createdAt || u._id.getTimestamp()
});

app.post('/api/register', wrap(async ({ body: b }) => {
  if (str(b.password).length < 12) fail('Password kam az kam 12 characters ka ho');
  const email = str(b.email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Sahi email address likhein');
  const cnic = str(b.cnic).replace(/-/g, '');
  if (!/^\d{13}$/.test(cnic)) fail('CNIC ke 13 digits likhein');
  if (!/^data:(image\/(png|jpeg)|application\/pdf);base64,/.test(b.doc) || b.doc.length > 1400000) fail('PDF, JPG ya PNG document (max 1 MB) lagayein');
  const first = !(await User.exists({ role: { $ne: 'admin' } }));
  if (await User.countDocuments({ approved: false, role: { $ne: 'admin' } }) >= 20) fail('Bohot zyada pending requests hain', 429);
  await User.create({ username: str(b.username), email, hash: await bcrypt.hash(str(b.password), 12), name: str(b.name), shop: str(b.shop), mobile: str(b.mobile), address: str(b.address), cnicLast4: cnic.slice(-4), doc: b.doc, role: 'owner', approved: first });
  return { message: first ? 'Account ban gaya. Ab login karein.' : 'Request mil gayi. Approval ka intezar karein.' };
}));
app.post('/api/login', wrap(async ({ body: b }) => {
  const u = await authenticateUser(b.username, b.password);
  return { token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '8h' }) };
}));

const adminRouter = express.Router();
adminRouter.post('/login', wrap(async ({ body: b }) => {
  const u = await authenticateUser(b.username, b.password);
  if (u.role !== 'admin') fail('Admin access required', 403);
  return { token: jwt.sign({ id: u.id, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '8h' }) };
}));
adminRouter.use(requireAdmin);
adminRouter.get('/users', wrap(async () => {
  const users = await User.find({}, '-hash -fails -lockUntil -doc').sort('-createdAt -_id');
  const mapped = users.map(toAdminUser);
  return { pending: mapped.filter(u => !u.approved), approved: mapped.filter(u => u.approved) };
}));
adminRouter.post('/users/:id/approve', wrap(async q => {
  const res = await User.updateOne({ _id: q.params.id, role: { $ne: 'admin' }, approved: false }, { approved: true });
  if (!res.matchedCount) fail('Pending user nahi mila', 404);
  return { ok: true, message: 'User approve ho gaya' };
}));
adminRouter.post('/users/:id/reject', wrap(async q => {
  const res = await User.deleteOne({ _id: q.params.id, role: { $ne: 'admin' }, approved: false });
  if (!res.deletedCount) fail('Pending user nahi mila', 404);
  return { ok: true, message: 'Request reject aur delete ho gayi' };
}));
adminRouter.use((q, r) => r.status(404).json({ error: 'API route nahi mila' }));
app.use('/api/admin', adminRouter);

app.use('/api', async (q, r, next) => {
  try { q.uid = jwt.verify((q.headers.authorization || '').slice(7), process.env.JWT_SECRET).id; if (!(await User.exists({ _id: q.uid, approved: true }))) throw 0; next(); }
  catch { r.status(401).json({ error: 'Dobara login karein' }); }
});

app.get('/api/data', wrap(async q => {
  const f = { owner: q.uid };
  const [user, parties, items, entries] = await Promise.all([User.findById(q.uid, '-hash -fails -lockUntil -cnicLast4'), Party.find(f).sort('name'), Item.find(f).sort('name'), Entry.find(f).sort('-date -createdAt')]);
  return { user, parties, items, entries };
}));
app.put('/api/settings', wrap(async ({ uid, body: b }) => {
  await User.findByIdAndUpdate(uid, { name: str(b.name), shop: str(b.shop), kgPerMaund: num(b.kgPerMaund, 1) }, { runValidators: true });
  return { ok: true };
}));
app.post('/api/parties', wrap(({ uid, body: b }) => Party.create({ owner: uid, name: str(b.name), category: b.category, mobile: str(b.mobile), address: str(b.address) })));
app.delete('/api/parties/:id', wrap(async q => {
  const f = { owner: q.uid, party: q.params.id };
  if (await Entry.exists(f)) fail('Is party ki entries mojood hain');
  await Party.deleteOne({ _id: q.params.id, owner: q.uid }); return { ok: true };
}));
app.post('/api/items', wrap(({ uid, body: b }) => Item.create({ owner: uid, name: str(b.name), unit: unit(b.unit), qty: num(b.qty), cost: num(b.cost) })));

async function move(Model, id, owner, field, delta, session) {
  if (!delta) return;
  const filter = { _id: id, owner };
  if (field === 'qty' && delta < 0) filter.qty = { $gte: -delta };
  const res = await Model.updateOne(filter, { $inc: { [field]: delta } }, { session });
  if (!res.matchedCount) fail(field === 'qty' ? 'Stock kam hai' : 'Party nahi mili');
}

async function apply(uid, b, session, _id, oldKgm) {
    const { kgPerMaund } = await User.findById(uid).session(session);
    const kgm = oldKgm || kgPerMaund;
    const e = { _id, input: { ...b, kgm }, owner: uid, type: b.type, date: b.date, notes: str(b.notes), dBal: 0, dQty: 0 };
    const kg = num(b.maund) * kgm + num(b.kg);
    const gross = Math.round(kg / kgm * num(b.rate));
    const net = gross - ['bardana', 'labour', 'transport', 'deductions'].reduce((t, k) => t + num(b[k]), 0);
    const paid = num(b.paid);
    const party = ['purchase', 'sale', 'payment'].includes(b.type) && await Party.findOne({ _id: b.party, owner: uid }).session(session);
    if (party) e.party = party._id;
    if (['purchase', 'sale'].includes(b.type) && (!party || kg <= 0 || net < 0)) fail('Party, wazan aur rate check karein');
    if (b.type === 'purchase') {
      const [lot] = await Item.create([{ owner: uid, name: `${str(b.crop)} (${party.name}, ${str(b.date)})`, unit: 'KG', qty: kg, cost: net / kg }], { session });
      Object.assign(e, { item: lot._id, title: lot.name, amount: net, dQty: kg, dBal: paid - net });
    } else if (b.type === 'sale' || b.type === 'wastage') {
      const item = await Item.findOne({ _id: b.item, owner: uid }).session(session);
      const q = b.type === 'sale' || item?.unit === 'KG' ? kg : num(b.units);
      if (!item || q <= 0 || (b.type === 'sale' && item.unit !== 'KG')) fail('Item aur quantity check karein');
      const cost = Math.round(q * item.cost);
      await move(Item, item._id, uid, 'qty', -q, session);
      Object.assign(e, { item: item._id, title: item.name, dQty: -q, amount: b.type === 'sale' ? net : cost, profit: b.type === 'sale' ? net - cost : -cost });
      if (b.type === 'sale') e.dBal = net - paid;
    } else if (b.type === 'expense') {
      Object.assign(e, { title: str(b.category), scope: b.scope, amount: num(b.amount, 1) });
      if (e.scope === 'Shop') e.profit = -e.amount;
    } else if (b.type === 'payment' && party) {
      const amount = num(b.amount, 1);
      Object.assign(e, { title: `${b.direction}: ${party.name}`, amount, dBal: b.direction === 'Received' ? -amount : amount });
    } else fail('Ghalat entry');
    if (e.party) await move(Party, e.party, uid, 'balance', e.dBal, session);
    await Entry.create([e], { session });
}
async function reverse(uid, id, session) {
  const e = await Entry.findOneAndDelete({ _id: id, owner: uid }, { session });
  if (!e) fail('Entry nahi mili', 404);
  if (e.party) await move(Party, e.party, uid, 'balance', -e.dBal, session);
  if (e.type === 'purchase') {
    if (await Entry.exists({ item: e.item }).session(session)) fail('Pehle is lot ki sale/wastage delete karein');
    await Item.deleteOne({ _id: e.item }, { session });
  } else if (e.item) await move(Item, e.item, uid, 'qty', -e.dQty, session);
  return e;
}
const tx = fn => mongoose.connection.transaction(fn).then(() => ({ ok: true }));
app.post('/api/entries', wrap(q => tx(s => apply(q.uid, q.body, s))));
app.put('/api/entries/:id', wrap(q => tx(async s => { const old = await reverse(q.uid, q.params.id, s); await apply(q.uid, q.body, s, q.params.id, old.input?.kgm); })));
app.delete('/api/entries/:id', wrap(q => tx(s => reverse(q.uid, q.params.id, s))));
app.get('/api/entries', wrap(({ uid, query: q }) => {
  const f = { owner: uid };
  for (const k of ['type', 'scope', 'item']) if (q[k]) f[k] = str(q[k]);
  if (q.from || q.to) f.date = { ...(q.from && { $gte: str(q.from) }), ...(q.to && { $lte: str(q.to) }) };
  return Entry.find(f).sort('-date -createdAt');
}));
app.put('/api/parties/:id', wrap(async ({ uid, params, body: b }) => {
  await Party.updateOne({ _id: params.id, owner: uid }, { name: str(b.name), category: b.category, mobile: str(b.mobile), address: str(b.address) }, { runValidators: true });
  return { ok: true };
}));
app.put('/api/items/:id', wrap(async ({ uid, params, body: b }) => {
  const used = await Entry.exists({ owner: uid, item: params.id });
  const change = used ? { name: str(b.name) } : { name: str(b.name), unit: unit(b.unit), qty: num(b.qty), cost: num(b.cost) };
  await Item.updateOne({ _id: params.id, owner: uid }, change, { runValidators: true });
  return { message: used ? 'Sirf naam badla: is item ki entries mojood hain' : 'Ho gaya' };
}));
app.delete('/api/items/:id', wrap(async q => {
  if (await Entry.exists({ owner: q.uid, item: q.params.id })) fail('Is item ki entries mojood hain, delete nahi ho sakta');
  await Item.deleteOne({ _id: q.params.id, owner: q.uid }); return { ok: true };
}));

app.use('/api', (q, r) => r.status(404).json({ error: 'API route nahi mila' }));
app.use((err, q, r, next) => {
  const status = err.status || (err.code === 11000 ? 409 : ['ValidationError', 'CastError'].includes(err.name) ? 400 : 500);
  if (status === 500) console.error(err.message);
  r.status(status).json({ error: err.code === 11000 ? 'Username pehle se mojood hai' : status === 500 ? 'Server error: database settings check karein' : err.message });
});
export default app;
