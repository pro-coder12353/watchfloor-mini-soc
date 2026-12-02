import { useEffect, useMemo, useState } from 'react';
import { sampleAlerts, sampleCases, sampleEndpoints, sampleReports } from './data/sampleData.js';

const pageNames = {
  overview: 'Overview',
  alerts: 'Alerts',
  endpoints: 'Endpoints',
  cases: 'Cases',
  reports: 'Reports',
};

function readStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function Badge({ children, kind = 'neutral' }) {
  return <span className={`badge badge-${kind.toLowerCase().replaceAll(' ', '-')}`}>{children}</span>;
}

function severityKind(severity) {
  return severity?.toLowerCase() || 'neutral';
}

function statusKind(status) {
  return status?.toLowerCase().replaceAll(' ', '-') || 'neutral';
}

function SeverityBadge({ severity }) {
  return <Badge kind={severityKind(severity)}>{severity === 'High' && <img className="severity-asset" src="/assets/high-marker.svg" alt="" aria-hidden="true" />}{severity}</Badge>;
}

function StatusBadge({ status }) {
  return <Badge kind={statusKind(status)}>{status}</Badge>;
}

function healthLabel(health) {
  if (!health) return 'Checking manager API';
  if (health.status === 'connected') return 'Manager API responding';
  if (health.status === 'not_configured') return 'Manager not configured';
  if (health.status === 'degraded') return 'Manager needs review';
  return 'Manager not connected';
}

function healthBadge(health) {
  if (health?.status === 'connected') return { label: 'API responding', kind: 'closed' };
  if (health?.status === 'degraded') return { label: 'Degraded', kind: 'high' };
  if (health?.status === 'unreachable' || health?.status === 'unavailable') return { label: 'Unreachable', kind: 'high' };
  if (health?.status === 'not_configured') return { label: 'Not configured', kind: 'neutral' };
  return { label: 'Checking', kind: 'neutral' };
}

function agentStatusBadge(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'active') return { label: 'Active', kind: 'closed' };
  if (normalized === 'disconnected') return { label: 'Disconnected', kind: 'high' };
  if (normalized === 'pending') return { label: 'Pending', kind: 'medium' };
  return { label: status || 'Unknown', kind: 'neutral' };
}

function formatKeepAlive(value) {
  if (!value || value === 'null' || value === '9999-12-31T23:59:59Z') return 'No check-in recorded';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString();
}

function mapWazuhAgent(agent) {
  const os = agent.os || {};
  const osName = [os.name, os.version].filter(Boolean).join(' ');
  return {
    id: agent.name || `Agent ${agent.id}`,
    agentId: String(agent.id || ''),
    name: `Wazuh agent ${agent.id || ''}`.trim(),
    os: osName || 'Operating system not reported',
    version: agent.version || 'Not reported',
    lastSeen: formatKeepAlive(agent.last_keep_alive),
    agentStatus: String(agent.status || 'unknown').toLowerCase(),
    ip: agent.ip || 'Not reported',
    notes: 'Live endpoint record from the Wazuh Manager API.',
    live: true,
  };
}

function Sidebar({ page, onNavigate, alertCount, managerHealth, dataMode }) {
  const groups = [
    { label: 'Monitor', items: [['overview', 'Overview'], ['alerts', 'Alerts']] },
    { label: 'Investigate', items: [['endpoints', 'Endpoints'], ['cases', 'Cases'], ['reports', 'Reports']] },
  ];

  return (
    <aside className="sidebar">
      <div className="brand-lockup" aria-label="Watchfloor Mini SOC">
        <div className="brand-name">WATCHFLOOR</div>
        <div className="brand-subtitle">Mini SOC</div>
      </div>
      <nav className="side-navigation" aria-label="Primary navigation">
        {groups.map((group) => (
          <div className="nav-group" key={group.label}>
            <div className="nav-group-label">{group.label}</div>
            {group.items.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`nav-link ${page === id ? 'is-active' : ''}`}
                aria-current={page === id ? 'page' : undefined}
                onClick={() => onNavigate(id)}
              >
                <span className="nav-active-mark" aria-hidden="true" />
                <span>{label}</span>
                {id === 'alerts' && <span className="nav-count">{alertCount}</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-source">
        <div className="source-label">Data source</div>
        <div className="source-line"><span className={`data-mode-indicator ${dataMode === 'live' ? 'is-live' : ''}`} aria-hidden="true" /> Wazuh · {dataMode === 'live' ? 'live data' : 'sample data'}</div>
        <div className="source-caption">{healthLabel(managerHealth)}</div>
      </div>
    </aside>
  );
}

function Header({ page, theme, onToggleTheme, managerHealth }) {
  const health = healthBadge(managerHealth);
  return (
    <header className="app-header">
      <div className="breadcrumbs">
        <div className="breadcrumb-path">Security / {pageNames[page]}</div>
        <div className="breadcrumb-product">Watchfloor</div>
      </div>
      <div className="header-tools">
        <div className="connection-label"><img className="status-asset status-asset-small" src="/assets/live-indicator.svg" alt="" aria-hidden="true" /> Wazuh · {health.label}</div>
        <span className="analyst-label">Analyst · Local lab</span>
        <button className="button button-quiet theme-toggle" type="button" onClick={onToggleTheme}>
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </button>
      </div>
    </header>
  );
}

function PageHeading({ title, description, action, onAction, actionLabel }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <button className="button button-primary" type="button" onClick={onAction}>{actionLabel}</button>}
    </div>
  );
}

function PanelHeading({ title, description, trailing }) {
  return (
    <div className="panel-heading">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {trailing}
    </div>
  );
}

function AlertRow({ alert, status, selected, onClick, compact = false }) {
  return (
    <button type="button" className={`alert-row ${selected ? 'is-selected' : ''} ${compact ? 'is-compact' : ''}`} onClick={onClick}>
      <span className={`severity-marker marker-${severityKind(alert.severity)}`} aria-hidden="true" />
      <span className="alert-row-copy">
        <span className="alert-row-title">{alert.title}</span>
        <span className="alert-row-meta"><span>{alert.id}</span><span>{alert.host}</span><span>{alert.time}</span></span>
      </span>
      <span className="alert-row-badges"><SeverityBadge severity={alert.severity} /><StatusBadge status={status} /></span>
    </button>
  );
}

function OverviewPage({ alerts, cases, statusForAlert, onNavigate, onSelectAlert, managerHealth, indexerHealth, dataMode }) {
  const topAlerts = alerts.slice(0, 5);
  const counts = ['Critical', 'High', 'Medium', 'Low'].map((severity) => ({
    severity,
    count: alerts.filter((item) => item.severity === severity).length,
  }));
  const openCases = cases.filter((item) => item.status !== 'Closed');

  return (
    <>
      <PageHeading
        title="Overview"
        description={`Review ${dataMode === 'live' ? 'live Wazuh alerts' : 'sample alert activity'} and lab readiness.`}
        action
        actionLabel="Open alert queue"
        onAction={() => onNavigate('alerts')}
      />
      <section className="severity-summary" aria-label={`${dataMode === 'live' ? 'Live' : 'Sample'} alert counts by severity`}>
        <span className="summary-caption">{dataMode === 'live' ? 'Live Wazuh alerts' : 'Sample alert queue'}</span>
        {counts.map(({ severity, count }) => (
          <span className="summary-item" key={severity}><SeverityBadge severity={severity} /><strong>{count}</strong></span>
        ))}
        <span className="summary-total">{alerts.length} total</span>
      </section>
      <div className="overview-grid">
        <section className="panel recent-panel">
          <PanelHeading title="Recent alerts" description="Select an alert to review the event and response notes." trailing={<button className="text-button" type="button" onClick={() => onNavigate('alerts')}>View all alerts</button>} />
          <div className="alert-list overview-alert-list">
          {topAlerts.map((alert) => (
              <AlertRow key={alert.id} alert={alert} status={statusForAlert(alert)} compact onClick={() => onSelectAlert(alert.id)} />
            ))}
            {topAlerts.length === 0 && <p className="empty-copy">No Wazuh alerts are available in the current window.</p>}
          </div>
        </section>
        <div className="overview-side-stack">
          <section className="panel health-panel">
            <PanelHeading title="Wazuh manager health" description="Manager state is reported by the local API when connected." />
            <div className="health-state-row"><span className="state-label">Manager API</span><Badge kind={healthBadge(managerHealth).kind}>{healthBadge(managerHealth).label}</Badge></div>
            <p className="health-explanation">{managerHealth?.message || 'Start the local API to check manager health.'}</p>
            <div className="health-divider" />
            <div className="health-state-row"><span className="state-label">Wazuh Indexer</span><Badge kind={healthBadge(indexerHealth).kind}>{healthBadge(indexerHealth).label}</Badge></div>
            <p className="health-explanation">{indexerHealth?.message || 'Indexer health is reported by the local API.'}</p>
            <div className="health-divider" />
            <div className="health-state-row"><span className="state-label">Endpoint enrollment</span><strong>Not checked</strong></div>
            <button className="text-button health-link" type="button" onClick={() => onNavigate('endpoints')}>Review endpoints</button>
          </section>
          <section className="panel queue-panel">
            <PanelHeading title="Investigation queue" description="Cases that still need review." trailing={<button className="text-button" type="button" onClick={() => onNavigate('cases')}>View cases</button>} />
            {openCases.length === 0 ? <p className="empty-copy">No open cases.</p> : (
              <div className="case-queue-list">
                {openCases.slice(0, 2).map((item) => (
                  <div className="case-queue-row" key={item.id}>
                    <div><strong>{item.title}</strong><span>{item.id}</span></div>
                    <StatusBadge status={item.status} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function AlertDetail({ alert, status, notes, onNotesChange, onSaveNotes, onStatusChange }) {
  const [eventOpen, setEventOpen] = useState(false);
  useEffect(() => setEventOpen(false), [alert.id]);

  return (
    <section className="panel detail-panel">
      <PanelHeading title="Selected alert" description={alert.id} />
      <h2 className="detail-title">{alert.title}</h2>
      <div className="badge-row"><SeverityBadge severity={alert.severity} /><StatusBadge status={status} /></div>
      <div className="detail-fields">
        <div><span className="field-label">Endpoint</span><strong>{alert.host}</strong></div>
        <div><span className="field-label">First seen</span><strong>{alert.time}</strong></div>
        <div><span className="field-label">Rule ID</span><strong className="mono-value">{alert.rule}</strong></div>
        <div><span className="field-label">Source</span><strong>{alert.source}</strong></div>
        <div><span className="field-label">Analyst</span><strong>{status === 'New' ? 'Unassigned' : alert.analyst}</strong></div>
        <div><span className="field-label">Technique</span><strong>{alert.technique}</strong></div>
      </div>
      <div className="detail-section">
        <h3>What to review</h3>
        <p>{alert.description}</p>
      </div>
      <details className="event-details" open={eventOpen} onToggle={(event) => setEventOpen(event.currentTarget.open)}>
        <summary>{alert.live ? 'Wazuh event fields' : 'Sample event fields'}</summary>
        <dl className="event-field-list">
          <div><dt>rule.id</dt><dd>{alert.rule}</dd></div>
          <div><dt>agent.name</dt><dd>{alert.host}</dd></div>
          <div><dt>data.source</dt><dd>{alert.source}</dd></div>
          <div><dt>record.type</dt><dd>{alert.live ? 'Alert summary · raw event not included' : 'Sample only · no raw event attached'}</dd></div>
        </dl>
      </details>
      <label className="field-label notes-label" htmlFor="alert-notes">Investigation notes</label>
      <textarea id="alert-notes" className="notes-input" value={notes} onChange={(event) => onNotesChange(event.target.value)} placeholder="Record what you checked and what you found." rows="4" />
      <div className="detail-actions">
        {status === 'New' && <button className="button button-primary" type="button" onClick={() => onStatusChange('In progress')}>Start investigation</button>}
        {status === 'In progress' && <button className="button button-primary" type="button" onClick={() => onStatusChange('Closed')}>Close alert</button>}
        {status === 'Closed' && <span className="closed-note">This alert is closed.</span>}
        <button className="button button-secondary" type="button" onClick={onSaveNotes}>Save notes</button>
      </div>
      <p className="local-save-note">Workflow changes and notes are saved in this browser.</p>
    </section>
  );
}

function AlertsPage({ alerts, dataMode, statusForAlert, onStatusChange, notesForAlert, onSaveAlertNotes, initialSelectedId, onRememberAlert }) {
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All severities');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [selectedId, setSelectedId] = useState('ALT-017');
  const [notesDraft, setNotesDraft] = useState('');
  const selected = alerts.find((item) => item.id === selectedId) || alerts[0];
  const currentStatus = selected ? statusForAlert(selected) : 'New';

  useEffect(() => {
    if (alerts.some((item) => item.id === initialSelectedId)) setSelectedId(initialSelectedId);
  }, [initialSelectedId, alerts]);

  useEffect(() => {
    setNotesDraft(selected ? notesForAlert(selected) : '');
  }, [selected?.id]);

  const filtered = useMemo(() => alerts.filter((alert) => {
    const matchesQuery = `${alert.title} ${alert.id} ${alert.host} ${alert.rule}`.toLowerCase().includes(query.toLowerCase());
    const matchesSeverity = severityFilter === 'All severities' || alert.severity === severityFilter;
    const matchesStatus = statusFilter === 'All statuses' || statusForAlert(alert) === statusFilter;
    return matchesQuery && matchesSeverity && matchesStatus;
  }), [alerts, query, severityFilter, statusFilter, statusForAlert]);

  return (
    <>
      <PageHeading title="Alerts" description="Review endpoint events, record findings, and track each investigation." />
      <div className="alerts-grid">
        <section className="panel alert-queue-panel">
          <PanelHeading title="Alert queue" description={`${filtered.length} of ${alerts.length} ${dataMode === 'live' ? 'live alerts' : 'sample alerts'}`} />
          <div className="filter-bar">
            <label className="search-control"><span className="visually-hidden">Search alerts</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, endpoint, or rule" /></label>
            <label><span className="visually-hidden">Filter by severity</span><select value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)}><option>All severities</option>{['Critical', 'High', 'Medium', 'Low'].map((value) => <option key={value}>{value}</option>)}</select></label>
            <label><span className="visually-hidden">Filter by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option>{['New', 'In progress', 'Closed'].map((value) => <option key={value}>{value}</option>)}</select></label>
          </div>
          <div className="alert-list full-alert-list" role="list" aria-label="Alerts">
            {filtered.map((alert) => (
              <div role="listitem" key={alert.id}>
                <AlertRow alert={alert} status={statusForAlert(alert)} selected={selected.id === alert.id} onClick={() => { setSelectedId(alert.id); onRememberAlert(alert.id); }} />
              </div>
            ))}
            {filtered.length === 0 && <p className="empty-state">{dataMode === 'live' && alerts.length === 0 ? 'Wazuh has no alerts to show yet.' : `No ${dataMode === 'live' ? 'live' : 'sample'} alerts match those filters.`}</p>}
          </div>
        </section>
        {selected ? <AlertDetail
          alert={selected}
          status={currentStatus}
          notes={notesDraft}
          onNotesChange={setNotesDraft}
          onSaveNotes={() => onSaveAlertNotes(selected.id, notesDraft)}
          onStatusChange={(next) => onStatusChange(selected.id, next)}
        /> : <section className="panel detail-panel empty-state">No alert is selected.</section>}
      </div>
      <p className="page-footnote">{dataMode === 'live' ? 'Live alerts are read from the Wazuh Indexer. Investigation status and notes are saved in this browser.' : 'The queue contains clearly labelled sample records until the Wazuh Indexer is connected.'}</p>
    </>
  );
}

function ManagerHealthPanel({ onViewNotes, managerHealth, indexerHealth }) {
  const badge = healthBadge(managerHealth);
  const indexerBadge = healthBadge(indexerHealth);
  return (
    <section className="panel manager-panel">
      <PanelHeading title="Agent setup" description="Connect an endpoint to receive its security events." />
      <div className="manager-health">
        <div><h3>Wazuh manager health</h3><p>{managerHealth?.message || 'Start the local API to check manager health.'}</p></div>
        <Badge kind={badge.kind}>{badge.label}</Badge>
      </div>
      <div className="health-state-row indexer-health-row"><span className="state-label">Wazuh Indexer</span><Badge kind={indexerBadge.kind}>{indexerBadge.label}</Badge></div>
      <ol className="setup-steps">
        <li><span>1</span> Start the Ubuntu Server Wazuh manager.</li>
        <li><span>2</span> Install and configure an agent on an endpoint.</li>
        <li><span>3</span> Confirm the agent appears as active.</li>
      </ol>
      <p className="setup-caption">Only systems with a Wazuh agent will send endpoint events to the manager.</p>
      <button className="button button-primary" type="button" onClick={onViewNotes}>View setup notes</button>
    </section>
  );
}

function EndpointDetail({ endpoint, alerts, onBack, onViewNotes, showSetupNotes, onCloseNotes, managerHealth, indexerHealth }) {
  const badge = endpoint.live ? agentStatusBadge(endpoint.agentStatus) : { label: 'Sample record', kind: 'neutral' };
  const recentAlerts = alerts.filter((alert) => alert.host === endpoint.id).slice(0, 3);
  return (
    <>
      <button className="back-link" type="button" onClick={onBack}>← Back to endpoint list</button>
      <PageHeading title={endpoint.id} description={endpoint.live ? `${endpoint.name} · live Wazuh record` : `${endpoint.name} · sample inventory record`} />
      <div className="endpoint-detail-grid">
        <section className="panel endpoint-overview-panel">
          <PanelHeading title="Endpoint details" description="Agent state and check-in information." />
          <div className="endpoint-status-row"><span className="field-label">Agent status</span><Badge kind={badge.kind}>{badge.label}</Badge></div>
          <div className="detail-fields endpoint-fields">
            <div><span className="field-label">Operating system</span><strong>{endpoint.os}</strong></div>
            <div><span className="field-label">Agent version</span><strong>{endpoint.version}</strong></div>
            <div><span className="field-label">Last check-in</span><strong>{endpoint.lastSeen}</strong></div>
            <div><span className="field-label">IP address</span><strong>{endpoint.ip || 'Not reported'}</strong></div>
            <div><span className="field-label">Manager</span><strong>{managerHealth?.status === 'connected' ? 'Connected' : 'Not connected'}</strong></div>
          </div>
          <div className="detail-section"><h3>Endpoint record</h3><p>{endpoint.notes}</p></div>
          <div className="recent-activity">
            <h3>Recent activity</h3>
            {recentAlerts.length ? recentAlerts.map((alert) => <p key={alert.id}><SeverityBadge severity={alert.severity} /> {alert.title}</p>) : <p>{endpoint.live ? 'No matching Wazuh alerts are in the current alert window.' : 'No agent events have been received for this sample endpoint.'}</p>}
          </div>
        </section>
        <ManagerHealthPanel onViewNotes={onViewNotes} managerHealth={managerHealth} indexerHealth={indexerHealth} />
      </div>
      {showSetupNotes && <SetupNotesDialog onClose={onCloseNotes} />}
    </>
  );
}

function EndpointsPage({ endpoints, endpointDataMode, alerts, onNavigate, managerHealth, indexerHealth }) {
  const [selectedId, setSelectedId] = useState(null);
  const [showSetupNotes, setShowSetupNotes] = useState(false);
  const selected = endpoints.find((endpoint) => endpoint.id === selectedId);
  if (selected) {
    return <EndpointDetail endpoint={selected} alerts={alerts} onBack={() => setSelectedId(null)} onViewNotes={() => setShowSetupNotes(true)} showSetupNotes={showSetupNotes} onCloseNotes={() => setShowSetupNotes(false)} managerHealth={managerHealth} indexerHealth={indexerHealth} />;
  }

  return (
    <>
      <PageHeading title="Endpoints" description="Review the systems that send events to this lab." />
      <div className="endpoints-grid">
        <section className="panel endpoint-list-panel">
          <PanelHeading title="Lab endpoints" description={endpointDataMode === 'live' ? 'Agent inventory reported by the Wazuh Manager API.' : 'Sample inventory; enrollment status is not connected to a live agent.'} />
          <div className="endpoint-list">
            {endpoints.filter((endpoint) => endpoint.agentId !== '000').map((endpoint) => {
              const badge = endpoint.live ? agentStatusBadge(endpoint.agentStatus) : { label: 'Sample record', kind: 'neutral' };
              return (
              <button key={endpoint.id} type="button" className="endpoint-row" onClick={() => setSelectedId(endpoint.id)}>
                <span className="endpoint-row-copy"><strong>{endpoint.id}</strong><span>{endpoint.name} · {endpoint.os}</span></span>
                <Badge kind={badge.kind}>{badge.label}</Badge>
              </button>
            );})}
            {endpoints.filter((endpoint) => endpoint.agentId !== '000').length === 0 && <p className="empty-state">{endpointDataMode === 'live' ? 'No endpoint agents are registered yet.' : 'No sample endpoints are available.'}</p>}
          </div>
          <p className="endpoint-list-note">Only systems with a Wazuh agent will send endpoint events to the manager.</p>
        </section>
        <ManagerHealthPanel onViewNotes={() => setShowSetupNotes(true)} managerHealth={managerHealth} indexerHealth={indexerHealth} />
      </div>
      {showSetupNotes && <SetupNotesDialog onClose={() => setShowSetupNotes(false)} onOpenEndpoints={() => { setShowSetupNotes(false); onNavigate('endpoints'); }} />}
    </>
  );
}

function SetupNotesDialog({ onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog panel" role="dialog" aria-modal="true" aria-labelledby="setup-title">
        <PanelHeading title="Wazuh setup notes" description="The frontend is ready for a local manager connection." />
        <h2 id="setup-title" className="dialog-title">What needs to be connected</h2>
        <ol className="setup-steps dialog-steps">
          <li><span>1</span> Install the Wazuh manager on Ubuntu Server and record its reachable lab address.</li>
          <li><span>2</span> Install an agent on the endpoint you want to monitor and point it to the manager.</li>
          <li><span>3</span> Configure the backend API to check manager health and read agent state.</li>
        </ol>
        <p className="setup-caption">This screen currently displays sample inventory only. It will show actual status after the manager and API are configured.</p>
        <div className="dialog-actions"><button className="button button-primary" type="button" onClick={onClose}>Close notes</button></div>
      </section>
    </div>
  );
}

function CasesPage({ cases, onUpdateCase, onCreateCase, onOpenAlert }) {
  const [selectedId, setSelectedId] = useState(cases[0]?.id);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSeverity, setNewSeverity] = useState('Medium');
  useEffect(() => {
    if (!cases.some((item) => item.id === selectedId) && cases[0]) setSelectedId(cases[0].id);
  }, [cases, selectedId]);
  const selected = cases.find((item) => item.id === selectedId) || cases[0];

  function submitCase(event) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const created = onCreateCase({ title, severity: newSeverity });
    setSelectedId(created.id);
    setNewTitle('');
    setCreating(false);
  }

  return (
    <>
      <PageHeading title="Cases" description="Track investigation ownership, findings, and next steps." action actionLabel="New case" onAction={() => setCreating((value) => !value)} />
      <div className="cases-grid">
        <section className="panel case-list-panel">
          <PanelHeading title="Investigation cases" description={`${cases.length} local cases`} />
          {creating && (
            <form className="new-case-form" onSubmit={submitCase}>
              <label className="form-field"><span>Case title</span><input autoFocus maxLength="100" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="Describe the investigation" required /></label>
              <label className="form-field"><span>Severity</span><select value={newSeverity} onChange={(event) => setNewSeverity(event.target.value)}>{['Critical', 'High', 'Medium', 'Low'].map((value) => <option key={value}>{value}</option>)}</select></label>
              <div className="form-actions"><button className="button button-primary" type="submit">Create draft case</button><button className="button button-secondary" type="button" onClick={() => setCreating(false)}>Cancel</button></div>
            </form>
          )}
          <div className="case-list">
            {cases.map((item) => (
              <button className={`case-row ${selected?.id === item.id ? 'is-selected' : ''}`} key={item.id} type="button" onClick={() => setSelectedId(item.id)}>
                <span className={`severity-marker marker-${severityKind(item.severity)}`} aria-hidden="true" />
                <span className="case-row-copy"><strong>{item.title}</strong><span>{item.id} · {item.owner} · {item.opened}</span></span>
                <span className="case-row-badges"><SeverityBadge severity={item.severity} /><StatusBadge status={item.status} /></span>
              </button>
            ))}
          </div>
        </section>
        {selected ? (
          <section className="panel case-detail-panel">
            <PanelHeading title="Selected case" description={selected.id} />
            <h2 className="detail-title">{selected.title}</h2>
            <div className="badge-row"><SeverityBadge severity={selected.severity} /><StatusBadge status={selected.status} /></div>
            <div className="detail-fields">
              <div><span className="field-label">Owner</span><strong>{selected.owner}</strong></div>
              <div><span className="field-label">Opened</span><strong>{selected.opened}</strong></div>
              <div><span className="field-label">Linked alert</span><strong>{selected.alertId || 'None'}</strong></div>
              <div><span className="field-label">Source</span><strong>Local sample data</strong></div>
            </div>
            <div className="detail-section"><h3>Investigation summary</h3><p>{selected.summary}</p></div>
            <div className="detail-section"><h3>Analyst notes</h3><p>{selected.notes || 'No case notes recorded yet.'}</p></div>
            <div className="detail-actions">
              {selected.alertId && <button className="button button-secondary" type="button" onClick={() => onOpenAlert(selected.alertId)}>Open linked alert</button>}
              {selected.status !== 'In progress' && selected.status !== 'Closed' && <button className="button button-secondary" type="button" onClick={() => onUpdateCase(selected.id, 'In progress')}>Start investigation</button>}
              {selected.status === 'In progress' && <button className="button button-secondary" type="button" onClick={() => onUpdateCase(selected.id, 'Closed')}>Close case</button>}
              {selected.status === 'Closed' && <span className="closed-note">This case is closed.</span>}
            </div>
          </section>
        ) : <section className="panel empty-state">Create a case to start tracking an investigation.</section>}
      </div>
    </>
  );
}

function reportMarkdown(report, caseRecord, alert) {
  return `# ${report.title}\n\n- Report: ${report.id}\n- Status: ${report.status}\n- Severity: ${report.severity}\n- Case: ${caseRecord?.id || report.caseId}\n- Updated: ${report.updated}\n\n## Summary\n\n${caseRecord?.summary || 'No case summary is available.'}\n\n## Related alert\n\n${alert ? `${alert.id} — ${alert.title} (${alert.severity}) on ${alert.host}.` : 'No linked alert.'}\n\n## Analyst notes\n\n${caseRecord?.notes || 'No analyst notes recorded.'}\n\n## Data source\n\nWatchfloor local sample data. This report does not contain live Wazuh telemetry.\n`;
}

function ReportsPage({ reports, cases, alerts, onCreateReport, onDownload }) {
  const [selectedId, setSelectedId] = useState(reports[0]?.id);
  useEffect(() => {
    if (!reports.some((item) => item.id === selectedId) && reports[0]) setSelectedId(reports[0].id);
  }, [reports, selectedId]);
  const selected = reports.find((item) => item.id === selectedId) || reports[0];
  const linkedCase = cases.find((item) => item.id === selected?.caseId);
  const linkedAlert = alerts.find((item) => item.id === linkedCase?.alertId);

  return (
    <>
      <PageHeading title="Reports" description="Prepare a concise incident summary from the cases tracked in this lab." action actionLabel="Create incident report" onAction={() => {
        const report = onCreateReport();
        setSelectedId(report.id);
      }} />
      <div className="reports-grid">
        <section className="panel report-list-panel">
          <PanelHeading title="Incident reports" description="Drafts are stored in this browser until the backend is connected." />
          <div className="report-list">
            {reports.map((item) => (
              <button className={`report-row ${selected?.id === item.id ? 'is-selected' : ''}`} type="button" key={item.id} onClick={() => setSelectedId(item.id)}>
                <span className={`severity-marker marker-${severityKind(item.severity)}`} aria-hidden="true" />
                <span className="report-row-copy"><strong>{item.title}</strong><span>{item.id} · Updated {item.updated}</span></span>
                <span className="report-row-badges"><SeverityBadge severity={item.severity} /><StatusBadge status={item.status} /></span>
              </button>
            ))}
            {reports.length === 0 && <p className="empty-state">No incident reports have been created.</p>}
          </div>
        </section>
        {selected ? (
          <section className="panel report-detail-panel">
            <PanelHeading title="Report contents" description="Review the source case before sharing this draft." />
            <h2 className="detail-title">{selected.title}</h2>
            <div className="badge-row"><SeverityBadge severity={selected.severity} /><StatusBadge status={selected.status} /></div>
            <div className="detail-fields">
              <div><span className="field-label">Report ID</span><strong className="mono-value">{selected.id}</strong></div>
              <div><span className="field-label">Linked case</span><strong>{linkedCase?.id || selected.caseId}</strong></div>
              <div><span className="field-label">Updated</span><strong>{selected.updated}</strong></div>
              <div><span className="field-label">Source</span><strong>Local sample data</strong></div>
            </div>
            <div className="report-preview">
              <h3>Summary</h3>
              <p>{linkedCase?.summary || 'No case summary is available.'}</p>
              <h3>Related alert</h3>
              <p>{linkedAlert ? `${linkedAlert.id} · ${linkedAlert.title} · ${linkedAlert.host}` : 'No linked alert.'}</p>
              <h3>Analyst notes</h3>
              <p>{linkedCase?.notes || 'No analyst notes recorded.'}</p>
            </div>
            <p className="report-caveat">This draft uses sample data. It does not include live Wazuh telemetry.</p>
            <button className="button button-secondary" type="button" onClick={() => onDownload(selected, linkedCase, linkedAlert)}>Download Markdown</button>
          </section>
        ) : <section className="panel empty-state">Create a report draft from a case.</section>}
      </div>
    </>
  );
}

export default function App() {
  const [page, setPage] = useState('overview');
  const [managerHealth, setManagerHealth] = useState(null);
  const [indexerHealth, setIndexerHealth] = useState(null);
  const [alerts, setAlerts] = useState(sampleAlerts);
  const [endpoints, setEndpoints] = useState(sampleEndpoints);
  const [alertDataMode, setAlertDataMode] = useState('sample');
  const [endpointDataMode, setEndpointDataMode] = useState('sample');
  const [requestedAlertId, setRequestedAlertId] = useState('ALT-017');
  const [theme, setTheme] = useState(() => readStored('watchfloor-theme', 'light'));
  const [alertStatuses, setAlertStatuses] = useState(() => readStored('watchfloor-alert-statuses', {}));
  const [alertNotes, setAlertNotes] = useState(() => readStored('watchfloor-alert-notes', {}));
  const [cases, setCases] = useState(() => readStored('watchfloor-cases', sampleCases));
  const [reports, setReports] = useState(() => readStored('watchfloor-reports', sampleReports));
  const [toast, setToast] = useState('');

  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('watchfloor-theme', JSON.stringify(theme)); }, [theme]);
  useEffect(() => { localStorage.setItem('watchfloor-alert-statuses', JSON.stringify(alertStatuses)); }, [alertStatuses]);
  useEffect(() => { localStorage.setItem('watchfloor-alert-notes', JSON.stringify(alertNotes)); }, [alertNotes]);
  useEffect(() => { localStorage.setItem('watchfloor-cases', JSON.stringify(cases)); }, [cases]);
  useEffect(() => { localStorage.setItem('watchfloor-reports', JSON.stringify(reports)); }, [reports]);
  useEffect(() => {
    let mounted = true;
    const refreshLabData = async () => {
      try {
        const response = await fetch('/api/health');
        if (!response.ok) throw new Error('Backend API is unavailable.');
        const payload = await response.json();
        const manager = payload.components?.wazuh_manager || { status: 'unavailable', message: 'Manager health is not available.' };
        const indexer = payload.components?.wazuh_indexer || { status: 'unavailable', message: 'Indexer health is not available.' };
        if (mounted) setManagerHealth(manager);
        if (mounted) setIndexerHealth(indexer);

        if (manager.status === 'connected') {
          try {
            const agentResponse = await fetch('/api/wazuh/agents');
            if (!agentResponse.ok) throw new Error('Agent inventory request failed.');
            const agentPayload = await agentResponse.json();
            if (mounted) {
              setEndpoints((agentPayload.items || []).map(mapWazuhAgent));
              setEndpointDataMode('live');
            }
          } catch {
            if (mounted) {
              setManagerHealth({ status: 'degraded', message: 'Manager responded, but the agent inventory could not be loaded. Showing sample inventory.' });
              setEndpoints(sampleEndpoints);
              setEndpointDataMode('sample');
            }
          }
        } else if (mounted) {
          setEndpoints(sampleEndpoints);
          setEndpointDataMode('sample');
        }

        if (indexer.status === 'connected') {
          try {
            const alertResponse = await fetch('/api/alerts?limit=100');
            if (!alertResponse.ok) throw new Error('Alert request failed.');
            const alertPayload = await alertResponse.json();
            if (mounted) {
              setAlerts(alertPayload.items || []);
              setAlertDataMode('live');
            }
          } catch {
            if (mounted) {
              setIndexerHealth({ status: 'degraded', message: 'Indexer responded, but the alert query failed. Showing sample alerts.' });
              setAlerts(sampleAlerts);
              setAlertDataMode('sample');
            }
          }
        } else if (mounted) {
          setAlerts(sampleAlerts);
          setAlertDataMode('sample');
        }
      } catch {
        if (mounted) {
          setManagerHealth({ status: 'unavailable', message: 'Backend API is offline. Sample records remain active.' });
          setIndexerHealth({ status: 'unavailable', message: 'Backend API is offline. Sample records remain active.' });
          setAlerts(sampleAlerts);
          setEndpoints(sampleEndpoints);
          setAlertDataMode('sample');
          setEndpointDataMode('sample');
        }
      }
    };
    refreshLabData();
    const interval = window.setInterval(refreshLabData, 30000);
    return () => { mounted = false; window.clearInterval(interval); };
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const statusForAlert = (alert) => alertStatuses[alert.id] || alert.status;
  const notesForAlert = (alert) => alertNotes[alert.id] ?? alert.notes;

  function updateAlertStatus(id, status) {
    setAlertStatuses((current) => ({ ...current, [id]: status }));
    setToast(`Alert ${status.toLowerCase()}.`);
  }

  function saveAlertNotes(id, notes) {
    setAlertNotes((current) => ({ ...current, [id]: notes }));
    setToast('Notes saved in this browser.');
  }

  function updateCase(id, status) {
    setCases((current) => current.map((item) => item.id === id ? { ...item, status, owner: item.owner === 'Unassigned' ? 'Local analyst' : item.owner } : item));
    setToast(`Case ${status.toLowerCase()}.`);
  }

  function createCase({ title, severity }) {
    const number = 1047 + Math.max(0, cases.length - sampleCases.length);
    const item = {
      id: `CASE-${number}`,
      title,
      severity,
      status: 'Draft',
      alertId: '',
      owner: 'Local analyst',
      opened: 'Dec 02, Local time',
      summary: 'Add the evidence reviewed, affected endpoint, and outcome of this investigation.',
      notes: '',
    };
    setCases((current) => [item, ...current]);
    setToast(`${item.id} draft created.`);
    return item;
  }

  function createReport() {
    const chosenCase = cases.find((item) => item.status !== 'Closed') || cases[0];
    const number = 3 + Math.max(0, reports.length - sampleReports.length);
    const report = {
      id: `RPT-${String(number).padStart(3, '0')}`,
      title: chosenCase ? `${chosenCase.title} report` : 'Incident report draft',
      severity: chosenCase?.severity || 'Medium',
      status: 'Draft',
      caseId: chosenCase?.id || 'Unlinked',
      updated: 'Dec 02, Local time',
    };
    setReports((current) => [report, ...current]);
    setToast('Report draft created.');
    return report;
  }

  function downloadReport(report, caseRecord, alert) {
    const content = reportMarkdown(report, caseRecord, alert);
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${report.id.toLowerCase()}-${report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setToast('Markdown report downloaded.');
  }

  function openAlert(id) {
    setRequestedAlertId(id);
    setPage('alerts');
  }

  return (
    <div className="app-shell">
      <Sidebar page={page} onNavigate={setPage} alertCount={alerts.length} managerHealth={managerHealth} dataMode={alertDataMode} />
      <main className="workspace">
        <Header page={page} theme={theme} onToggleTheme={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')} managerHealth={managerHealth} />
        <div className="content-canvas">
          {page === 'overview' && <OverviewPage alerts={alerts} cases={cases} statusForAlert={statusForAlert} onNavigate={setPage} onSelectAlert={openAlert} managerHealth={managerHealth} indexerHealth={indexerHealth} dataMode={alertDataMode} />}
          {page === 'alerts' && <AlertsPage alerts={alerts} dataMode={alertDataMode} statusForAlert={statusForAlert} onStatusChange={updateAlertStatus} notesForAlert={notesForAlert} onSaveAlertNotes={saveAlertNotes} initialSelectedId={requestedAlertId} onRememberAlert={setRequestedAlertId} />}
          {page === 'endpoints' && <EndpointsPage endpoints={endpoints} endpointDataMode={endpointDataMode} alerts={alerts} onNavigate={setPage} managerHealth={managerHealth} indexerHealth={indexerHealth} />}
          {page === 'cases' && <CasesPage cases={cases} onUpdateCase={updateCase} onCreateCase={createCase} onOpenAlert={openAlert} />}
          {page === 'reports' && <ReportsPage reports={reports} cases={cases} alerts={alerts} onCreateReport={createReport} onDownload={downloadReport} />}
        </div>
      </main>
      {toast && <div className="toast-message" role="status">{toast}</div>}
    </div>
  );
}
