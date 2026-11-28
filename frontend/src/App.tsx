import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowDownToLine, ArrowLeftRight, Braces, Check, ChevronDown, CircleHelp, Copy,
  Clock3, Code2, Database, FileJson2, FilePlus2, FileText, Gauge, GitBranch,
  KeyRound, Layers3, LayoutDashboard, LogOut, Menu, Network, Play, Plus, Search, Settings2,
  ShieldCheck, Trash2, Upload, X, Zap,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { api, errorMessage } from './services/api'

type Language = 'Python' | 'Java' | 'JavaScript' | 'TypeScript' | 'C#' | 'Go' | 'C++'
type Summary = {
  totalOperations: number
  successfulOperations: number
  failedOperations: number
  registeredSchemas: number
  registeredTypes: number
  supportedLanguages: number
  averageLatencyMs: number
  datasetRecordsProcessed: number
  datasets: number
  validationRuns: number
  recentActivity: Array<{ id: string; sourceLanguage: string; destinationLanguage: string; durationMs: number; success: boolean; createdAt: string }>
}
type SchemaItem = { id: string; name: string; description: string; currentVersion: number; updatedAt: string; versions?: Array<{ version: number; definition: Record<string, unknown>; createdAt: string }> }
type TypeItem = { id: string; name: string; primitive: string; description: string; rules: Record<string, unknown> }
type DatasetItem = { id: string; name: string; format: string; rowCount: number; fields: Array<{ name: string; missing: number; inconsistent?: boolean; types?: string[] }>; createdAt: string }
type PageKey = 'dashboard' | 'playground' | 'schemas' | 'types' | 'datasets' | 'benchmarks' | 'api' | 'reports' | 'architecture' | 'settings'

const languages: Language[] = ['Python', 'Java', 'JavaScript', 'TypeScript', 'C#', 'Go', 'C++']
const sections: Array<{ label: string; items: Array<{ id: PageKey; label: string; icon: typeof LayoutDashboard }> }> = [
  { label: 'WORKSPACE', items: [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'playground', label: 'Serialization', icon: Braces },
    { id: 'schemas', label: 'Schema registry', icon: FileJson2 },
    { id: 'types', label: 'Type registry', icon: Layers3 },
    { id: 'datasets', label: 'Datasets', icon: Database },
  ] },
  { label: 'OBSERVABILITY', items: [
    { id: 'benchmarks', label: 'Benchmarks', icon: Gauge },
    { id: 'api', label: 'API console', icon: Code2 },
    { id: 'reports', label: 'Reports', icon: FileText },
  ] },
]

function AuthPage({ onAuthenticated }: { onAuthenticated: (token: string, user: { name: string; email: string }) => void }) {
  const [register, setRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/auth/${register ? 'register' : 'login'}`, { ...(register ? { name } : {}), email, password })
      onAuthenticated(data.token, data.user)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-screen">
    <div className="auth-art">
      <div className="art-top"><BrandMark /><span>TYPEBRIDGE / ANALYTICS</span></div>
      <div className="art-copy">
        <p className="eyebrow">A TYPE-AWARE DATA LAYER</p>
        <h1>Keep meaning<br />in motion.</h1>
        <p>Move structured data across language boundaries with its precision, shape, and intent intact.</p>
        <div className="code-flow"><span className="code-lang">PYTHON</span><code>{'{ amount: Decimal("42.50") }'}</code><ArrowLeftRight size={17} /><span className="code-lang">TYPESCRIPT</span></div>
      </div>
      <div className="auth-art-foot"><span>TYPEBRIDGE CORE</span><span>SCHEMA · SERIALIZATION · TRUST</span></div>
    </div>
    <section className="auth-form-wrap">
      <div className="auth-mobile-brand"><BrandMark /><span>TypeBridge Analytics</span></div>
      <form className="auth-form" onSubmit={submit}>
        <p className="eyebrow">YOUR INTEROPERABILITY WORKSPACE</p>
        <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
        <p className="muted">{register ? 'Start building reliable cross-language data flows.' : 'Sign in to your TypeBridge workspace.'}</p>
        {register && <label>Full name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} /></label>}
        <label>Work email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} required /></label>
        {register && <span className="field-note">Use at least 10 characters.</span>}
        {error && <Notice tone="error">{error}</Notice>}
        <button className="button primary wide" disabled={busy}>{busy ? 'Connecting…' : register ? 'Create account' : 'Sign in'}<span aria-hidden="true">↗</span></button>
        <p className="auth-toggle">{register ? 'Already have an account?' : 'New to TypeBridge?'} <button type="button" onClick={() => { setRegister(!register); setError('') }}>{register ? 'Sign in' : 'Create an account'}</button></p>
        <p className="auth-footnote"><ShieldCheck size={14} /> Passwords are hashed and sessions expire after 12 hours.</p>
      </form>
    </section>
  </main>
}

function BrandMark() {
  return <span className="brand-mark"><GitBranch size={19} strokeWidth={2.2} /></span>
}

function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' | 'success' }) {
  return <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
}

function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const page = (location.pathname.slice(1) || 'dashboard') as PageKey
  const [user, setUser] = useState<{ name: string; email: string } | null>(null)
  const [starting, setStarting] = useState(Boolean(sessionStorage.getItem('typebridge-token')))
  const [mobileNav, setMobileNav] = useState(false)

  useEffect(() => {
    if (!sessionStorage.getItem('typebridge-token')) return
    api.get('/auth/profile').then(({ data }) => setUser(data)).catch(() => {
      sessionStorage.removeItem('typebridge-token')
    }).finally(() => setStarting(false))
  }, [])

  function authenticated(token: string, nextUser: { name: string; email: string }) {
    sessionStorage.setItem('typebridge-token', token)
    setUser(nextUser)
    navigate('/dashboard')
  }

  function signOut() {
    sessionStorage.removeItem('typebridge-token')
    setUser(null)
    navigate('/dashboard')
  }

  if (starting) return <div className="startup"><BrandMark /><span>Opening workspace…</span></div>
  if (!user) return <AuthPage onAuthenticated={authenticated} />

  const pageTitle = sections.flatMap((section) => section.items).find((item) => item.id === page)?.label
    ?? (page === 'architecture' ? 'Architecture' : page === 'settings' ? 'Settings & security' : 'Overview')
  return <div className="app-shell">
    {mobileNav && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
    <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
      <div className="brand"><BrandMark /><div><strong>TypeBridge</strong><span>ANALYTICS</span></div><button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={17} /></button></div>
      <div className="workspace-switch"><span className="workspace-dot">T</span><span><b>Personal workspace</b><small>Free plan</small></span><ChevronDown size={15} /></div>
      <nav className="side-nav" aria-label="Main navigation">
        {sections.map((section) => <div className="nav-section" key={section.label}><p>{section.label}</p>{section.items.map(({ id, label, icon: Icon }) => <NavLink key={id} to={`/${id}`} onClick={() => setMobileNav(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{id === 'playground' && <span className="nav-shortcut">⌘K</span>}</NavLink>)}</div>)}
        <div className="nav-section"><p>PROJECT</p><NavLink to="/architecture" onClick={() => setMobileNav(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Network size={17} /><span>Architecture</span></NavLink></div>
      </nav>
      <div className="sidebar-bottom">
        <div className="plan-meter"><span><Zap size={13} /> ACCOUNT SCOPE</span><b>Private workspace</b><small>Registries and activity belong to this account.</small></div>
        <NavLink to="/settings" onClick={() => setMobileNav(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Settings2 size={17} /><span>Settings & security</span></NavLink>
        <div className="user-row"><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><span className="user-meta"><b>{user.name}</b><small>{user.email}</small></span><button className="icon-button" onClick={signOut} title="Sign out" aria-label="Sign out"><LogOut size={16} /></button></div>
      </div>
    </aside>
    <main className="main-shell">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={19} /></button><span className="breadcrumbs">Workspace <span>/</span> <b>{pageTitle}</b></span></div><div className="topbar-right"><button className="search-trigger" onClick={() => navigate('/api')}><Search size={15} /><span>Quick actions</span><kbd>⌘ K</kbd></button><span className="health-pill"><i /> API workspace</span><button className="icon-button help-button" title="Open architecture" onClick={() => navigate('/architecture')} aria-label="Architecture and help"><CircleHelp size={17} /></button></div></header>
      <div className="page-content">
        {page === 'dashboard' && <DashboardView />}
        {page === 'playground' && <PlaygroundView />}
        {page === 'schemas' && <SchemaView />}
        {page === 'types' && <TypeView />}
        {page === 'datasets' && <DatasetView />}
        {page === 'benchmarks' && <BenchmarkView />}
        {page === 'api' && <ApiView />}
        {page === 'reports' && <ReportsView />}
        {page === 'architecture' && <ArchitectureView />}
        {page === 'settings' && <SettingsView user={user} onSignOut={signOut} />}
      </div>
    </main>
  </div>
}

function PageHeading({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{description}</p></div>{actions && <div className="heading-actions">{actions}</div>}</div>
}

function DashboardView() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [analytics, setAnalytics] = useState<{ days: Array<Record<string, string | number>>; languages: Array<{ language: string; operations: number }> } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  useEffect(() => {
    Promise.all([api.get('/dashboard/overview'), api.get('/dashboard/analytics')]).then(([overview, trends]) => {
      setSummary(overview.data)
      setAnalytics(trends.data)
    }).catch((reason) => setError(errorMessage(reason))).finally(() => setBusy(false))
  }, [])

  const cards = [
    { label: 'Serialization runs', value: summary?.totalOperations, icon: ArrowLeftRight, tone: 'blue' },
    { label: 'Successful', value: summary?.successfulOperations, icon: Check, tone: 'green' },
    { label: 'Failed', value: summary?.failedOperations, icon: X, tone: 'rose' },
    { label: 'Avg. processing', value: summary ? `${summary.averageLatencyMs.toFixed(2)} ms` : undefined, icon: Clock3, tone: 'violet' },
  ]
  return <>
    <PageHeading eyebrow="WORKSPACE / OVERVIEW" title="Your data, in context." description="A live view of serialization activity, type coverage, and system performance." actions={<button className="button secondary" onClick={() => window.location.reload()}><Activity size={15} /> Refresh</button>} />
    {error && <Notice tone="error">{error} · Start PostgreSQL and the API to load workspace metrics.</Notice>}
    <section className="metric-grid" aria-label="Workspace metrics">{cards.map(({ label, value, icon: Icon, tone }) => <article className="metric-card" key={label}><div className={`metric-icon ${tone}`}><Icon size={17} /></div><span className="metric-label">{label}</span><strong>{busy ? '—' : value ?? '—'}</strong><small>{summary && summary.totalOperations === 0 ? 'No operations recorded yet' : 'From persisted operations'}</small></article>)}</section>
    <section className="metric-strip"><div><Layers3 size={16} /><span>Registered schemas</span><b>{busy ? '—' : summary?.registeredSchemas ?? '—'}</b></div><div><Braces size={16} /><span>Type definitions</span><b>{busy ? '—' : summary?.registeredTypes ?? '—'}</b></div><div><Database size={16} /><span>Dataset records</span><b>{busy ? '—' : (summary?.datasetRecordsProcessed ?? 0).toLocaleString()}</b></div><div><ShieldCheck size={16} /><span>Validation runs</span><b>{busy ? '—' : summary?.validationRuns ?? '—'}</b></div></section>
    <div className="chart-grid">
      <section className="panel chart-panel"><div className="panel-heading"><div><h2>Serialization activity</h2><p>Daily operations · last 14 days</p></div><span className="chart-legend"><i /> Operations</span></div><div className="chart-area">{analytics?.days.some((day) => Number(day.operations) > 0) ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics.days} margin={{ top: 8, right: 4, bottom: 0, left: -20 }}><defs><linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2476e8" stopOpacity={0.22} /><stop offset="100%" stopColor="#2476e8" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#edf1f6" vertical={false} /><XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} tickLine={false} axisLine={false} tick={{ fill: '#8b97a8', fontSize: 11 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#8b97a8', fontSize: 11 }} /><Tooltip contentStyle={{ border: '1px solid #e8edf4', borderRadius: 8, fontSize: 12 }} /><Area type="monotone" dataKey="operations" stroke="#2476e8" strokeWidth={2.5} fill="url(#activityFill)" /></AreaChart></ResponsiveContainer> : <EmptyChart label="Activity appears here after your first serialization." />}</div></section>
      <section className="panel chart-panel language-panel"><div className="panel-heading"><div><h2>Source languages</h2><p>Recorded operation mix</p></div><span className="tiny-tag">LIVE</span></div><div className="language-chart">{analytics?.languages.length ? <><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={analytics.languages} dataKey="operations" nameKey="language" innerRadius={56} outerRadius={78} paddingAngle={3} stroke="none">{analytics.languages.map((item, index) => <Cell key={item.language} fill={['#2176e8', '#20a78a', '#f0a334', '#5267d8', '#db6574', '#28a8bb', '#77859a'][index % 7]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><div className="language-key">{analytics.languages.map((item, index) => <span key={item.language}><i style={{ background: ['#2176e8', '#20a78a', '#f0a334', '#5267d8', '#db6574', '#28a8bb', '#77859a'][index % 7] }} />{item.language}<b>{item.operations}</b></span>)}</div></> : <EmptyChart label="Language distribution needs recorded operations." />}</div></section>
    </div>
    <section className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Latest serialization requests stored for this workspace</p></div><span className="record-count">{summary?.recentActivity.length ?? 0} records</span></div>{summary?.recentActivity.length ? <div className="table-scroll"><table><thead><tr><th>Operation</th><th>Language route</th><th>Processing time</th><th>Result</th><th>Time</th></tr></thead><tbody>{summary.recentActivity.map((item) => <tr key={item.id}><td><span className="operation-mark"><Braces size={14} /></span>Serialization</td><td>{item.sourceLanguage}<span className="route-arrow">→</span>{item.destinationLanguage}</td><td className="mono">{item.durationMs.toFixed(2)} ms</td><td><span className={`status ${item.success ? 'good' : 'bad'}`}><i />{item.success ? 'Success' : 'Failed'}</span></td><td className="date-cell">{new Date(item.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <div className="empty-row"><div className="empty-icon"><Activity size={20} /></div><b>No activity yet</b><span>Run a serialization to populate this table from the API.</span></div>}</section>
    <p className="data-footnote"><ShieldCheck size={14} /> Metrics are queried from your workspace database. Seeded registry metadata is not counted as operation history.</p>
  </>
}

function EmptyChart({ label }: { label: string }) { return <div className="empty-chart"><span className="empty-chart-mark"><Activity size={19} /></span><span>{label}</span></div> }

function PlaygroundView() {
  const [source, setSource] = useState<Language>('JavaScript')
  const [destination, setDestination] = useState<Language>('Python')
  const [schemaId, setSchemaId] = useState('')
  const [schemas, setSchemas] = useState<SchemaItem[]>([])
  const [input, setInput] = useState(`{
  "orderId": 7318,
  "customer": { "name": "Mina Patel", "active": true },
  "total": "12345678901234567890.2500",
  "placedAt": "2026-03-14T09:30:00.000Z",
  "tags": ["priority", "cross-border"]
}`)
  const [hints, setHints] = useState('{ "$.total": { "type": "decimal", "precision": 24, "scale": 4 }, "$.placedAt": "timestamp" }')
  const [result, setResult] = useState<{ id: string; envelope: Record<string, unknown>; durationMs: number } | null>(null)
  const [reconstructed, setReconstructed] = useState<unknown>(null)
  const [comparison, setComparison] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [validation, setValidation] = useState<{ valid: boolean; errors: Array<{ path: string; message: string }> } | null>(null)
  useEffect(() => { api.get('/schemas').then(({ data }) => setSchemas(data)).catch(() => {}) }, [])

  async function runSerialize() {
    setBusy(true); setError(''); setResult(null); setReconstructed(null); setComparison(null); setValidation(null)
    try {
      const data = JSON.parse(input)
      const parsedHints = hints.trim() ? JSON.parse(hints) : {}
      const response = await api.post('/serialize', { data, hints: parsedHints, sourceLanguage: source, destinationLanguage: destination, ...(schemaId ? { schemaId } : {}) })
      setResult(response.data)
      if (schemaId) setValidation({ valid: true, errors: [] })
    } catch (reason) { setError(reason instanceof SyntaxError ? `Invalid JSON: ${reason.message}` : errorMessage(reason)) } finally { setBusy(false) }
  }

  async function deserializeResult() {
    if (!result) return
    setBusy(true); setError('')
    try {
      const { data } = await api.post('/deserialize', { envelope: result.envelope })
      setReconstructed(data.data)
      const compared = await api.post('/compare', { original: JSON.parse(input), envelope: result.envelope })
      setComparison(compared.data.identical)
    } catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }

  return <>
    <PageHeading eyebrow="WORKSPACE / SERIALIZATION" title="Serialization playground" description="Encode structured values with explicit type metadata, then reconstruct and compare them." actions={<span className="secure-label"><ShieldCheck size={15} /> API-backed</span>} />
    {error && <Notice tone="error">{error}</Notice>}
    <div className="playground-toolbar panel"><label>Source language<select value={source} onChange={(event) => setSource(event.target.value as Language)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><span className="toolbar-arrow"><ArrowLeftRight size={17} /></span><label>Destination language<select value={destination} onChange={(event) => setDestination(event.target.value as Language)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label><label>Schema<select value={schemaId} onChange={(event) => setSchemaId(event.target.value)}><option value="">No schema</option>{schemas.map((schema) => <option key={schema.id} value={schema.id}>{schema.name} · v{schema.currentVersion}</option>)}</select></label><button className="button primary" onClick={runSerialize} disabled={busy}><Play size={15} fill="currentColor" />{busy ? 'Working…' : 'Serialize'}</button></div>
    <div className="editor-grid"><section className="panel editor-panel"><div className="editor-head"><div><span className="editor-indicator input-indicator" /><b>INPUT DATA</b></div><button className="text-button" onClick={() => { setInput('{\n  "customerId": 1001,\n  "customerName": "Sam",\n  "balance": "12345.6789",\n  "active": true\n}'); setResult(null) }}>Load sample</button></div><textarea className="code-editor" spellCheck={false} value={input} onChange={(event) => setInput(event.target.value)} aria-label="Input JSON" /><details className="hint-details"><summary>Type hints <span>Preserve decimal, bigint and temporal semantics</span></summary><textarea className="hint-editor" spellCheck={false} value={hints} onChange={(event) => setHints(event.target.value)} aria-label="Type hints JSON" /></details></section><section className="panel editor-panel"><div className="editor-head"><div><span className="editor-indicator output-indicator" /><b>TYPEBRIDGE ENVELOPE</b></div>{result && <span className="timing"><Clock3 size={13} />{result.durationMs.toFixed(3)} ms</span>}</div><pre className="code-output">{result ? JSON.stringify(result.envelope, null, 2) : <span className="placeholder-code">{'// Serialized output appears here'}</span>}</pre><div className="editor-actions"><button className="button secondary" onClick={deserializeResult} disabled={!result || busy}><ArrowLeftRight size={15} /> Deserialize & compare</button>{comparison !== null && <span className={`compare-result ${comparison ? 'pass' : 'fail'}`}>{comparison ? <Check size={14} /> : <X size={14} />}{comparison ? 'Values match' : 'Values differ'}</span>}</div></section></div>
    {reconstructed !== null && <section className="panel reconstructed-panel"><div className="panel-heading"><div><h2>Reconstructed value</h2><p>Decoded by the TypeBridge API from the tagged envelope.</p></div>{comparison && <span className="status good"><i />Type information preserved</span>}</div><pre className="code-output compact">{JSON.stringify(reconstructed, null, 2)}</pre></section>}
    {validation && <Notice tone={validation.valid ? 'success' : 'error'}>{validation.valid ? 'Input passed the selected schema.' : validation.errors.map((item) => `${item.path} ${item.message}`).join(' · ')}</Notice>}
    <div className="language-note"><Code2 size={15} /><span>Language selection labels the source and destination context; the API performs TypeBridge encoding, not remote execution of those language runtimes.</span></div>
  </>
}

function TypeView() {
  const [types, setTypes] = useState<TypeItem[]>([])
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [primitive, setPrimitive] = useState('String')
  const [description, setDescription] = useState('')
  const [rules, setRules] = useState('{}')
  const [editing, setEditing] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() { const { data } = await api.get('/types'); setTypes(data) }
  useEffect(() => { load().catch((reason) => setError(errorMessage(reason))) }, [])
  const filtered = useMemo(() => types.filter((item) => `${item.name} ${item.description} ${item.primitive}`.toLowerCase().includes(search.toLowerCase())), [types, search])
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const body = { name, primitive, description, rules: JSON.parse(rules) }
      if (editing) await api.put(`/types/${editing}`, body); else await api.post('/types', body)
      setName(''); setDescription(''); setRules('{}'); setEditing(''); await load()
    } catch (reason) { setError(reason instanceof SyntaxError ? `Rules must be valid JSON: ${reason.message}` : errorMessage(reason)) } finally { setBusy(false) }
  }
  async function remove(id: string) { try { await api.delete(`/types/${id}`); await load() } catch (reason) { setError(errorMessage(reason)) } }
  return <>
    <PageHeading eyebrow="WORKSPACE / TYPE REGISTRY" title="Type registry" description="Define reusable types and metadata that keep values unambiguous across runtimes." actions={<span className="count-tag">{types.length} registered</span>} />
    {error && <Notice tone="error">{error}</Notice>}
    <div className="registry-layout"><section className="panel form-panel"><div className="panel-heading"><div><h2>{editing ? 'Edit type' : 'Register a type'}</h2><p>Definitions are scoped to your account.</p></div><span className="subtle-icon"><Layers3 size={16} /></span></div><form onSubmit={save} className="stack-form"><label>Type name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. CurrencyAmount" required maxLength={80} /></label><label>Base type<select value={primitive} onChange={(event) => setPrimitive(event.target.value)}>{['String', 'Integer', 'Float', 'Boolean', 'Decimal', 'Date', 'Timestamp', 'Array', 'Object', 'Null'].map((type) => <option key={type}>{type}</option>)}</select></label><label>Description<input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What this type represents" maxLength={500} /></label><label>Rules JSON<textarea className="rules-editor" value={rules} onChange={(event) => setRules(event.target.value)} spellCheck={false} aria-label="Type validation rules" /></label><div className="form-actions"><button className="button primary" disabled={busy}><Plus size={15} />{busy ? 'Saving…' : editing ? 'Save changes' : 'Add type'}</button>{editing && <button className="button secondary" type="button" onClick={() => { setEditing(''); setName(''); setDescription(''); setRules('{}') }}>Cancel</button>}</div></form></section><section className="panel registry-panel"><div className="panel-heading"><div><h2>Registered definitions</h2><p>Search and manage type definitions.</p></div><label className="inline-search"><Search size={14} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search types" /></label></div>{filtered.length ? <div className="type-list">{filtered.map((item) => <article className="type-row" key={item.id}><span className={`type-symbol type-${item.primitive.toLowerCase()}`}>{item.primitive.slice(0, 2).toUpperCase()}</span><div className="type-copy"><b>{item.name}</b><p>{item.description || 'No description supplied.'}</p></div><span className="primitive-tag">{item.primitive}</span><button className="icon-button" title="Edit type" aria-label={`Edit ${item.name}`} onClick={() => { setEditing(item.id); setName(item.name); setPrimitive(item.primitive); setDescription(item.description); setRules(JSON.stringify(item.rules ?? {}, null, 2)) }}><Settings2 size={15} /></button><button className="icon-button danger-icon" title="Delete type" aria-label={`Delete ${item.name}`} onClick={() => remove(item.id)}><Trash2 size={15} /></button></article>)}</div> : <EmptyState icon={<Layers3 size={19} />} title="No type definitions" detail={search ? 'Try another search.' : 'Add your first reusable type definition.'} />}</section></div>
    <div className="language-note"><CircleHelp size={15} /><span>Decimal precision, scale, nullability, and nested field rules are stored as metadata on each definition. The playground accepts path-based hints when serializing.</span></div>
  </>
}

function SchemaView() {
  const [schemas, setSchemas] = useState<SchemaItem[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [definition, setDefinition] = useState(`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": { "id": { "type": "integer" } },
  "required": ["id"],
  "additionalProperties": false
}`)
  const [editing, setEditing] = useState('')
  const [selected, setSelected] = useState<SchemaItem | null>(null)
  const [compatibility, setCompatibility] = useState<{ backwardCompatible: boolean; forwardCompatible: boolean } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() { const { data } = await api.get('/schemas'); setSchemas(data) }
  useEffect(() => { load().catch((reason) => setError(errorMessage(reason))) }, [])
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const parsed = JSON.parse(definition)
      const body = { name, description, definition: parsed }
      if (editing) await api.put(`/schemas/${editing}`, body); else await api.post('/schemas', body)
      setName(''); setDescription(''); setEditing(''); await load()
    } catch (reason) { setError(reason instanceof SyntaxError ? `Invalid JSON schema: ${reason.message}` : errorMessage(reason)) } finally { setBusy(false) }
  }
  async function openSchema(id: string) {
    try {
      const { data } = await api.get(`/schemas/${id}`)
      setSelected(data)
      const versions = data.versions as SchemaItem['versions']
      if (versions && versions.length > 1) {
        const { data: result } = await api.post('/compatibility/check', { previous: versions[1].definition, next: versions[0].definition })
        setCompatibility(result)
      } else setCompatibility(null)
    } catch (reason) { setError(errorMessage(reason)) }
  }
  async function remove(id: string) { try { await api.delete(`/schemas/${id}`); if (selected?.id === id) setSelected(null); await load() } catch (reason) { setError(errorMessage(reason)) } }
  return <>
    <PageHeading eyebrow="WORKSPACE / SCHEMA REGISTRY" title="Schema registry" description="Version and validate contracts that govern data exchanged between services." actions={<span className="count-tag">{schemas.length} schemas</span>} />
    {error && <Notice tone="error">{error}</Notice>}
    <div className="registry-layout schema-layout"><section className="panel form-panel"><div className="panel-heading"><div><h2>{editing ? 'Update schema' : 'Create a schema'}</h2><p>Each definition is JSON Schema and every update is versioned.</p></div><label className="schema-import" title="Upload a JSON Schema file"><Upload size={15} /><input type="file" accept=".json,application/json" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; try { const parsed = JSON.parse(await file.text()); setDefinition(JSON.stringify(parsed, null, 2)); if (!name) setName(file.name.replace(/\.json$/i, '')); setError('') } catch { setError('The selected file is not valid JSON.') } }} /></label></div><form onSubmit={save} className="stack-form"><label>Schema name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Order contract" required /></label><label>Description<input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Optional context" /></label><label>JSON Schema<textarea className="schema-editor" value={definition} onChange={(event) => setDefinition(event.target.value)} spellCheck={false} required /></label><div className="form-actions"><button className="button primary" disabled={busy}><FilePlus2 size={15} />{busy ? 'Saving…' : editing ? 'Save new version' : 'Register schema'}</button>{editing && <button className="button secondary" type="button" onClick={() => setEditing('')}>Cancel</button>}</div></form></section><section className="panel registry-panel"><div className="panel-heading"><div><h2>Schema versions</h2><p>Click a schema to inspect its history.</p></div><span className="subtle-icon"><GitBranch size={16} /></span></div>{schemas.length ? <div className="schema-list">{schemas.map((schema) => <article className={`schema-row ${selected?.id === schema.id ? 'selected' : ''}`} key={schema.id} onClick={() => openSchema(schema.id)}><span className="schema-mark"><FileJson2 size={17} /></span><div className="schema-copy"><b>{schema.name}</b><p>{schema.description || 'No description'} · Updated {new Date(schema.updatedAt).toLocaleDateString()}</p></div><span className="version-tag">v{schema.currentVersion}</span><button className="icon-button" title="Edit schema" aria-label={`Edit ${schema.name}`} onClick={(event) => { event.stopPropagation(); setEditing(schema.id); setName(schema.name); setDescription(schema.description); setDefinition(JSON.stringify(schema.versions?.[0]?.definition ?? {}, null, 2)) }}><Settings2 size={15} /></button><button className="icon-button danger-icon" title="Delete schema" aria-label={`Delete ${schema.name}`} onClick={(event) => { event.stopPropagation(); remove(schema.id) }}><Trash2 size={15} /></button></article>)}</div> : <EmptyState icon={<FileJson2 size={19} />} title="No schemas registered" detail="Create a schema to validate incoming data." />}{selected && <div className="history-box"><div className="history-heading"><b>{selected.name} history</b><button className="icon-button" aria-label="Close schema history" onClick={() => setSelected(null)}><X size={15} /></button></div>{selected.versions?.map((version) => <div className="version-row" key={version.version}><span className="version-tag">v{version.version}</span><span>Created {new Date(version.createdAt).toLocaleString()}</span><button className="text-button" onClick={() => setDefinition(JSON.stringify(version.definition, null, 2))}>View JSON</button></div>)}{compatibility && <div className="compatibility-summary"><b>v{selected.versions?.[1]?.version} → v{selected.versions?.[0]?.version}</b><span className={compatibility.backwardCompatible ? 'compat-good' : 'compat-bad'}>Backward {compatibility.backwardCompatible ? 'compatible' : 'breaking'}</span><span className={compatibility.forwardCompatible ? 'compat-good' : 'compat-bad'}>Forward {compatibility.forwardCompatible ? 'compatible' : 'breaking'}</span></div>}</div>}</section></div>
  </>
}

function DatasetView() {
  const [datasets, setDatasets] = useState<DatasetItem[]>([])
  const [selected, setSelected] = useState<{ id: string; records: unknown[]; fields?: DatasetItem['fields'] } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() { const { data } = await api.get('/datasets'); setDatasets(data) }
  useEffect(() => { load().catch((reason) => setError(errorMessage(reason))) }, [])
  async function upload(file?: File) {
    if (!file) return
    setBusy(true); setError('')
    try {
      const content = await file.text()
      const format = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'json'
      const { data } = await api.post('/datasets/upload', { name: file.name, format, content })
      setSelected({ id: data.id, records: data.records, fields: data.fields }); await load()
    } catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }
  async function inspect(id: string) { try { const { data } = await api.get(`/datasets/${id}`); setSelected({ id, records: data.records, fields: data.fields }) } catch (reason) { setError(errorMessage(reason)) } }
  async function remove(id: string) { try { await api.delete(`/datasets/${id}`); if (selected?.id === id) setSelected(null); await load() } catch (reason) { setError(errorMessage(reason)) } }
  return <>
    <PageHeading eyebrow="WORKSPACE / DATASETS" title="Dataset management" description="Upload structured records, inspect fields, and keep processing data in your workspace." actions={<label className="button primary upload-button"><Upload size={15} />{busy ? 'Uploading…' : 'Upload dataset'}<input type="file" accept=".json,.csv,application/json,text/csv" onChange={(event) => upload(event.target.files?.[0])} disabled={busy} /></label>} />
    {error && <Notice tone="error">{error}</Notice>}
    <section className="panel dataset-panel"><div className="panel-heading"><div><h2>Workspace datasets</h2><p>JSON arrays and CSV files · up to 10,000 rows per upload</p></div><span className="record-count">{datasets.length} datasets</span></div>{datasets.length ? <div className="table-scroll"><table><thead><tr><th>Name</th><th>Format</th><th>Records</th><th>Fields</th><th>Uploaded</th><th></th></tr></thead><tbody>{datasets.map((dataset) => <tr key={dataset.id}><td><button className="table-link" onClick={() => inspect(dataset.id)}><FileJson2 size={15} />{dataset.name}</button></td><td><span className="primitive-tag">{dataset.format.toUpperCase()}</span></td><td className="mono">{dataset.rowCount.toLocaleString()}</td><td>{dataset.fields.length}</td><td className="date-cell">{new Date(dataset.createdAt).toLocaleString()}</td><td><button className="icon-button danger-icon" aria-label={`Delete ${dataset.name}`} onClick={() => remove(dataset.id)}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div> : <EmptyState icon={<Database size={20} />} title="No datasets yet" detail="Upload a JSON array or CSV file to begin inspecting records." />}</section>
    {selected && <section className="panel dataset-preview"><div className="panel-heading"><div><h2>Record preview</h2><p>First 20 records · stored dataset values</p></div><button className="icon-button" aria-label="Close preview" onClick={() => setSelected(null)}><X size={16} /></button></div>{selected.fields && <div className="dataset-field-grid">{selected.fields.map((field) => <span className="dataset-field" key={field.name}><b>{field.name}</b><small>{field.missing} missing · {field.types?.join(', ') || 'no values'}</small>{field.inconsistent && <em>mixed types</em>}</span>)}</div>}<pre className="code-output compact">{JSON.stringify(selected.records, null, 2)}</pre></section>}
    <div className="upload-hint"><Upload size={16} /><div><b>Supported inputs</b><span>CSV with a header row or JSON containing an array of objects. Data is parsed and persisted by the API.</span></div></div>
  </>
}

function BenchmarkView() {
  const [data, setData] = useState('{ "transactionId": 4109, "amount": "8830.0007", "settled": true, "items": [1, 2, 3] }')
  const [iterations, setIterations] = useState(100)
  const [results, setResults] = useState<Array<{ id: string; operation: string; durationMs: number; payloadBytes: number; throughput: number; accuracy: number; createdAt: string }>>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function load() { const { data: items } = await api.get('/benchmarks'); setResults(items) }
  useEffect(() => { load().catch((reason) => setError(errorMessage(reason))) }, [])
  async function run(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try { await api.post('/benchmarks/run', { data: JSON.parse(data), iterations }); await load() }
    catch (reason) { setError(reason instanceof SyntaxError ? 'Benchmark input must be valid JSON.' : errorMessage(reason)) }
    finally { setBusy(false) }
  }
  return <>
    <PageHeading eyebrow="OBSERVABILITY / BENCHMARKS" title="Benchmark lab" description="Measure your payload through the TypeBridge encode/decode path on this API instance." />
    {error && <Notice tone="error">{error}</Notice>}
    <div className="benchmark-layout"><form className="panel benchmark-form" onSubmit={run}><div className="panel-heading"><div><h2>Run a measurement</h2><p>Elapsed time and throughput are recorded from this execution.</p></div><span className="subtle-icon"><Gauge size={16} /></span></div><label>Payload JSON<textarea className="schema-editor benchmark-editor" value={data} onChange={(event) => setData(event.target.value)} spellCheck={false} /></label><label>Iterations<input type="number" min="1" max="1000" value={iterations} onChange={(event) => setIterations(Number(event.target.value))} /></label><button className="button primary" disabled={busy}><Play size={15} fill="currentColor" />{busy ? 'Measuring…' : 'Run benchmark'}</button></form><section className="panel benchmark-history"><div className="panel-heading"><div><h2>Recorded measurements</h2><p>Most recent 100 runs from your database.</p></div><span className="record-count">{results.length} runs</span></div>{results.length ? <div className="table-scroll"><table><thead><tr><th>Operation</th><th>Average time</th><th>Throughput</th><th>Payload</th><th>Accuracy</th><th>When</th></tr></thead><tbody>{results.map((result) => <tr key={result.id}><td>{result.operation}</td><td className="mono">{result.durationMs.toFixed(4)} ms</td><td className="mono">{result.throughput.toFixed(0)} ops/s</td><td>{result.payloadBytes} B</td><td>{(result.accuracy * 100).toFixed(0)}%</td><td className="date-cell">{new Date(result.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div> : <EmptyState icon={<Gauge size={20} />} title="No benchmark results" detail="Run a measurement to create a real result for this API instance." />}</section></div>
    <div className="language-note"><Clock3 size={15} /><span>Results are environment-specific measurements, not cross-language runtime comparisons. The selected payload is encoded and decoded locally by the TypeBridge API.</span></div>
  </>
}

function ApiView() {
  const [method, setMethod] = useState('GET')
  const [endpoint, setEndpoint] = useState('/dashboard/overview')
  const [body, setBody] = useState('{\n  "data": { "id": 17, "active": true },\n  "sourceLanguage": "TypeScript",\n  "destinationLanguage": "Go"\n}')
  const [response, setResponse] = useState<{ status: number; duration: number; data: unknown; headers: Record<string, string> } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function send() {
    if (!/^\/[a-zA-Z0-9_/?=&.-]*$/.test(endpoint)) { setError('Use a relative TypeBridge API path, such as /serialize. External URLs are disabled.'); return }
    setBusy(true); setError(''); setResponse(null)
    const started = performance.now()
    try {
      const result = await api.request({ method, url: endpoint, ...(method !== 'GET' ? { data: JSON.parse(body) } : {}) })
      setResponse({ status: result.status, duration: performance.now() - started, data: result.data, headers: result.headers as Record<string, string> })
    } catch (reason) {
      if (reason && typeof reason === 'object' && 'response' in reason && reason.response) {
        const result = reason.response as { status: number; data: unknown; headers: Record<string, string> }
        setResponse({ status: result.status, duration: performance.now() - started, data: result.data, headers: result.headers })
      } else setError(reason instanceof SyntaxError ? `Invalid request JSON: ${reason.message}` : errorMessage(reason))
    } finally { setBusy(false) }
  }
  return <>
    <PageHeading eyebrow="OBSERVABILITY / API CONSOLE" title="API console" description="Send authenticated requests to the local TypeBridge REST API and inspect the response." />
    {error && <Notice tone="error">{error}</Notice>}
    <section className="panel request-panel"><div className="request-line"><select value={method} onChange={(event) => setMethod(event.target.value)} aria-label="HTTP method">{['GET', 'POST', 'PUT', 'DELETE'].map((item) => <option key={item}>{item}</option>)}</select><div className="endpoint-field"><span>/api</span><input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} aria-label="API endpoint" /></div><button className="button primary" onClick={send} disabled={busy}><Play size={15} fill="currentColor" />{busy ? 'Sending…' : 'Send request'}</button></div>{method !== 'GET' && <label className="request-body-label">JSON request body<textarea className="schema-editor request-editor" value={body} onChange={(event) => setBody(event.target.value)} spellCheck={false} /></label>}<div className="api-note"><ShieldCheck size={15} /> Requests are restricted to relative paths on this TypeBridge API. Session authorization is attached automatically.</div></section>
    {response && <section className="panel response-panel"><div className="panel-heading"><div><h2>Response</h2><p>Received from {endpoint}</p></div><span className={`status ${response.status < 400 ? 'good' : 'bad'}`}><i />{response.status}</span><span className="timing"><Clock3 size={13} />{response.duration.toFixed(2)} ms</span></div><details className="response-meta"><summary>Response headers</summary><pre>{JSON.stringify(response.headers, null, 2)}</pre></details><pre className="code-output compact">{JSON.stringify(response.data, null, 2)}</pre></section>}
  </>
}

function ReportsView() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function csv() {
    setBusy(true); setError('')
    try {
      const { data } = await api.get('/dashboard/reports/analytics?format=csv', { responseType: 'blob' })
      const url = URL.createObjectURL(data); const link = document.createElement('a'); link.href = url; link.download = 'typebridge-analytics.csv'; link.click(); URL.revokeObjectURL(url)
    } catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }
  async function pdf() {
    setBusy(true); setError('')
    try {
      const { data } = await api.get('/dashboard/reports/analytics')
      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF()
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('TypeBridge Analytics', 16, 20)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(`Generated ${new Date().toLocaleString()} · live workspace data`, 16, 28)
      doc.setFontSize(12); doc.text('Serialization activity', 16, 42)
      const lines: string[] = []
      for (const row of (data.serialization as Array<{ createdAt: string; sourceLanguage: string; destinationLanguage: string; durationMs: number; success: boolean }>).slice(0, 20)) {
        lines.push(`Serialization  ${new Date(row.createdAt).toLocaleString()}  ${row.sourceLanguage} to ${row.destinationLanguage}  ${row.durationMs.toFixed(3)} ms  ${row.success ? 'Success' : 'Failed'}`)
      }
      for (const row of (data.benchmarks as Array<{ createdAt: string; operation: string; durationMs: number; payloadBytes: number; throughput: number; accuracy: number }>).slice(0, 10)) {
        lines.push(`Benchmark  ${new Date(row.createdAt).toLocaleString()}  ${row.operation}  ${row.durationMs.toFixed(4)} ms  ${row.payloadBytes} bytes  ${row.throughput.toFixed(1)} ops/s  ${row.accuracy * 100}% accuracy`)
      }
      for (const row of (data.datasets as Array<{ name: string; format: string; rowCount: number; createdAt: string }>)) {
        lines.push(`Dataset  ${new Date(row.createdAt).toLocaleDateString()}  ${row.name}  ${row.format}  ${row.rowCount} records`)
      }
      for (const row of (data.activity as Array<{ action: string; entity: string; createdAt: string }>).slice(0, 10)) {
        lines.push(`Activity  ${new Date(row.createdAt).toLocaleString()}  ${row.action}  ${row.entity}`)
      }
      if (!lines.length) lines.push('No reportable records have been stored yet.')
      let y = 50
      doc.setFontSize(9)
      for (const line of lines) {
        const wrapped = doc.splitTextToSize(line, 176)
        if (y + wrapped.length * 5 > 275) { doc.addPage(); y = 18 }
        doc.text(wrapped, 16, y)
        y += wrapped.length * 5 + 2
      }
      if (y + 22 > 275) { doc.addPage(); y = 18 }
      doc.setFontSize(12); doc.text('Workspace summary', 16, y + 4)
      doc.setFontSize(9); doc.text(`Validation runs: ${data.validationRuns}   Benchmarks: ${data.benchmarks.length}   Datasets: ${data.datasets.length}   Audit events: ${data.activity.length}`, 16, y + 13)
      doc.save('typebridge-analytics.pdf')
    } catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }
  return <>
    <PageHeading eyebrow="OBSERVABILITY / REPORTS" title="Reports & exports" description="Export persisted workspace activity and benchmark records for review or sharing." />
    {error && <Notice tone="error">{error}</Notice>}
    <div className="report-grid"><article className="panel report-card"><span className="report-icon csv"><FileText size={19} /></span><p className="eyebrow">TABULAR EXPORT</p><h2>Analytics CSV</h2><p>Serialization records, benchmark results, dataset totals, and validation activity as a downloadable CSV file.</p><button className="button secondary" disabled={busy} onClick={csv}><ArrowDownToLine size={15} />Download CSV</button></article><article className="panel report-card"><span className="report-icon pdf"><FileText size={19} /></span><p className="eyebrow">PORTABLE REPORT</p><h2>Analytics PDF</h2><p>A compact summary generated from live records in your workspace database.</p><button className="button secondary" disabled={busy} onClick={pdf}><ArrowDownToLine size={15} />Download PDF</button></article></div>
    <div className="language-note"><ShieldCheck size={15} /><span>Reports contain only records belonging to the signed-in account. No seeded or fabricated activity is included.</span></div>
  </>
}

function ArchitectureView() {
  const groups = [
    { n: '01', title: 'Client applications', detail: 'Python · Java · JavaScript / TypeScript · C# · Go · C++', icon: Code2, tone: 'blue' },
    { n: '02', title: 'REST API / HTTP', detail: 'JWT sessions · request validation · rate limiting', icon: ArrowLeftRight, tone: 'teal' },
    { n: '03', title: 'TypeBridge backend', detail: 'Validation · compatibility · serialization · deserialization · mapping', icon: Braces, tone: 'indigo' },
    { n: '04', title: 'PostgreSQL', detail: 'Type and schema registries · operations · datasets · audit history', icon: Database, tone: 'green' },
    { n: '05', title: 'Analytics & benchmarking', detail: 'Live aggregates · measured latency · exportable reports', icon: Gauge, tone: 'amber' },
    { n: '06', title: 'React dashboard', detail: 'Workspace metrics · playground · registries · API console', icon: LayoutDashboard, tone: 'rose' },
  ]
  return <>
    <PageHeading eyebrow="PROJECT / ARCHITECTURE" title="A typed path between runtimes." description="Each layer has a clear boundary, from client payload to persisted analytics." />
    <section className="architecture-flow">{groups.map(({ n, title, detail, icon: Icon, tone }, index) => <div className="architecture-step-wrap" key={n}><article className={`architecture-step ${tone}`}><span className="step-number">{n}</span><span className="step-icon"><Icon size={20} /></span><div><h2>{title}</h2><p>{detail}</p></div><span className="step-state"><i />ACTIVE LAYER</span></article>{index < groups.length - 1 && <div className="flow-line"><span /></div>}</div>)}</section>
    <div className="architecture-foot"><span><ShieldCheck size={16} />Authenticated, account-scoped requests</span><span><Activity size={16} />Metrics from persisted operations</span><span><Zap size={16} />Decimal and bigint values are string-safe</span></div>
  </>
}

function SettingsView({ user, onSignOut }: { user: { name: string; email: string }; onSignOut: () => void }) {
  const [profile, setProfile] = useState<{ id: string; role: string; createdAt: string } | null>(null)
  const [health, setHealth] = useState<{ status: string; database: string } | null>(null)
  const [keys, setKeys] = useState<Array<{ id: string; name: string; prefix: string; lastUsedAt: string | null; createdAt: string }>>([])
  const [keyName, setKeyName] = useState('')
  const [newKey, setNewKey] = useState('')
  const [keyBusy, setKeyBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    api.get('/auth/profile').then(({ data }) => setProfile(data)).catch((reason) => setError(errorMessage(reason)))
    api.get('/health').then(({ data }) => setHealth(data)).catch(() => setHealth({ status: 'degraded', database: 'disconnected' }))
    api.get('/keys').then(({ data }) => setKeys(data)).catch((reason) => setError(errorMessage(reason)))
  }, [])
  async function createKey(event: FormEvent) {
    event.preventDefault(); setKeyBusy(true); setError(''); setNewKey('')
    try { const { data } = await api.post('/keys', { name: keyName }); setNewKey(data.key); setKeyName(''); setKeys((current) => [{ ...data, lastUsedAt: null }, ...current]) }
    catch (reason) { setError(errorMessage(reason)) } finally { setKeyBusy(false) }
  }
  async function revokeKey(id: string) {
    try { await api.delete(`/keys/${id}`); setKeys((current) => current.filter((key) => key.id !== id)) }
    catch (reason) { setError(errorMessage(reason)) }
  }
  return <>
    <PageHeading eyebrow="PROJECT / SETTINGS" title="Settings & security" description="Account details, session status, and service health for this workspace." />
    {error && <Notice tone="error">{error} · The API or PostgreSQL may be unavailable.</Notice>}
    <div className="settings-grid"><section className="panel settings-panel"><div className="panel-heading"><div><h2>Account</h2><p>Signed-in workspace identity.</p></div><span className="subtle-icon"><ShieldCheck size={16} /></span></div><div className="profile-row"><span className="avatar large">{user.name.slice(0, 1).toUpperCase()}</span><div><b>{user.name}</b><span>{user.email}</span></div></div><div className="settings-line"><span>Role</span><b>{profile?.role ?? '—'}</b></div><div className="settings-line"><span>Member since</span><b>{profile ? new Date(profile.createdAt).toLocaleDateString() : '—'}</b></div><button className="button secondary signout-button" onClick={onSignOut}><LogOut size={15} />Sign out</button></section><section className="panel settings-panel"><div className="panel-heading"><div><h2>Service health</h2><p>Checks the actual API and PostgreSQL connection.</p></div><span className="subtle-icon"><Activity size={16} /></span></div><div className="settings-line"><span>REST API</span><span className={`status ${health?.status === 'ok' ? 'good' : 'bad'}`}><i />{health?.status === 'ok' ? 'Online' : 'Unavailable'}</span></div><div className="settings-line"><span>PostgreSQL</span><span className={`status ${health?.database === 'connected' ? 'good' : 'bad'}`}><i />{health?.database === 'connected' ? 'Connected' : 'Disconnected'}</span></div><div className="security-note"><ShieldCheck size={16} /><p>Passwords are hashed with bcrypt. Access tokens are held in session storage and expire after 12 hours. API requests are validated and rate-limited.</p></div></section><section className="panel settings-panel api-keys-panel"><div className="panel-heading"><div><h2>API keys</h2><p>Use a key as a Bearer token in service integrations.</p></div><span className="subtle-icon"><KeyRound size={16} /></span></div><form className="key-create" onSubmit={createKey}><input value={keyName} onChange={(event) => setKeyName(event.target.value)} placeholder="Key name, e.g. nightly import" required maxLength={80} /><button className="button primary" disabled={keyBusy}><Plus size={14} />Create key</button></form>{newKey && <div className="new-key-box"><b>Copy this key now. It cannot be shown again.</b><div><code>{newKey}</code><button className="icon-button" title="Copy API key" aria-label="Copy API key" onClick={() => navigator.clipboard.writeText(newKey)}><Copy size={14} /></button></div></div>}{keys.length ? <div className="key-list">{keys.map((key) => <div className="key-row" key={key.id}><span className="key-symbol"><KeyRound size={14} /></span><div><b>{key.name}</b><small>{key.prefix}… · created {new Date(key.createdAt).toLocaleDateString()}</small></div><button className="icon-button danger-icon" title="Revoke API key" aria-label={`Revoke ${key.name}`} onClick={() => revokeKey(key.id)}><Trash2 size={14} /></button></div>)}</div> : <p className="key-empty">No API keys have been created.</p>}</section></div>
  </>
}

function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><b>{title}</b><span>{detail}</span></div>
}

export default App