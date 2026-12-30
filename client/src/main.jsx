import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, NavLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import './style.css';
import { AnalyticsPreferences, PageMetadata, PublicAnalytics, trackPublicClick } from './public-analytics.jsx';

async function request(path, method = 'GET', body, tokenKey = 'token', expiredTo = '/login?expired', allowAuth401 = false) {
  const res = await fetch('/api/' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem(tokenKey) }, body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: 'Server se rabta nahi hua' }));
  if ((res.status === 401 || (tokenKey === 'adminToken' && res.status === 403)) && !allowAuth401) { localStorage.removeItem(tokenKey); location.href = expiredTo; }
  if (!res.ok) throw new Error(data.error || 'Error');
  return data;
}
const api = (path, method = 'GET', body) => request(path, method, body, 'token', '/login?expired', path === 'login');
const adminApi = (path, method = 'GET', body) => request(path, method, body, 'adminToken', '/admin/login?expired', path === 'admin/login');
const pkr = n => 'PKR ' + Math.round(n || 0).toLocaleString('en-PK');
const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
const today = () => new Date().toLocaleDateString('en-CA');

function Form({ fields, submit, label, initial = {} }) {
  const start = () => Object.fromEntries(fields.map(([k, , t]) => [k, initial[k] ?? (Array.isArray(t) ? '' : t === 'date' ? today() : '')]));
  const [v, set] = useState(start), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  async function send(e) {
    e.preventDefault(); setBusy(true); setMsg('');
    try { const r = await submit(v); setMsg(r?.message || 'Ho gaya'); if (!initial.keep) set(start()); }
    catch (x) { setMsg(x.message); }
    setBusy(false);
  }
  return <form onSubmit={send}>{fields.map(([k, name, type = 'text', optional]) => <label key={k}>{name}
    {Array.isArray(type)
      ? <select required value={v[k]} onChange={e => set({ ...v, [k]: e.target.value })}><option value="">Select</option>{type.map(o => <option key={o[0] || o} value={o[0]?.length > 1 && Array.isArray(o) ? o[0] : o}>{Array.isArray(o) ? o[1] : o}</option>)}</select>
      : type === 'file' ? <input type="file" required accept=".pdf,.png,.jpg,.jpeg" onChange={e => { const r = new FileReader(); r.onload = () => set(o => ({ ...o, [k]: r.result })); if (e.target.files[0]) r.readAsDataURL(e.target.files[0]); }} />
      : <input type={type} required={!optional} min={type === 'number' ? 0 : undefined} step="any" value={v[k]} onChange={e => set({ ...v, [k]: e.target.value })} />}
  </label>)}<button className="primary" disabled={busy}>{busy ? 'Please wait...' : label}</button><p role="status">{msg}</p></form>;
}

const Header = ({ to, text, marketing = false }) => <header><b><img src="/logo.png" alt="" />GALLA MANDI</b>{marketing ? <a className="btn" href={to}>{text}</a> : <Link className="btn" to={to}>{text}</Link>}</header>;
const Public = ({ title, children, marketing = false }) => <><Header to="/login" text="Owner Login" marketing={marketing} /><main><small>Bucheki, Punjab</small><h1>{title}</h1>{children}</main></>;

function Newsletter() {
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget, data = new FormData(form);
    setBusy(true);
    setStatus('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.get('email'), consent: data.has('consent'), action: remove ? 'unsubscribe' : 'subscribe' })
      });
      if (!res.ok || (await res.json()).ok !== true) {
        setStatus(res.status === 400 ? 'Check your email address and consent.' : 'Could not save your preference. Please retry.');
        return;
      }
      form.reset();
      setStatus(remove ? 'You are unsubscribed.' : 'Thank you! You have successfully subscribed.');
    } catch {
      setStatus('Could not save your preference. Please retry.');
    } finally { setBusy(false); }
  }
  return <form id="updates" aria-labelledby="updates-title" onSubmit={submit} onChange={() => setStatus('')}>
    <h2 id="updates-title" style={{marginTop:0}}>{remove ? 'Unsubscribe from Galla Mandi updates' : 'Get Galla Mandi Updates'}</h2>
    {!remove && <p>Subscribe for free demos, new features and special offers.</p>}
    <label style={{fontSize:16}}>Email address
      <input type="email" name="email" autoComplete="email" placeholder="Enter your email address" required maxLength={254} disabled={busy} />
    </label>
    {!remove && <label style={{display:'flex',alignItems:'center',gap:8,fontSize:14}}>
      <input type="checkbox" name="consent" required disabled={busy} style={{width:18,height:18,margin:0,flexShrink:0}} />
      I agree to receive promotional emails from Galla Mandi.
    </label>}
    <button className="primary" disabled={busy}>{busy ? 'Saving...' : remove ? 'Unsubscribe' : 'Subscribe'}</button>
    <button type="button" disabled={busy} onClick={() => { setRemove(!remove); setStatus(''); }}>{remove ? 'Back to subscribe' : 'Unsubscribe'}</button>
    <div role="status">{status}</div>
    {!remove && <small>You can unsubscribe here at any time. <a className="policy-link" href="/privacy">Privacy Policy</a></small>}
  </form>;
}

const glyphs = {
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  book: 'M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 19a2 2 0 0 1 2-2h14M9 3v14m4-9h3',
  box: 'm12 2 9 5v10l-9 5-9-5V7l9-5Zm0 20V12L3 7m9 5 9-5M7.5 4.5l9 5V13',
  chart: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm3-3v5m8-5v5M3 10h18m-12 5 2 2 4-4',
  phone: 'M5 3h3l2 5-2 2a16 16 0 0 0 6 6l2-2 5 2v3q0 2-2 2A18 18 0 0 1 3 5q0-2 2-2Z',
  arrow: 'M4 12h16m-6-6 6 6-6 6'
};
function Mark({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={glyphs[name]} /></svg>;
}

function Demo() {
  function requestDemo(e) {
    e.preventDefault();
    const input = e.currentTarget.elements.phone;
    const number = input.value.replace(/[ ()-]/g, '');
    if (!/^(?:03\d{9}|923\d{9}|\+[1-9]\d{7,14})$/.test(number)) {
      input.setCustomValidity('Enter a Pakistani mobile number (03XXXXXXXXX) or use + and your country code.');
      input.reportValidity();
      return;
    }
    const message = 'Assalam-o-Alaikum! I would like to book a free live demo of Galla Mandi. My WhatsApp number is ' + number + '.';
    trackPublicClick('whatsapp_click');
    window.open('https://wa.me/923019897728?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
  }
  return <form id="demo" aria-labelledby="demo-title" onSubmit={requestDemo}>
    <div><h2 id="demo-title">Book Your Free Live Demo</h2>
      <p id="demo-help">Send your request on WhatsApp to arrange a time.</p></div>
    <div className="gm-fields">
      <label><Mark name="phone" size={18} /><input type="tel" name="phone" autoComplete="tel" required maxLength={24} placeholder="Enter WhatsApp Number" aria-label="Enter WhatsApp Number" aria-describedby="demo-help" onInput={e => e.target.setCustomValidity('')} /></label>
      <button className="gm-button solid">Request Demo <Mark name="arrow" size={17} /></button>
    </div>
  </form>;
}

function Home() {
  useEffect(() => {
    if (location.hash === '#updates' || location.hash === '#demo') document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return <div className="gm-home">
    <header><div className="gm-bar">
      <b><img src="/logo.png" alt="" />GALLA MANDI</b>
      <div className="gm-actions"><a className="gm-button outline" href="#demo">Book Free Demo</a><a className="gm-button" href="/login">Owner Login</a></div>
    </div></header>
    <main>
      <section className="gm-hero">
        <div className="gm-location"><Mark name="pin" size={16} />Bucheki, Punjab</div>
        <h1>Bringing Mandi Business to Digital.</h1>
        <p>A private digital khata for grain-market shop owners and Arhtias in Bucheki, District Nankana Sahib, Punjab.</p>
        <div className="gm-actions">
          <a className="gm-button solid" href="#demo"><Mark name="calendar" size={18} />Book Free Demo</a>
          <a className="gm-button" href="/signup" onClick={() => trackPublicClick('restricted_signup_click')}>Restricted Sign Up</a>
        </div>
        <div className="gm-links"><a href="/pricing">Pricing</a><a href="/refund-policy">Refund Policy</a><a href="/privacy">Privacy</a><a href="/about">About</a></div>
      </section>
      <div className="gm-cards">
        {[
          ['book', 'Digital Khata', 'Track advances, payments and running balances.'],
          ['box', 'Inventory by lot', 'Check purchase costs and see how much stock remains in each lot.'],
          ['chart', 'Reporting', 'Review your shop’s totals in PKR.']
        ].map(([icon, title, text]) => <article key={icon}><span><Mark name={icon} size={23} /></span><h2>{title}</h2><p>{text}</p></article>)}
      </div>
      <Demo />
      <Newsletter />
    </main>
  </div>;
}
function Login() {
  const go = useNavigate();
  return <Public title="Welcome back">{location.search === '?expired' && <p className="error">Session khatam ho gaya. Dobara login karein.</p>}<Form label="Log in" fields={[['username', 'Username'], ['password', 'Password', 'password']]} submit={async v => { localStorage.setItem('token', (await api('login', 'POST', v)).token); go('/dashboard'); }} /><Link className="btn" to="/signup">Request owner access</Link></Public>;
}
function Signup() {
  const [first, setFirst] = useState();
  return first
    ? <Public title="Verify your identity"><p>Step 2 of 2. Manual review, no OTP. Only the last 4 CNIC digits are stored.</p><Form key="step2" label="Submit for review" fields={[['cnic', 'CNIC number (XXXXX-XXXXXXX-X)'], ['address', 'Shop address'], ['doc', 'Supporting shop document (max 1 MB)', 'file']]} submit={v => api('register', 'POST', { ...first, ...v })} /></Public>
    : <Public title="Request owner access"><p>Step 1 of 2.</p><Form key="step1" label="Continue to verification" fields={[['name', 'Owner name'], ['shop', 'Shop name'], ['email', 'Email address', 'email'], ['mobile', 'Mobile number', 'tel'], ['username', 'Unique username'], ['password', 'Strong password (12+ characters)', 'password']]} submit={async v => setFirst(v)} /></Public>;
}
const BackHome = () => <a className="btn" href="/">Back to home</a>;
const WhatsAppButton = () => <a className="btn primary" href="https://wa.me/923019897728" target="_blank" rel="noopener noreferrer" onClick={() => trackPublicClick('whatsapp_click')}>Contact on WhatsApp</a>;

const About = () => <Public title="Built for mandi shop owners" marketing><div className="card">A private digital khata and shop-management workspace for grain-market shop owners and Arhtias in Bucheki, District Nankana Sahib, Punjab, Pakistan.</div>{[['One private khata', 'Track party balances, advances and settlements.'], ['Grain tracked by lot', 'Record purchases, sales, deductions and stock loss.']].map(([a, b]) => <div className="card" key={a}><h3>{a}</h3>{b}</div>)}
  <div className="card"><h3>Support</h3><p><a href="tel:+923019897728">0301 9897728</a> (call or WhatsApp), Galla Mandi, Bucheki, District Nankana Sahib</p><WhatsAppButton /></div><BackHome /></Public>;

const Pricing = () => <Public title="Pricing" marketing>
  <p>Choose one plan for your shop.</p>
  <div className="grid pricing-cards">
    <section className="card"><h2>One-time plan</h2><p className="plan-price">PKR 15,000 one time</p></section>
    <section className="card"><h2>Monthly plan</h2><p className="plan-price">PKR 3,000 a month</p></section>
  </div>
  <div className="card"><p>Setup and training are included in both plans.</p><p>Payment by bank transfer.</p></div>
  <a className="btn primary" href="/about">Contact us</a><a className="btn" href="/refund-policy">Refund Policy</a><BackHome />
</Public>;

const RefundPolicy = () => <Public title="Refund Policy" marketing>
  <section className="card"><h2>One-time plan</h2><p>Full refund within 7 days of setup if the khata or calculator does not work for the shop.</p></section>
  <section className="card"><h2>Monthly plan</h2><p>Cancel any time before the renewal date. Used months are not refunded.</p></section>
  <section className="card"><h2>Data</h2><p>The shop receives a copy of its records before the account is closed.</p></section>
  <BackHome />
</Public>;

const Privacy = () => <Public title="Privacy Policy" marketing>
  <div className="card"><p>Your khata is visible only to your shop. We do not sell or share your records.</p></div>
  <section className="card"><h2>Website analytics</h2><p>With your permission, we use Google Analytics on public pages to measure visits and link clicks. Google Analytics uses cookies or similar identifiers. Shop records, signup forms, login and private workspace activity are not sent to Google Analytics.</p><p><a className="policy-link" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">How Google uses information from sites or apps that use its services</a>.</p><AnalyticsPreferences /></section><BackHome />
</Public>;
function Filtered({ query, scoped, version, Rows }) {
  const [f, set] = useState({}), [list, setList] = useState(), [err, setErr] = useState('');
  useEffect(() => { let on = true; setErr(''); api('entries?' + new URLSearchParams({ ...query, ...f })).then(l => on && setList(l)).catch(e => on && setErr(e.message)); return () => { on = false; }; }, [JSON.stringify(query), f, version]);
  const total = t => pkr(sum((list || []).filter(e => e.type === t), e => e.amount));
  return <><div className="grid">{[['from', 'From'], ['to', 'To']].map(([k, n]) => <label key={k}>{n}<input type="date" onChange={e => set({ ...f, [k]: e.target.value })} /></label>)}{scoped && <label>Expense scope<select onChange={e => set({ ...f, scope: e.target.value })}><option value="">All</option><option>Shop</option><option>Personal</option></select></label>}</div>
    {err ? <p className="error">{err}</p> : !list ? <p>Loading...</p> : <>{!query.type && !query.item && <p>Purchases {total('purchase')}<br />Sales {total('sale')}<br />Expenses {total('expense')}<br />Profit {pkr(sum(list, e => e.profit))}</p>}<Rows list={list} /></>}</>;
}
function Lot({ items, ...p }) {
  const { id } = useParams();
  const i = items.find(x => x._id === id);
  return <><h1>{i?.name || 'Lot history'}</h1>{i && <p>Cost per {i.unit}: {pkr(i.cost)}</p>}<Filtered query={{ item: id }} {...p} /></>;
}
function Workspace() {
  const [d, setD] = useState(), [err, setErr] = useState(''), [search, setSearch] = useState(''), [edit, setEdit] = useState(), [synced, setSynced] = useState(), go = useNavigate();
  const load = () => api('data').then(x => { setD(x); setErr(''); setSynced(new Date()); }).catch(e => setErr(e.message));
  useEffect(() => { if (localStorage.getItem('token')) load(); }, []);
  if (!localStorage.getItem('token')) return <Navigate to="/login" />;
  if (!d) return <main><p>{err || 'Loading shop overview...'}</p>{err && <button onClick={load}>Retry</button>}</main>;
  const { user, parties, items, entries } = d;
  const post = (path, extra = {}, method = 'POST') => async v => { await api(path, method, { ...v, ...extra }); await load(); };
  const remove = async path => { if (!confirm('Delete karna hai?')) return; try { await api(path, 'DELETE'); await load(); } catch (e) { alert(e.message); } };
  const of = t => entries.filter(e => e.type === t);
  const stock = i => i.unit === 'KG' ? `${Math.floor(i.qty / user.kgPerMaund)} Maund + ${+(i.qty % user.kgPerMaund).toFixed(2)} KG` : `${i.qty} ${i.unit}`;
  const partyOpts = parties.map(p => [p._id, p.name]), itemOpts = items.map(i => [i._id, `${i.name}: ${stock(i)}`]);
  const stats = [['Stock value', sum(items, i => i.qty * i.cost)], ['Purchases', sum(of('purchase'), e => e.amount)], ['Sales', sum(of('sale'), e => e.amount)], ['Shop expenses', sum(of('expense').filter(e => e.scope === 'Shop'), e => e.amount)], ['Estimated profit', sum(entries, e => e.profit)], ['Receivables', sum(parties, p => Math.max(p.balance, 0))], ['Payables', sum(parties, p => Math.max(-p.balance, 0))], ['Stock loss', sum(of('wastage'), e => e.amount)]];
  const Stats = <div className="grid">{stats.map(([a, b]) => <div className="card" key={a}>{a}<h3>{pkr(b)}</h3></div>)}</div>;
  const Rows = ({ list }) => <div className="card">{list.length ? list.map(e => <div className="row" key={e._id}><span><b>{e.title}</b><br /><small>{e.type}, {e.date.slice(0, 10)} {e.scope} {e.notes}</small></span><span>{pkr(e.amount)} <button onClick={() => { setEdit({ kind: e.type, rec: e }); go('/' + e.type); }}>Edit</button> <button onClick={() => remove('entries/' + e._id)}>Delete</button></span></div>) : 'Abhi koi record nahi.'}</div>;
  const date = ['date', 'Date', 'date'], weight = [['maund', 'Maund', 'number', true], ['kg', 'KG', 'number', true]];
  const money = [['rate', 'Rate per Maund', 'number'], ...['Bardana', 'Labour', 'Transport'].map(n => [n.toLowerCase(), n, 'number', true]), ['deductions', 'Other deductions', 'number', true]];
  const page = (title, ...body) => <><small>Owner workspace</small><h1>{title}</h1>{body.map((b, i) => <div key={i}>{b}</div>)}</>;
  const editor = (kind, path, fields, label, extra = {}) => {
    const cur = edit?.kind === kind ? edit.rec : null;
    return <div key={cur?._id || 'new'}><Form label={cur ? 'Update' : label} initial={cur ? { ...(cur.input || cur), keep: true } : {}} fields={fields} submit={async v => { await post(cur ? `${path}/${cur._id}` : path, extra, cur ? 'PUT' : 'POST')(v); setEdit(); }} />{cur && <button onClick={() => setEdit()}>Cancel edit</button>}</div>;
  };
  const entry = (type, title, fields) => page(title, editor(type, 'entries', [date, ...fields, ['notes', 'Notes', 'text', true]], 'Save', { type }), type === 'expense' ? <Filtered query={{ type }} scoped version={entries} Rows={Rows} /> : <Rows list={of(type)} />);
  const tools = [['purchase', 'Purchases'], ['sale', 'Sales'], ['payment', 'Payments'], ['expense', 'Expenses'], ['wastage', 'Stock Loss'], ['calculator', 'Mandi Calculator'], ['reports', 'Financial Reports'], ['settings', 'Shop Settings'], ['sync', 'Sync Status']];
  return <><Header to="/dashboard" text="Dashboard" /><main><Routes>
    <Route path="dashboard" element={page('Shop overview', <p>{user.shop}</p>, Stats, <h2>Recent transactions</h2>, <Rows list={entries.slice(0, 5)} />)} />
    <Route path="purchase" element={entry('purchase', 'Add Purchase', [['party', 'Party', partyOpts], ['crop', 'Crop', ['Wheat', 'Paddy', 'Maize']], ...weight, ...money, ['paid', 'Amount paid', 'number', true]])} />
    <Route path="sale" element={entry('sale', 'Add Sale', [['party', 'Buyer', partyOpts], ['item', 'Crop / lot', itemOpts], ...weight, ...money, ['paid', 'Amount received', 'number', true]])} />
    <Route path="payment" element={entry('payment', 'Payments', [['party', 'Party', partyOpts], ['direction', 'Direction', ['Paid', 'Received']], ['amount', 'Amount', 'number']])} />
    <Route path="expense" element={entry('expense', 'Expenses', [['scope', 'Expense scope', ['Shop', 'Personal']], ['category', 'Category'], ['amount', 'Amount', 'number']])} />
    <Route path="wastage" element={entry('wastage', 'Stock Loss', [['item', 'Item / lot', itemOpts], ...weight, ['units', 'Unit quantity (supplies only)', 'number', true]])} />
    <Route path="khata" element={page('Digital Khata', <input placeholder="Search by party or mobile" value={search} onChange={e => setSearch(e.target.value)} />,
      <div className="card">{parties.filter(p => (p.name + p.mobile).toLowerCase().includes(search.toLowerCase())).map(p => <div className="row" key={p._id}><span><b>{p.name}</b><br /><small>{p.category} {p.mobile}</small></span><span>{pkr(Math.abs(p.balance))} {p.balance > 0 ? 'receivable' : p.balance < 0 ? 'payable' : ''} <button onClick={() => setEdit({ kind: 'party', rec: p })}>Edit</button> <button onClick={() => remove('parties/' + p._id)}>Delete</button></span></div>)}</div>,
      <h2>Add Party</h2>, editor('party', 'parties', [['name', 'Party name'], ['category', 'Category', ['Farmer', 'Mill', 'Customer']], ['mobile', 'Mobile number', 'tel', true], ['address', 'Village / address', 'text', true]], 'Save party'))} />
    <Route path="stock" element={page('Inventory', <div className="card">{items.map(i => <div className="row" key={i._id}><span><b>{i.name}</b><br /><small>{stock(i)}, {pkr(i.qty * i.cost)}</small></span><span><Link className="btn" to={'/lot/' + i._id}>History</Link><button onClick={() => setEdit({ kind: 'item', rec: i })}>Edit</button> <button onClick={() => remove('items/' + i._id)}>Delete</button></span></div>)}</div>, <h2>Add or edit item</h2>, editor('item', 'items', [['name', 'Item name'], ['unit', 'Stock unit (KG, Roll, Sack)'], ['qty', 'Opening quantity', 'number'], ['cost', 'Cost per unit', 'number']], 'Save item'))} />
    <Route path="lot/:id" element={<Lot items={items} version={entries} Rows={Rows} />} />
    <Route path="sync" element={page('Sync Status', <Sync synced={synced} load={load} />)} />
    <Route path="calculator" element={page('Mandi Calculator', <Calculator kgm={user.kgPerMaund} />)} />
    <Route path="reports" element={page('Financial Reports', <Filtered query={{}} version={entries} Rows={Rows} />, <h2>All-time position</h2>, Stats)} />
    <Route path="settings" element={page('Shop Settings', <Form label="Save preferences" initial={{ ...user, keep: true }} fields={[['name', 'Owner name'], ['shop', 'Shop name'], ['kgPerMaund', 'KG per Maund', 'number']]} submit={post('settings', {}, 'PUT')} />)} />
    <Route path="more" element={page('Owner tools', <div className="grid">{tools.map(([p, n]) => <Link className="card" key={p} to={'/' + p}>{n}</Link>)}</div>, <button onClick={() => { localStorage.removeItem('token'); location.href = '/'; }}>Log out</button>)} />
    <Route path="*" element={<Navigate to="/dashboard" />} />
  </Routes></main><nav>{[['dashboard', 'Home'], ['khata', 'Khata'], ['stock', 'Stock'], ['more', 'More']].map(([p, n]) => <NavLink key={p} to={'/' + p}>{n}</NavLink>)}</nav></>;
}
function Sync({ synced, load }) {
  const [state, set] = useState('Checking...');
  const check = () => { set('Checking...'); api('health').then(async () => { await load(); set('Server aur database connected'); }).catch(() => set(navigator.onLine ? 'Database ya server se connection nahi' : 'Offline')); };
  useEffect(() => { check(); addEventListener('online', check); addEventListener('offline', check); return () => { removeEventListener('online', check); removeEventListener('offline', check); }; }, []);
  return <><div className="card"><b>{state}</b><p>Last loaded: {synced?.toLocaleString()}</p>Offline entries save nahi hotin.</div><button onClick={check}>Check again</button></>;
}
function Calculator({ kgm }) {
  const [v, set] = useState({});
  const total = (+v.maund || 0) * kgm + (+v.kg || 0), gross = total / kgm * (+v.rate || 0);
  return <div className="card">{[['maund', 'Maund'], ['kg', 'KG'], ['rate', 'Rate per Maund'], ['less', 'Deductions']].map(([k, n]) => <label key={k}>{n}<input type="number" min="0" onChange={e => set({ ...v, [k]: e.target.value })} /></label>)}<p>Total: {total} KG<br />Gross: {pkr(gross)}<br /><b>Net: {pkr(gross - (+v.less || 0))}</b></p></div>;
}
const fmtDate = d => d ? new Date(d).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
function AdminLogin() {
  const go = useNavigate();
  return <><Header to="/" text="Home" /><main><small>Restricted area</small><h1>Admin Login</h1>{location.search === '?expired' && <p className="error">Admin session khatam ho gaya. Dobara login karein.</p>}<Form label="Admin Log in" fields={[['username', 'Admin username'], ['password', 'Password', 'password']]} submit={async v => { localStorage.setItem('adminToken', (await adminApi('admin/login', 'POST', v)).token); go('/admin'); }} /></main></>;
}
function AdminDashboard() {
  const [data, setData] = useState(), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState('');
  const load = () => adminApi('admin/users').then(d => { setData(d); setErr(''); }).catch(e => setErr(e.message));
  useEffect(() => { if (localStorage.getItem('adminToken')) load(); }, []);
  if (!localStorage.getItem('adminToken')) return <Navigate to="/admin/login" />;
  const act = async (id, action, name) => {
    if (action === 'reject' && !confirm(`"${name}" ki request reject karni hai?`)) return;
    setBusy(id); setMsg('');
    try { const r = await adminApi(`admin/users/${id}/${action}`, 'POST'); setMsg(r.message || 'Ho gaya'); await load(); }
    catch (e) { setMsg(e.message); }
    setBusy('');
  };
  return <><Header to="/admin" text="Admin" /><main><small>Admin console</small><h1>User Approvals</h1>
    <div><button onClick={load}>Refresh</button><button onClick={() => { localStorage.removeItem('adminToken'); location.href = '/admin/login'; }}>Log out</button></div>
    {msg && <p role="status">{msg}</p>}{err && <p className="error">{err}</p>}
    {!data ? <p>{err ? '' : 'Loading users...'}</p> : <>
      <div className="grid"><div className="card">Pending requests<h3>{data.pending.length}</h3></div><div className="card">Approved users<h3>{data.approved.length}</h3></div></div>
      <h2>Pending Signup Requests</h2>
      <div className="card">{data.pending.length ? data.pending.map(u => <div className="row" key={u._id}>
        <span><b>{u.name}</b> (@{u.username})<br /><small>{u.email || 'No email'} | Registered: {fmtDate(u.createdAt)}</small><br /><small>{u.shop} | {u.mobile || '—'} | CNIC ****{u.cnicLast4 || '—'}</small></span>
        <span><button className="primary" disabled={busy === u._id} onClick={() => act(u._id, 'approve', u.name)}>Approve</button> <button disabled={busy === u._id} onClick={() => act(u._id, 'reject', u.name)}>Reject</button></span>
      </div>) : 'Abhi koi pending signup request nahi.'}</div>
      <h2>Approved Users</h2>
      <div className="card">{data.approved.length ? data.approved.map(u => <div className="row" key={u._id}>
        <span><b>{u.name}</b> (@{u.username})<br /><small>{u.email || 'No email'} | Registered: {fmtDate(u.createdAt)}</small><br /><small>{u.shop} | Role: {u.role}</small></span>
        <span>{u.role === 'admin' ? 'Admin' : 'Approved'}</span>
      </div>) : 'Abhi koi approved user nahi.'}</div>
    </>}
  </main></>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><PageMetadata /><PublicAnalytics /><Routes><Route path="/" element={<Home />} /><Route path="/login" element={<Login />} /><Route path="/about" element={<About />} /><Route path="/pricing" element={<Pricing />} /><Route path="/refund-policy" element={<RefundPolicy />} /><Route path="/privacy" element={<Privacy />} /><Route path="/signup" element={<Signup />} /><Route path="/admin/login" element={<AdminLogin />} /><Route path="/admin" element={<AdminDashboard />} /><Route path="/*" element={<Workspace />} /></Routes></BrowserRouter>);
