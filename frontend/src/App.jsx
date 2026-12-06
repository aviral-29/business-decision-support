import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

/* ---------- helpers ---------- */
function formatAnswer(text) {
  return String(text || '')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/\*{1,2}([^*\n]+?)\*{1,2}/g, '$1')
}

const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const money = (value) => fmt.format(value || 0)
const number = (value) => fmt.format(value || 0)
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })

function useCountUp(target, duration = 1000) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (typeof target !== 'number' || Number.isNaN(target)) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      const id = requestAnimationFrame(() => setValue(target))
      return () => cancelAnimationFrame(id)
    }
    let raf
    let start
    const tick = (t) => {
      start ??= t
      const p = Math.min((t - start) / duration, 1)
      setValue(target * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return value
}

function Icon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    trend: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
    spark: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />,
    upload: <><path d="M12 16V4" /><path d="M7 9l5-5 5 5" /><path d="M4 20h16" /></>,
    sum: <path d="M18 5H7l6 7-6 7h11" />,
    cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.7 11.4a2 2 0 002 1.6h7.7a2 2 0 002-1.5L21 8H6" /></>,
    box: <><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3 8l9 5 9-5M12 13v8" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    moon: <path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />,
    send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></>,
    file: <><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" /><path d="M14 3v5h5" /></>,
    alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.5" /></>,
  }
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

/* ---------- App ---------- */
function App() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fileName, setFileName] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [agentResults, setAgentResults] = useState([])
  const [askError, setAskError] = useState('')
  const [asking, setAsking] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('bizpulse-theme') || 'dark' } catch { return 'dark' }
  })
  const inputRef = useRef(null)
  const dragDepth = useRef(0)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('bizpulse-theme', theme) } catch { /* ignore */ }
  }, [theme])

  // cursor-following glow on glass cards
  useEffect(() => {
    const onMove = (event) => {
      const card = event.target.closest?.('.glass')
      if (!card) return
      const rect = card.getBoundingClientRect()
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`)
      card.style.setProperty('--my', `${event.clientY - rect.top}px`)
    }
    document.addEventListener('pointermove', onMove)
    return () => document.removeEventListener('pointermove', onMove)
  }, [])

  const upload = useCallback(async (file) => {
    if (!file) return
    setLoading(true); setError('')
    setReport(null); setFileName('')
    setAnswer(''); setAskError(''); setAgentResults([])
    const form = new FormData(); form.append('file', file)
    try {
      const response = await fetch('/api/analyze', { method: 'POST', body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'The file could not be analyzed.')
      setReport(result); setFileName(file.name)
    } catch (err) { setError(err.message) } finally { setLoading(false); if (inputRef.current) inputRef.current.value = '' }
  }, [])

  async function askAgent(text = question) {
    if (!report || !text.trim()) return
    setQuestion(text); setAnswer(''); setAskError(''); setAgentResults([]); setAsking(true)
    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text, report }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.detail || 'The AI could not answer right now.')
      setAnswer(formatAnswer(result.answer))
      setAgentResults(result.agents || [])
    } catch (err) {
      setAskError(err.message || 'The AI could not answer right now.')
    } finally {
      setAsking(false)
    }
  }

  // drag & drop anywhere on the page
  const onDragEnter = (e) => { e.preventDefault(); dragDepth.current += 1; setDragging(true) }
  const onDragLeave = (e) => { e.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false) }
  const onDrop = (e) => { e.preventDefault(); dragDepth.current = 0; setDragging(false); upload(e.dataTransfer.files?.[0]) }

  const isBudget = report?.dataset_type === 'budget'
  const hasProfit = report?.data_quality?.available_analysis?.includes('profit')
  const chips = isBudget
    ? ['What is the total budget?', 'What is the average monthly budget?']
    : ['Why could profit be low?', 'Which region should we investigate?', 'What adjacent product fits our strengths and current market trends?']

  return (
    <div className="app-shell" onDragEnter={onDragEnter} onDragOver={(e) => e.preventDefault()} onDragLeave={onDragLeave} onDrop={onDrop}>
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      {dragging && <div className="drop-overlay"><div><Icon name="upload" /><b>Drop your dataset to analyze</b><span>CSV · TSV · Excel · JSON</span></div></div>}

      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">B</span><span className="brand-name">BizPulse</span></div>
        <div className="workspace-label">Workspace</div>
        <nav>
          <a className="nav-item active"><Icon name="grid" /> Overview</a>
          <a className="nav-item"><Icon name="trend" /> Sales</a>
          <a className="nav-item"><Icon name="spark" /> AI insights <em>soon</em></a>
        </nav>
        <div className="sidebar-bottom glass">
          <div className="profile-avatar">A</div>
          <div className="profile-text"><b>Manager workspace</b><small><i className={fileName ? 'dot live' : 'dot'} />{fileName ? 'Dataset loaded' : 'No dataset loaded'}</small></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="breadcrumb">Workspace <span>/</span> Overview</div>
            <h1>{isBudget ? 'Budget overview' : 'Business overview'}</h1>
          </div>
          <div className="top-actions">
            {fileName && <span className="file-chip"><Icon name="file" /><span>{fileName}</span></span>}
            <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme" title="Toggle theme"><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
            <button className="btn-primary" onClick={() => inputRef.current?.click()} disabled={loading}><Icon name="upload" /><span>{loading ? 'Uploading…' : 'Upload dataset'}</span></button>
            <input ref={inputRef} type="file" accept=".csv,.tsv,.xlsx,.xlsm,.xls,.json,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(event) => upload(event.target.files?.[0])} />
          </div>
        </header>

        {error && <div className="error-banner rise"><Icon name="alert" /><div><b>Could not analyze this file</b><span>{error}</span><small>Supported: CSV, TSV, Excel (.xlsx, .xlsm, .xls), JSON. Sales analysis needs Sales/Revenue/Amount; budget analysis needs Budget, Year, and Month.</small></div></div>}

        {loading && <Skeleton />}

        {!loading && !report && (
          <section className="hero glass rise">
            <HeroBackground />
            <div className="hero-orb" aria-hidden="true" />
            <div className="hero-icon"><Icon name="upload" /></div>
            <h2>{error ? 'Try another dataset' : 'Turn your data into decisions'}</h2>
            <p>{error ? 'The previous file could not be analyzed. Choose a supported file to continue.' : 'Drop a file anywhere on this page, or browse. Your dashboard and AI decision team appear the moment it is processed.'}</p>
            <button className="btn-primary large" onClick={() => inputRef.current?.click()}><Icon name="upload" /><span>Choose a file</span></button>
            <div className="format-pills"><span>CSV</span><span>TSV</span><span>Excel</span><span>JSON</span></div>
          </section>
        )}

        {!loading && report && <>
          <section className="intro-row rise">
            <div>
              <h2>{isBudget ? 'Planned budget at a glance' : 'Your business at a glance'}</h2>
              <p>{isBudget ? 'Budget-only view; actual performance is not included in this file.' : 'Performance results calculated from the uploaded order data.'}</p>
            </div>
            <span className="period-pill"><Icon name="calendar" />{report.period}</span>
          </section>

          <section className="metrics-grid">
            {isBudget ? <>
              <Metric i={0} label="Total budget" raw={report.metrics.total_budget} note="Across included months" icon="sum" />
              <Metric i={1} label="Budget periods" raw={report.metrics.budget_periods} note="Monthly entries" icon="calendar" />
              <Metric i={2} label="Years covered" raw={report.metrics.budget_years} note="In the uploaded budget" icon="grid" />
              <Metric i={3} label="Avg. monthly budget" raw={report.metrics.average_monthly_budget} note="Average per month" icon="trend" />
            </> : <>
              <Metric i={0} label="Total sales" raw={report.metrics.total_sales} note="Recorded sales value" icon="sum" />
              <Metric i={1} label="Profit" raw={hasProfit ? report.metrics.total_profit : null} fallback="Not available" note={hasProfit ? `${report.metrics.profit_margin.toFixed(1)}% profit margin` : 'No profit column in this file'} icon="trend" tone="green" />
              <Metric i={2} label="Orders" raw={report.metrics.orders} note={`${number(report.metrics.customers)} unique customers`} icon="cart" />
              <Metric i={3} label="Units sold" raw={report.metrics.units} note={`${number(report.metrics.products)} distinct products`} icon="box" />
            </>}
          </section>

          <section className="agent-query glass rise" style={{ '--d': '120ms' }}>
            <div className="query-title">
              <span className="query-sparkle"><Icon name="spark" /></span>
              <div><h3>Ask the AI Decision Team</h3><p>Five specialists analyze the question; a final agent compares the options.</p></div>
            </div>
            <form className="query-form" onSubmit={(event) => { event.preventDefault(); askAgent() }}>
              <input aria-label="Ask a question about this dataset" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={isBudget ? 'Ask about total or monthly budget…' : 'Ask about sales, profit, customers, marketing, or products…'} />
              <button type="submit" className="btn-primary" disabled={!question.trim() || asking}><span>{asking ? 'Analyzing…' : 'Ask'}</span><Icon name="send" /></button>
            </form>
            <div className="question-chips">{chips.map((item) => <button type="button" key={item} disabled={asking} onClick={() => askAgent(item)}>{item}</button>)}</div>

            {asking && (
              <div className="thinking">
                <div className="thinking-dots"><i /><i /><i /><i /><i /></div>
                <div><b>Decision team working</b><span>Five specialist agents are analyzing the dashboard summary. The Solution &amp; Impact Agent will compare possible actions after they finish.</span></div>
              </div>
            )}
            {answer && <div className="answer-box rise"><b><Icon name="spark" /> Solution &amp; Impact Analysis</b><span>{answer}</span></div>}
            {agentResults.length > 0 && (
              <div className="agent-results">
                <div className="agent-results-heading">Specialist findings</div>
                <div className="agent-results-grid">
                  {agentResults.map((agent, i) => (
                    <article className="specialist-card rise" style={{ '--d': `${i * 70}ms` }} key={agent.id}>
                      <div className="specialist-card-head"><b>{agent.name}</b><span className={`specialist-status ${agent.status}`}>{agent.status === 'complete' ? 'Complete' : 'Unavailable'}</span></div>
                      <p>{agent.finding}</p>
                      {agent.sources?.length > 0 && <div className="agent-sources"><b>Market sources</b>{agent.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title}</a>)}</div>}
                    </article>
                  ))}
                </div>
              </div>
            )}
            {askError && <div className="error-banner"><Icon name="alert" /><div><b>AI connection issue</b><span>{askError}</span></div></div>}
            <small className="agent-note">OpenAI receives the calculated dashboard summary, not raw uploaded rows. For launch or market questions, only a generic product-category search phrase is used to find public trends; company figures and customer details are excluded from that search. Ideas are hypotheses; source links and missing evidence are shown for manager review.</small>
          </section>

          <section className="content-grid">
            <div className="panel glass trend-panel rise" style={{ '--d': '160ms' }}>
              <div className="panel-head">
                <div><h3>{isBudget ? 'Monthly budget' : 'Sales over time'}</h3><p>{isBudget ? 'Planned amounts by budget month' : 'Monthly sales from order dates'}</p></div>
                <span className="chart-legend"><i /> {isBudget ? 'Budget' : 'Sales'}</span>
              </div>
              <SalesChart rows={report.monthly_sales} label={isBudget ? 'Budget' : 'Sales'} />
            </div>
            <div className="panel glass insight-panel rise" style={{ '--d': '220ms' }}>
              <div className="insight-heading"><span className="sparkle"><Icon name="spark" /></span><span className="eyebrow">{isBudget ? 'Budget data' : 'Sales agent'}</span><span className="status-chip">Data-based</span></div>
              <h3>{isBudget ? 'Budget snapshot' : 'Performance snapshot'}</h3>
              <p>{report.insights.summary}</p>
              <div className="insight-divider" />
              {isBudget ? <>
                <div className="insight-detail"><b>Monthly periods</b><span>{number(report.metrics.budget_periods)}</span></div>
                <div className="insight-detail"><b>Actual sales</b><span>Not in this file</span></div>
              </> : <>
                <div className="insight-detail"><b>Highest sales category</b><span>{report.insights.top_category || 'Not available'}</span></div>
                <div className="insight-detail"><b>Top region</b><span>{report.insights.top_region || 'Not available'}</span></div>
                <div className="insight-detail"><b>Loss-making products</b><span className={hasProfit && report.insights.loss_product_count > 0 ? 'negative' : ''}>{hasProfit ? number(report.insights.loss_product_count) : 'Not available'}</span></div>
              </>}
            </div>
          </section>

          {isBudget ? (
            <section className="lower-grid budget-lower-grid">
              <div className="panel glass table-panel rise" style={{ '--d': '260ms' }}>
                <div className="panel-head"><div><h3>Budget by month</h3><p>Monthly planned amount from the uploaded workbook</p></div><span className="subtle-label">{number(report.monthly_sales.length)} periods</span></div>
                <div className="table-wrap"><table><thead><tr><th>Period</th><th className="num">Budget</th></tr></thead><tbody>{report.monthly_sales.map((item) => <tr key={item.month}><td>{item.month}</td><td className="num">{money(item.sales)}</td></tr>)}</tbody></table></div>
              </div>
            </section>
          ) : (
            <section className="lower-grid">
              <ProductsTable products={report.top_products} hasProfit={hasProfit} />
              <div className="panel glass region-panel rise" style={{ '--d': '300ms' }}>
                <div className="panel-head"><div><h3>Sales by region</h3><p>Share of total sales</p></div></div>
                <div className="region-list">
                  {report.regions.slice(0, 6).map((item, index) => (
                    <div className="region-row" key={item.region}>
                      <div className="region-label"><span>{item.region}</span><b>{money(item.sales)}</b></div>
                      <div className="progress-track"><div className={`progress-fill fill-${index % 4}`} style={{ '--w': `${Math.max(item.share, 2)}%`, '--i': index }} /></div>
                      <small>{item.share.toFixed(1)}% of sales</small>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
          <footer className="data-note">Amounts use the uploaded file’s units; currency is not specified. Missing fields are left unavailable rather than filled with invented values.</footer>
        </>}
      </main>
    </div>
  )
}

/* ---------- pieces ---------- */
function Metric({ label, raw, fallback, note, icon, tone = '', i = 0 }) {
  const animated = useCountUp(typeof raw === 'number' ? raw : NaN)
  const display = typeof raw === 'number' ? money(animated) : fallback
  return (
    <div className="metric-card glass rise" style={{ '--d': `${i * 70}ms` }}>
      <div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon name={icon} /></span></div>
      <div className={`metric-value ${typeof raw === 'number' ? '' : 'muted'}`}>{display}</div>
      <div className="metric-note">{note}</div>
    </div>
  )
}

function ProductsTable({ products, hasProfit }) {
  const [sort, setSort] = useState({ key: 'sales', dir: 'desc' })
  const [filter, setFilter] = useState('')
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const list = (products || []).filter((p) => !q || `${p.product} ${p.category}`.toLowerCase().includes(q))
    return [...list].sort((a, b) => {
      const av = a[sort.key]; const bv = b[sort.key]
      const cmp = typeof av === 'string' ? String(av).localeCompare(String(bv)) : (av || 0) - (bv || 0)
      return sort.dir === 'asc' ? cmp : -cmp
    })
  }, [products, sort, filter])
  const maxSales = Math.max(...(products || []).map((p) => p.sales), 1)
  const th = (key, label, num) => (
    <th className={num ? 'num' : ''}>
      <button className={`sort-btn ${sort.key === key ? 'on' : ''}`} onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))}>
        {label}<i>{sort.key === key ? (sort.dir === 'desc' ? '↓' : '↑') : ''}</i>
      </button>
    </th>
  )
  return (
    <div className="panel glass table-panel rise" style={{ '--d': '260ms' }}>
      <div className="panel-head">
        <div><h3>Top products</h3><p>Ranked by total sales · click a column to sort</p></div>
        <input className="table-filter" placeholder="Filter…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter products" />
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr>{th('product', 'Product')}{th('category', 'Category')}{th('units', 'Units', true)}{th('sales', 'Sales', true)}{th('profit', 'Profit', true)}</tr></thead>
          <tbody>
            {rows.map((item, idx) => (
              <tr key={item.product} style={{ '--i': idx }}>
                <td className="product-cell"><span className="product-icon" style={{ '--h': (item.product.charCodeAt(0) * 37) % 360 }}>{item.product.slice(0, 1).toUpperCase()}</span><span title={item.product}>{item.product}</span></td>
                <td><span className="cat-pill">{item.category}</span></td>
                <td className="num">{number(item.units)}</td>
                <td className="num"><div className="sales-cell"><span>{money(item.sales)}</span><i style={{ width: `${(item.sales / maxSales) * 100}%` }} /></div></td>
                <td className={`num ${hasProfit ? (item.profit < 0 ? 'negative' : 'positive') : ''}`}>{hasProfit ? money(item.profit) : '—'}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan="5" className="empty-row">No products match “{filter}”.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}


function HeroBackground() {
  const [videoFailed, setVideoFailed] = useState(false)
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!videoFailed) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, raf
    const nodes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.00035, vy: (Math.random() - 0.5) * 0.00035, r: 1.2 + Math.random() * 1.8 }))
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth; h = canvas.clientHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (const n of nodes) {
        if (!reduced) { n.x += n.vx * 16; n.y += n.vy * 16 }
        if (n.x < 0 || n.x > 1) n.vx *= -1
        if (n.y < 0 || n.y > 1) n.vy *= -1
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = (nodes[i].x - nodes[j].x) * w, dy = (nodes[i].y - nodes[j].y) * h
          const d = Math.hypot(dx, dy)
          if (d < 150) {
            ctx.strokeStyle = `rgba(124,108,255,${(1 - d / 150) * 0.35})`
            ctx.lineWidth = 1
            ctx.beginPath(); ctx.moveTo(nodes[i].x * w, nodes[i].y * h); ctx.lineTo(nodes[j].x * w, nodes[j].y * h); ctx.stroke()
          }
        }
      }
      for (const n of nodes) {
        ctx.fillStyle = 'rgba(34,211,238,0.8)'
        ctx.beginPath(); ctx.arc(n.x * w, n.y * h, n.r, 0, Math.PI * 2); ctx.fill()
      }
      if (!reduced) raf = requestAnimationFrame(draw)
    }
    resize()
    draw()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [videoFailed])

  return (
    <div className="hero-bg" aria-hidden="true">
      {videoFailed
        ? <canvas ref={canvasRef} className="hero-canvas" />
        : <video className="hero-video" src="/bg-video.mp4" autoPlay muted loop playsInline preload="auto" onError={() => setVideoFailed(true)} />}
      <div className="hero-scrim" />
    </div>
  )
}

function Skeleton() {
  return (
    <div className="skeleton-wrap" aria-busy="true" aria-label="Analyzing your uploaded dataset">
      <div className="loading-banner glass"><span className="spinner" />Analyzing your uploaded dataset…</div>
      <div className="metrics-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="glass sk sk-card" />)}</div>
      <div className="content-grid"><div className="glass sk sk-chart" /><div className="glass sk sk-chart" /></div>
    </div>
  )
}

function smoothPath(pts, top, bottom) {
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`
  const clamp = (y) => Math.min(bottom, Math.max(top, y))
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i]; const p1 = pts[i]; const p2 = pts[i + 1]; const p3 = pts[i + 2] || p2
    const t = 0.18
    d += ` C ${p1.x + (p2.x - p0.x) * t} ${clamp(p1.y + (p2.y - p0.y) * t)}, ${p2.x - (p3.x - p1.x) * t} ${clamp(p2.y - (p3.y - p1.y) * t)}, ${p2.x} ${p2.y}`
  }
  return d
}

function SalesChart({ rows, label }) {
  const [hover, setHover] = useState(null)
  const svgRef = useRef(null)
  if (!rows?.length) return <div className="empty-chart">No usable order dates in this dataset.</div>

  const W = 700, H = 300, padL = 56, padR = 20, padT = 20, padB = 34
  const innerW = W - padL - padR, innerH = H - padT - padB
  const max = Math.max(...rows.map((r) => r.sales), 1)
  const pts = rows.map((r, i) => ({
    x: rows.length === 1 ? padL + innerW / 2 : padL + (i * innerW) / (rows.length - 1),
    y: padT + innerH - (r.sales / max) * innerH,
  }))
  const line = smoothPath(pts, padT, padT + innerH)
  const area = `${line} L ${pts.at(-1).x} ${padT + innerH} L ${pts[0].x} ${padT + innerH} Z`
  const step = Math.ceil(rows.length / 8)
  const labelled = rows.map((r, i) => ({ r, i })).filter(({ i }) => i % step === 0 || i === rows.length - 1)

  const onMove = (e) => {
    const rect = svgRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * W
    let best = 0
    pts.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(pts[best].x - x)) best = i })
    setHover(best)
  }
  const hp = hover != null ? pts[hover] : null

  return (
    <div className="chart-wrap">
      <svg ref={svgRef} className="sales-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Monthly ${label.toLowerCase()} trend`} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="areaGrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".38" /><stop offset="100%" stopColor="var(--accent-2)" stopOpacity="0" /></linearGradient>
          <linearGradient id="lineGrad" x1="0" x2="1" y1="0" y2="0"><stop offset="0%" stopColor="var(--accent)" /><stop offset="100%" stopColor="var(--accent-2)" /></linearGradient>
        </defs>
        {[0, 0.5, 1].map((f) => {
          const y = padT + innerH - f * innerH
          return <g key={f}><line x1={padL} x2={W - padR} y1={y} y2={y} className="grid-line" /><text x={padL - 10} y={y + 4} textAnchor="end" className="axis-label">{f === 0 ? '0' : compact.format(max * f)}</text></g>
        })}
        <path d={area} fill="url(#areaGrad)" className="chart-area" />
        <path d={line} fill="none" stroke="url(#lineGrad)" strokeWidth="3" strokeLinecap="round" pathLength="1" className="chart-line" />
        {labelled.map(({ r, i }) => <text key={r.month} x={pts[i].x} y={H - 10} textAnchor="middle" className="axis-label">{r.month}</text>)}
        {rows.length <= 40 && pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3.5" className="chart-dot" />)}
        {hp && <g>
          <line x1={hp.x} x2={hp.x} y1={padT} y2={padT + innerH} className="hover-line" />
          <circle cx={hp.x} cy={hp.y} r="7" className="hover-dot" />
        </g>}
      </svg>
      {hp && (
        <div className="chart-tooltip" style={{ left: `${(hp.x / W) * 100}%`, top: `${(hp.y / H) * 100}%` }}>
          <small>{rows[hover].month}</small><b>{money(rows[hover].sales)}</b>
        </div>
      )}
    </div>
  )
}

export default App
