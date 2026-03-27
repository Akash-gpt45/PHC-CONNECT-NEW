// ═══════════════════════════════════════════════════════════
// DATA
// ═══════════════════════════════════════════════════════════
const PHC_LAT = 11.7300, PHC_LNG = 78.8200; // Kallakurichi PHC coords

const ROLES = {
  doctor:     { label: 'Doctor',       icon: '🩺', color: '#3b82f6', pages: ['dashboard','attendance','patients','appointments','alerts'] },
  phc_admin:  { label: 'PHC Admin',    icon: '🏥', color: '#00d4aa', pages: ['dashboard','attendance','inventory','staff','alerts','reports'] },
  ddhs_admin: { label: 'DDHS Admin',   icon: '🏛️', color: '#f59e0b', pages: ['dashboard','district','inventory','staff','cron','alerts','reports'] },
  community:  { label: 'Community',    icon: '👥', color: '#a855f7', pages: ['dashboard','appointments','alerts'] }
};

const USERS = {
  doctor:     { name:'Dr. Ramesh Kumar', initials:'DR', phc:'PHC Kallakurichi' },
  phc_admin:  { name:'Admin Priya S.',   initials:'AP', phc:'PHC Kallakurichi' },
  ddhs_admin: { name:'Dir. Arjun M.',    initials:'AM', phc:'DDHS Villupuram' },
  community:  { name:'Meena Devi',       initials:'MD', phc:'Kallakurichi' }
};

let currentRole = 'doctor';
let attendanceState = { status: 'pending', faceVerified: false, gpsVerified: false };
let cronTimer = null, cronSec = 0, cronTotal = 7200;

// Inventory data
let inventory = [
  { id:1, name:'Paracetamol 500mg', icon:'💊', category:'Analgesic', stock:42, unit:'strips', expiry:'2025-12-15', lowThresh:50 },
  { id:2, name:'Amoxicillin 250mg', icon:'💉', category:'Antibiotic', stock:120, unit:'caps', expiry:'2026-08-20', lowThresh:100 },
  { id:3, name:'ORS Sachets',       icon:'🧂', category:'Electrolyte', stock:18, unit:'packs', expiry:'2025-04-05', lowThresh:30 },
  { id:4, name:'Dettol 500ml',      icon:'🧴', category:'Antiseptic', stock:8, unit:'bottles', expiry:'2026-11-01', lowThresh:15 },
  { id:5, name:'Insulin Vials',     icon:'🩸', category:'Hormones', stock:25, unit:'vials', expiry:'2025-05-10', lowThresh:20 },
  { id:6, name:'BP Tablets',        icon:'❤️', category:'Cardiac', stock:200, unit:'tabs', expiry:'2026-07-30', lowThresh:100 },
  { id:7, name:'Gloves (Box)',      icon:'🧤', category:'PPE', stock:4, unit:'boxes', expiry:'2027-01-01', lowThresh:10 },
];

// Attendance records
let attendanceLog = [
  { name:'Dr. Ramesh Kumar', time:'09:02 AM', face:'✅', gps:'✅', status:'present', dist:'48m' },
  { name:'Dr. Lakshmi P.',   time:'09:15 AM', face:'✅', gps:'✅', status:'present', dist:'62m' },
  { name:'Dr. Suresh M.',    time:'—',        face:'—',  gps:'—',  status:'absent',  dist:'—' },
  { name:'Dr. Anitha R.',    time:'09:30 AM', face:'✅', gps:'❌', status:'flagged',  dist:'340m' },
  { name:'Dr. Karthik B.',   time:'10:01 AM', face:'✅', gps:'✅', status:'present', dist:'77m' },
];

// Patients
let patients = [
  { id:'P001', name:'Ravi Kumar',   age:45, village:'Mangalam', condition:'Hypertension',  last:'2025-03-18', status:'stable' },
  { id:'P002', name:'Selvi D.',     age:32, village:'Kovai',    condition:'Diabetes T2',    last:'2025-03-20', status:'stable' },
  { id:'P003', name:'Murugan S.',   age:67, village:'Chinnar',  condition:'TB (active)',     last:'2025-03-21', status:'critical' },
  { id:'P004', name:'Kamala R.',    age:28, village:'Attur',    condition:'Pregnancy 32wk', last:'2025-03-22', status:'monitor' },
  { id:'P005', name:'Arumugam T.',  age:55, village:'Ulundai',  condition:'Asthma',          last:'2025-03-19', status:'stable' },
];

// Appointments
let appointments = [
  { time:'09:00', name:'Ravi Kumar', type:'Follow-up', status:'done' },
  { time:'10:30', name:'Devi A.',    type:'New Patient', status:'waiting' },
  { time:'11:00', name:'Murugan S.',type:'TB Review',   status:'in-progress' },
  { time:'14:00', name:'Baby S.',   type:'Vaccination', status:'upcoming' },
  { time:'15:30', name:'Selvi D.',  type:'DM Review',   status:'upcoming' },
];

// Alerts
let alerts = [
  { type:'danger', icon:'🔴', title:'Doctor Absence Alert', msg:'Dr. Suresh M. has not checked in at PHC Sankari for 3+ hours.', time:'10:15 AM' },
  { type:'warn',   icon:'🟠', title:'Low Stock: ORS Sachets', msg:'ORS Sachets at PHC Kallakurichi — only 18 packs remaining (threshold: 30).', time:'09:45 AM' },
  { type:'warn',   icon:'🟠', title:'Near Expiry: Paracetamol', msg:'42 strips of Paracetamol expire in 24 days.', time:'08:30 AM' },
  { type:'warn',   icon:'🟡', title:'GPS Mismatch — Dr. Anitha', msg:'Check-in attempted 340m from PHC boundary (limit: 100m). Flagged.', time:'09:30 AM' },
  { type:'danger', icon:'🔴', title:'Emergency: Murugan S.', msg:'Patient vitals critical — TB patient requires immediate specialist review.', time:'11:02 AM' },
];

// PHC district data
let phcData = [
  { phc:'PHC Kallakurichi', doctors:5, present:4, inventory:'Good', alerts:2 },
  { phc:'PHC Sankari',      doctors:3, present:1, inventory:'Low',  alerts:4 },
  { phc:'PHC Attur',        doctors:4, present:4, inventory:'Good', alerts:0 },
  { phc:'PHC Chinnar',      doctors:2, present:2, inventory:'Good', alerts:1 },
  { phc:'PHC Ulundai',      doctors:3, present:2, inventory:'Low',  alerts:3 },
];

// ═══════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════
function updateDemoUser() {
  const r = document.getElementById('roleSelect').value;
  const emails = { doctor:'dr.ramesh@phc.gov.in', phc_admin:'admin.priya@phc.gov.in', ddhs_admin:'dir.arjun@ddhs.gov.in', community:'meena.devi@citizen.in' };
  document.getElementById('loginEmail').value = emails[r];
}

function doLogin() {
  currentRole = document.getElementById('roleSelect').value;
  document.getElementById('loginScreen').style.opacity = '0';
  document.getElementById('loginScreen').style.transition = 'opacity .4s';
  setTimeout(() => {
    document.getElementById('loginScreen').style.display = 'none';
    initApp();
  }, 400);
}

function doLogout() {
  location.reload();
}

// ═══════════════════════════════════════════════════════════
// APP INIT
// ═══════════════════════════════════════════════════════════
function initApp() {
  const shell = document.getElementById('appShell');
  shell.classList.add('active');
  const u = USERS[currentRole];
  const r = ROLES[currentRole];
  document.getElementById('sidebarAvatar').textContent = u.initials;
  document.getElementById('sidebarAvatar').style.background = r.color;
  document.getElementById('sidebarName').textContent = u.name;
  document.getElementById('sidebarRole').textContent = r.label + ' · ' + u.phc;
  document.getElementById('roleBadge').textContent = r.label;

  buildNav();
  startClock();
  startCron();
  showPage('dashboard');
}

function buildNav() {
  const r = ROLES[currentRole];
  const navDef = {
    dashboard:    { label:'Dashboard',   icon:'📊' },
    attendance:   { label:'Attendance',  icon:'✅' },
    patients:     { label:'Patients',    icon:'🫀' },
    appointments: { label:'Appointments',icon:'📅' },
    inventory:    { label:'Inventory',   icon:'📦' },
    staff:        { label:'Staff',       icon:'👨‍⚕️' },
    district:     { label:'District Map',icon:'🗺️' },
    cron:         { label:'Cron Jobs',   icon:'⏱️' },
    alerts:       { label:'Alerts',      icon:'🔔' },
    reports:      { label:'Reports',     icon:'📈' },
  };
  const nav = document.getElementById('sidebarNav');
  nav.innerHTML = '<div class="nav-section">Navigation</div>';
  r.pages.forEach(p => {
    const def = navDef[p];
    const el = document.createElement('div');
    el.className = 'nav-item';
    el.id = 'nav-' + p;
    el.innerHTML = `<span class="ico">${def.icon}</span>${def.label}`;
    el.onclick = () => showPage(p);
    nav.appendChild(el);
  });
}

function showPage(id) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navEl = document.getElementById('nav-' + id);
  if (navEl) navEl.classList.add('active');
  const pageTitles = { dashboard:'Dashboard', attendance:'Attendance & Verification', patients:'Patient Records', appointments:'Appointments', inventory:'Smart Inventory', staff:'Staff Management', district:'District Overview', cron:'Scheduled Jobs', alerts:'Alerts & Notifications', reports:'Reports & Analytics' };
  document.getElementById('pageTitle').textContent = pageTitles[id] || id;

  const content = document.getElementById('mainContent');
  content.innerHTML = '';
  const page = document.createElement('div');
  page.className = 'page active';
  page.innerHTML = getPageHTML(id);
  content.appendChild(page);
  bindPageEvents(id);
}

// ═══════════════════════════════════════════════════════════
// CLOCK
// ═══════════════════════════════════════════════════════════
function startClock() {
  function tick() {
    const now = new Date();
    document.getElementById('clockDisplay').textContent = now.toLocaleTimeString('en-IN', { hour12: false });
  }
  tick();
  setInterval(tick, 1000);
}

// ═══════════════════════════════════════════════════════════
// CRON
// ═══════════════════════════════════════════════════════════
function startCron() {
  cronTimer = setInterval(() => {
    cronSec++;
    if (cronSec >= cronTotal) {
      cronSec = 0;
      runCronJob();
    }
    updateCronDisplay();
  }, 1000);
  // Start at 80% into cycle for demo
  cronSec = Math.floor(cronTotal * 0.8);
}

function runCronJob() {
  showToast('🤖 Cron: Attendance verification complete — 2 absences detected');
  // Refresh alerts page if open
}

function updateCronDisplay() {
  const el = document.getElementById('cronProgress');
  if (!el) return;
  const pct = Math.round((cronSec / cronTotal) * 100);
  el.style.setProperty('--prog', pct + '%');
  const rem = cronTotal - cronSec;
  const m = Math.floor(rem / 60), s = rem % 60;
  const nextEl = document.getElementById('cronNext');
  if (nextEl) nextEl.textContent = `Next run in: ${m}m ${s < 10 ? '0' : ''}${s}s`;
  const pctEl = document.getElementById('cronPct');
  if (pctEl) pctEl.textContent = pct + '%';
}

// ═══════════════════════════════════════════════════════════
// HAVERSINE GPS
// ═══════════════════════════════════════════════════════════
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function simulateGPS() {
  // Simulate doc being ~68m from PHC
  const lat = PHC_LAT + (Math.random() * 0.0012 - 0.0006);
  const lng = PHC_LNG + (Math.random() * 0.0012 - 0.0006);
  const dist = Math.round(haversine(PHC_LAT, PHC_LNG, lat, lng));
  return { lat, lng, dist, withinBounds: dist <= 100 };
}

// ═══════════════════════════════════════════════════════════
// PAGE HTML BUILDERS
// ═══════════════════════════════════════════════════════════
function getPageHTML(id) {
  if (id === 'dashboard') return pageDashboard();
  if (id === 'attendance') return pageAttendance();
  if (id === 'patients') return pagePatients();
  if (id === 'appointments') return pageAppointments();
  if (id === 'inventory') return pageInventory();
  if (id === 'staff') return pageStaff();
  if (id === 'district') return pageDistrict();
  if (id === 'cron') return pageCron();
  if (id === 'alerts') return pageAlerts();
  if (id === 'reports') return pageReports();
  return '<p>Page not found</p>';
}

// ── DASHBOARD ──────────────────────────────────────────────
function pageDashboard() {
  const today = new Date().toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
  const isDoctor = currentRole === 'doctor';
  const isDdhs = currentRole === 'ddhs_admin';

  const alertCount = alerts.filter(a=>a.type==='danger').length;
  const lowStock = inventory.filter(i => i.stock < i.lowThresh).length;
  const nearExpiry = inventory.filter(i => { const d=(new Date(i.expiry)-new Date())/86400000; return d<=30&&d>0; }).length;

  return `
    <div style="margin-bottom:8px;color:var(--muted);font-size:13px">${today}</div>
    <div class="stats-grid">
      <div class="stat-card">
        <div class="glow" style="background:var(--success)"></div>
        <div class="stat-icon">👨‍⚕️</div>
        <div class="stat-label">Doctors Present</div>
        <div class="stat-value text-success">${isDdhs?14:4}</div>
        <div class="stat-sub">✅ <span>of ${isDdhs?17:5} on duty today</span></div>
      </div>
      <div class="stat-card">
        <div class="glow" style="background:var(--danger)"></div>
        <div class="stat-icon">🔴</div>
        <div class="stat-label">Critical Alerts</div>
        <div class="stat-value text-danger">${alertCount}</div>
        <div class="stat-sub">⚠️ <span>Require immediate action</span></div>
      </div>
      <div class="stat-card">
        <div class="glow" style="background:var(--warn)"></div>
        <div class="stat-icon">📦</div>
        <div class="stat-label">Inventory Flags</div>
        <div class="stat-value text-warn">${lowStock + nearExpiry}</div>
        <div class="stat-sub">📉 <span>${lowStock} low · ${nearExpiry} expiring</span></div>
      </div>
      <div class="stat-card">
        <div class="glow" style="background:var(--accent2)"></div>
        <div class="stat-icon">🫀</div>
        <div class="stat-label">${isDdhs?'PHCs Online':'Patients Today'}</div>
        <div class="stat-value text-accent">${isDdhs?'4/5':12}</div>
        <div class="stat-sub">📅 <span>${isDdhs?'1 PHC flagged':'Consultations scheduled'}</span></div>
      </div>
    </div>

    <div class="two-col">
      <div>
        <div class="card">
          <div class="card-title">🔔 Recent Alerts</div>
          ${alerts.slice(0,3).map(a=>`
            <div class="alert-banner ${a.type}" style="margin-bottom:10px">
              <span style="font-size:18px">${a.icon}</span>
              <div>
                <div style="font-weight:600;font-size:13px">${a.title}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px">${a.msg.substring(0,70)}…</div>
              </div>
              <span style="margin-left:auto;font-size:11px;color:var(--muted);white-space:nowrap">${a.time}</span>
            </div>
          `).join('')}
          <button class="btn btn-secondary" style="font-size:12px;padding:8px 14px" onclick="showPage('alerts')">View all alerts →</button>
        </div>

        <div class="card">
          <div class="card-title">⏱️ Cron Verification Status</div>
          <div class="cron-track">
            <div class="cron-ring" id="cronProgress" style="--prog:80%">
              <span class="cron-label" id="cronPct">80%</span>
            </div>
            <div class="cron-info">
              <div class="cron-name">Auto Attendance Verification</div>
              <div class="cron-next" id="cronNext">Loading…</div>
              <div style="margin-top:6px"><span class="badge badge-success">● Running</span></div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <div class="card">
          <div class="card-title">📅 Today's Schedule</div>
          ${appointments.map(a=>{
            const colors = { done:'var(--muted)', waiting:'var(--accent2)', 'in-progress':'var(--accent)', upcoming:'var(--muted)' };
            const badges = { done:'badge-info', waiting:'badge-warn', 'in-progress':'badge-success', upcoming:'badge-info' };
            return `
            <div style="display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid var(--border)">
              <span class="mono" style="font-size:12px;color:var(--muted);min-width:44px">${a.time}</span>
              <div style="flex:1">
                <div style="font-size:13.5px;font-weight:500">${a.name}</div>
                <div style="font-size:12px;color:var(--muted)">${a.type}</div>
              </div>
              <span class="badge ${badges[a.status]}">${a.status}</span>
            </div>`}).join('')}
        </div>

        ${isDoctor ? `
        <div class="card">
          <div class="card-title">✅ My Attendance Today</div>
          <div style="display:flex;align-items:center;gap:16px">
            <div style="text-align:center">
              <div style="font-size:28px">${attendanceState.faceVerified?'✅':'⏳'}</div>
              <div style="font-size:11px;color:var(--muted);margin-top:4px">Face Scan</div>
            </div>
            <div style="text-align:center">
              <div style="font-size:28px">${attendanceState.gpsVerified?'✅':'⏳'}</div>
              <div style="font-size:11px;color:var(--muted);margin-top:4px">GPS Check</div>
            </div>
            <div style="flex:1">
              <div style="font-weight:600;font-size:14px">${attendanceState.status==='present'?'Marked Present':'Verification Pending'}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:4px">${attendanceState.status==='present'?'Attendance recorded at PHC':'Complete face + GPS verification'}</div>
            </div>
            <button class="btn btn-primary" style="font-size:12px;padding:8px 14px" onclick="showPage('attendance')">Mark →</button>
          </div>
        </div>` : ''}
      </div>
    </div>
  `;
}

// ── ATTENDANCE ─────────────────────────────────────────────
function pageAttendance() {
  return `
    <div class="two-col">
      <div>
        <div class="card">
          <div class="card-title">📸 Facial Verification <span style="font-size:11px;color:var(--muted);font-weight:400">(Face-API.js)</span></div>
          <div class="face-zone" id="faceZone" onclick="runFaceScan()">
            <div style="font-size:40px;opacity:.35">📷</div>
            <div style="font-size:14px;font-weight:600">Click to start face scan</div>
            <div style="font-size:12px;color:var(--muted)">Powered by Face-API.js landmark detection</div>
          </div>
          <div id="faceResult" style="margin-top:16px;display:none"></div>
        </div>

        <div class="card">
          <div class="card-title">📍 Geofencing — Haversine Verification</div>
          <div class="gps-display" id="gpsDisplay">
            <div class="gps-row"><span>PHC Coordinates</span><span class="gps-val">${PHC_LAT}°N, ${PHC_LNG}°E</span></div>
            <div class="gps-row"><span>Your Location</span><span class="gps-val" id="gpsMyLoc">—</span></div>
            <div class="gps-row"><span>Distance</span><span class="gps-val" id="gpsDist">—</span></div>
            <div class="gps-row"><span>Geofence Radius</span><span class="gps-val">100m</span></div>
            <div class="gps-row"><span>Status</span><span id="gpsStatus" style="color:var(--muted)">Not verified</span></div>
          </div>
          <div style="margin-top:12px">
            <div style="font-size:11px;color:var(--muted);margin-bottom:6px">Proximity to PHC</div>
            <div class="progress-bar" style="height:10px">
              <div class="progress-fill" id="gpsBar" style="width:0%;background:var(--accent)"></div>
            </div>
          </div>
          <button class="btn btn-secondary mt-16" onclick="runGPS()" style="font-size:13px">📡 Verify GPS Location</button>
        </div>
      </div>

      <div>
        <div class="card">
          <div class="card-title">📋 Today's Attendance Log</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Doctor</th><th>Check-in</th><th>Face</th><th>GPS</th><th>Dist</th><th>Status</th></tr></thead>
              <tbody>
                ${attendanceLog.map(r=>`<tr>
                  <td style="font-weight:500">${r.name}</td>
                  <td class="mono" style="font-size:12px">${r.time}</td>
                  <td>${r.face}</td>
                  <td>${r.gps}</td>
                  <td class="mono" style="font-size:12px">${r.dist}</td>
                  <td><span class="badge ${r.status==='present'?'badge-success':r.status==='absent'?'badge-danger':'badge-warn'}">${r.status}</span></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card" style="margin-top:20px">
          <div class="card-title">📊 This Week's Attendance</div>
          <div class="bar-chart">
            ${['Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=>{
              const vals=[4,5,3,5,4,2];
              const h = (vals[i]/5)*90;
              const colors=['var(--success)','var(--success)','var(--warn)','var(--success)','var(--success)','var(--accent2)'];
              return `<div class="bar-col"><div class="bar" style="height:${h}px;background:${colors[i]};opacity:.8"></div><div class="bar-lbl">${d}</div></div>`;
            }).join('')}
          </div>
          <div style="font-size:12px;color:var(--muted);margin-top:10px">Doctors present (out of 5 total)</div>
        </div>

        <div class="card" style="margin-top:20px">
          <div class="card-title">🔧 Verification Methods</div>
          <div class="tag-row">
            <span class="tag" style="border-color:var(--accent);color:var(--accent)">Face-API.js</span>
            <span class="tag">Haversine Formula</span>
            <span class="tag">Device GPS</span>
            <span class="tag">2-min Cron Job</span>
            <span class="tag">Anomaly Detection</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ── PATIENTS ───────────────────────────────────────────────
function pagePatients() {
  return `
    <div class="sec-head">
      <div><div class="sec-title">Patient Records</div><div class="sec-sub">${patients.length} registered patients</div></div>
      <button class="btn btn-primary" onclick="openAddPatient()">+ Add Patient</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>ID</th><th>Name</th><th>Age</th><th>Village</th><th>Condition</th><th>Last Visit</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${patients.map(p=>`<tr>
            <td class="mono" style="font-size:12px;color:var(--muted)">${p.id}</td>
            <td style="font-weight:500">${p.name}</td>
            <td>${p.age}</td>
            <td style="color:var(--muted)">${p.village}</td>
            <td>${p.condition}</td>
            <td class="mono" style="font-size:12px">${p.last}</td>
            <td><span class="badge ${p.status==='stable'?'badge-success':p.status==='critical'?'badge-danger':'badge-warn'}">${p.status}</span></td>
            <td><button class="btn btn-secondary" style="padding:5px 12px;font-size:12px" onclick="viewPatient(${JSON.stringify(p).replace(/"/g,'&quot;')})">View</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ── APPOINTMENTS ───────────────────────────────────────────
function pageAppointments() {
  return `
    <div class="sec-head">
      <div><div class="sec-title">Today's Appointments</div><div class="sec-sub">${new Date().toDateString()}</div></div>
      <button class="btn btn-primary" onclick="openBookAppt()">+ Book Slot</button>
    </div>
    <div class="two-col">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Time</th><th>Patient</th><th>Type</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${appointments.map(a=>{
              const badges={done:'badge-info',waiting:'badge-warn','in-progress':'badge-success',upcoming:'badge-accent'};
              return `<tr>
                <td class="mono" style="font-size:13px">${a.time}</td>
                <td style="font-weight:500">${a.name}</td>
                <td style="color:var(--muted)">${a.type}</td>
                <td><span class="badge ${badges[a.status]}">${a.status}</span></td>
                <td><button class="btn btn-secondary" style="padding:4px 10px;font-size:11px">${a.status==='upcoming'?'Start':'Details'}</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div class="card" style="margin:0">
        <div class="card-title">📊 Appointment Summary</div>
        ${[['Done','badge-info',1],['In Progress','badge-success',1],['Waiting','badge-warn',1],['Upcoming','badge-accent',2]].map(([l,b,c])=>`
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border)">
            <span class="badge ${b}">${l}</span>
            <span style="font-size:20px;font-weight:700">${c}</span>
          </div>`).join('')}
        <div class="card-title" style="margin-top:16px">🏥 Book New Appointment</div>
        <div class="field"><label>Patient Name</label><input type="text" placeholder="Full name" /></div>
        <div class="field"><label>Appointment Type</label>
          <select><option>New Patient</option><option>Follow-up</option><option>Vaccination</option><option>TB Review</option><option>Ante-Natal</option></select>
        </div>
        <div class="field"><label>Preferred Time</label><input type="time" /></div>
        <button class="btn btn-primary btn-full" onclick="showToast('✅ Appointment booked successfully')">Confirm Booking</button>
      </div>
    </div>
  `;
}

// ── INVENTORY ──────────────────────────────────────────────
function pageInventory() {
  const today = new Date();
  const getExpStatus = (d) => {
    const days = (new Date(d) - today) / 86400000;
    if (days <= 0) return { label:'Expired', cls:'badge-danger' };
    if (days <= 30) return { label:`${Math.ceil(days)}d left`, cls:'badge-warn' };
    return { label:'OK', cls:'badge-success' };
  };

  const lowItems = inventory.filter(i => i.stock < i.lowThresh);
  const expItems = inventory.filter(i => { const d=(new Date(i.expiry)-today)/86400000; return d<=30&&d>0; });

  return `
    ${lowItems.length > 0 ? `<div class="alert-banner warn mb-16">⚠️ <div><strong>Low Stock Alert:</strong> ${lowItems.map(i=>i.name).join(', ')} are below threshold levels.</div></div>` : ''}
    ${expItems.length > 0 ? `<div class="alert-banner warn mb-16">📅 <div><strong>Near Expiry:</strong> ${expItems.map(i=>i.name).join(', ')} expire within 30 days.</div></div>` : ''}

    <div class="sec-head">
      <div><div class="sec-title">Inventory Management</div><div class="sec-sub">${inventory.length} items tracked</div></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-secondary" onclick="openAddItem()">+ Add Item</button>
        <button class="btn btn-primary" onclick="showToast('📤 Inventory report exported')">Export Report</button>
      </div>
    </div>

    <div class="three-col mb-16">
      <div class="stat-card"><div class="stat-label">Total Items</div><div class="stat-value">${inventory.length}</div><div class="stat-sub">📦 In stock</div></div>
      <div class="stat-card"><div class="stat-label">Low Stock</div><div class="stat-value text-warn">${lowItems.length}</div><div class="stat-sub">⚠️ Below threshold</div></div>
      <div class="stat-card"><div class="stat-label">Near Expiry</div><div class="stat-value text-danger">${expItems.length}</div><div class="stat-sub">📅 Within 30 days</div></div>
    </div>

    <div class="table-wrap">
      <table>
        <thead><tr><th>Item</th><th>Category</th><th>Stock</th><th>Unit</th><th>Expiry</th><th>Stock Status</th><th>Expiry Status</th><th></th></tr></thead>
        <tbody>
          ${inventory.map(i=>{
            const exp = getExpStatus(i.expiry);
            const isLow = i.stock < i.lowThresh;
            const pct = Math.min(100, Math.round((i.stock/i.lowThresh)*100));
            return `<tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px">
                  <span style="font-size:20px">${i.icon}</span>
                  <span style="font-weight:500">${i.name}</span>
                </div>
              </td>
              <td style="color:var(--muted)">${i.category}</td>
              <td>
                <div style="font-weight:700;font-size:16px;color:${isLow?'var(--warn)':'var(--text)'}">${i.stock}</div>
                <div class="progress-bar" style="width:80px;margin-top:4px"><div class="progress-fill" style="width:${pct}%;background:${isLow?'var(--warn)':'var(--success)'}"></div></div>
              </td>
              <td style="color:var(--muted)">${i.unit}</td>
              <td class="mono" style="font-size:12px">${i.expiry}</td>
              <td><span class="badge ${isLow?'badge-warn':'badge-success'}">${isLow?'LOW STOCK':'Adequate'}</span></td>
              <td><span class="badge ${exp.cls}">${exp.label}</span></td>
              <td>
                <button class="btn btn-secondary" style="padding:5px 10px;font-size:11px" onclick="openEditItem(${i.id})">Edit</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ── STAFF ──────────────────────────────────────────────────
function pageStaff() {
  const staff = [
    { name:'Dr. Ramesh Kumar', role:'General Physician', phc:'Kallakurichi', status:'present', shift:'09:00–17:00' },
    { name:'Dr. Lakshmi P.',   role:'Gynaecologist',     phc:'Kallakurichi', status:'present', shift:'09:00–15:00' },
    { name:'Dr. Suresh M.',    role:'General Physician', phc:'Sankari',      status:'absent',  shift:'09:00–17:00' },
    { name:'Dr. Anitha R.',    role:'Paediatrician',     phc:'Kallakurichi', status:'flagged', shift:'10:00–18:00' },
    { name:'Nurse Kavitha T.', role:'Staff Nurse',       phc:'Kallakurichi', status:'present', shift:'07:00–15:00' },
    { name:'Lab. Dinesh B.',   role:'Lab Technician',    phc:'Sankari',      status:'present', shift:'08:00–16:00' },
  ];
  return `
    <div class="sec-head">
      <div><div class="sec-title">Staff Management</div><div class="sec-sub">${staff.length} staff members</div></div>
      <button class="btn btn-primary" onclick="showToast('👤 Add staff form coming soon')">+ Add Staff</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Role</th><th>PHC</th><th>Shift</th><th>Today</th><th></th></tr></thead>
        <tbody>
          ${staff.map(s=>`<tr>
            <td>
              <div style="display:flex;align-items:center;gap:10px">
                <div class="avatar" style="width:30px;height:30px;font-size:12px;background:${s.status==='absent'?'var(--danger)':s.status==='flagged'?'var(--warn)':'var(--accent2)'}">${s.name.split(' ').map(w=>w[0]).slice(0,2).join('')}</div>
                <span style="font-weight:500">${s.name}</span>
              </div>
            </td>
            <td style="color:var(--muted)">${s.role}</td>
            <td>${s.phc}</td>
            <td class="mono" style="font-size:12px">${s.shift}</td>
            <td><span class="badge ${s.status==='present'?'badge-success':s.status==='absent'?'badge-danger':'badge-warn'}">${s.status}</span></td>
            <td><button class="btn btn-secondary" style="padding:5px 10px;font-size:11px">Profile</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ── DISTRICT ───────────────────────────────────────────────
function pageDistrict() {
  return `
    <div class="sec-head">
      <div><div class="sec-title">District PHC Overview</div><div class="sec-sub">Villupuram District — 5 PHCs</div></div>
      <span class="badge badge-warn">2 PHCs need attention</span>
    </div>
    <div class="three-col mb-16">
      <div class="stat-card"><div class="stat-label">Total PHCs</div><div class="stat-value text-accent">5</div></div>
      <div class="stat-card"><div class="stat-label">Doctors Present</div><div class="stat-value text-success">14/17</div></div>
      <div class="stat-card"><div class="stat-label">Active Alerts</div><div class="stat-value text-danger">10</div></div>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>PHC</th><th>Doctors</th><th>Present</th><th>Attendance</th><th>Inventory</th><th>Alerts</th><th></th></tr></thead>
        <tbody>
          ${phcData.map(p=>{
            const pct = Math.round((p.present/p.doctors)*100);
            const color = pct>=80?'var(--success)':pct>=60?'var(--warn)':'var(--danger)';
            return `<tr>
              <td style="font-weight:600">${p.phc}</td>
              <td>${p.doctors}</td>
              <td style="color:${color};font-weight:700">${p.present}</td>
              <td>
                <div style="display:flex;align-items:center;gap:8px">
                  <div class="progress-bar" style="width:80px"><div class="progress-fill" style="width:${pct}%;background:${color}"></div></div>
                  <span style="font-size:12px;color:${color}">${pct}%</span>
                </div>
              </td>
              <td><span class="badge ${p.inventory==='Good'?'badge-success':'badge-warn'}">${p.inventory}</span></td>
              <td>${p.alerts>0?`<span class="badge badge-danger">${p.alerts} alerts</span>`:`<span class="badge badge-success">Clear</span>`}</td>
              <td><button class="btn btn-secondary" style="font-size:11px;padding:5px 10px">Detail</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ── CRON ───────────────────────────────────────────────────
function pageCron() {
  const jobs = [
    { name:'Attendance Verification', schedule:'Every 120 minutes', last:'10:00 AM', status:'running', desc:'Checks all doctor GPS + face records and flags absences' },
    { name:'Inventory Low Stock Scan', schedule:'Daily 06:00 AM', last:'06:00 AM', status:'success', desc:'Scans stock levels against thresholds, sends alerts' },
    { name:'Near Expiry Check', schedule:'Daily 06:30 AM', last:'06:30 AM', status:'success', desc:'Flags medicines expiring within 30 days' },
    { name:'DDHS Report Sync', schedule:'Every 6 hours', last:'08:00 AM', status:'success', desc:'Aggregates PHC data and pushes to district dashboard' },
    { name:'Emergency Alert Dispatch', schedule:'Real-time trigger', last:'11:02 AM', status:'running', desc:'Sends SMS + push for critical patient flags' },
  ];
  return `
    <div class="sec-head">
      <div><div class="sec-title">Scheduled Jobs</div><div class="sec-sub">Automated system processes</div></div>
      <span class="badge badge-success">● All systems operational</span>
    </div>

    <div class="card mb-16">
      <div class="card-title">⏱️ Primary Cron — Attendance Verification (120 min)</div>
      <div class="cron-track">
        <div class="cron-ring" id="cronProgress" style="--prog:80%">
          <span class="cron-label" id="cronPct">80%</span>
        </div>
        <div class="cron-info" style="flex:1">
          <div class="cron-name">Next run countdown</div>
          <div class="cron-next" id="cronNext">Calculating…</div>
          <div class="progress-bar" style="margin-top:10px"><div class="progress-fill" id="cronBarFill" style="width:80%;background:var(--accent)"></div></div>
        </div>
        <div style="text-align:right">
          <div class="cron-badge" id="cronBigPct">80%</div>
          <div style="font-size:11px;color:var(--muted)">Cycle complete</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">📋 All Scheduled Jobs</div>
      ${jobs.map(j=>`
        <div style="display:flex;gap:16px;align-items:flex-start;padding:14px 0;border-bottom:1px solid var(--border)">
          <div style="font-size:24px;margin-top:2px">${j.status==='running'?'⚙️':'✅'}</div>
          <div style="flex:1">
            <div style="font-weight:600;font-size:14px">${j.name}</div>
            <div style="font-size:12px;color:var(--muted);margin-top:3px">${j.desc}</div>
            <div style="margin-top:6px;display:flex;gap:12px">
              <span class="mono" style="font-size:11px;color:var(--muted)">⏰ ${j.schedule}</span>
              <span class="mono" style="font-size:11px;color:var(--muted)">Last: ${j.last}</span>
            </div>
          </div>
          <span class="badge ${j.status==='running'?'badge-accent':'badge-success'}">${j.status==='running'?'● Running':'✓ Done'}</span>
        </div>
      `).join('')}
    </div>

    <div class="card mt-16">
      <div class="card-title">🔧 Cron Logic — Attendance (120 min)</div>
      <div style="background:var(--surface2);border-radius:10px;padding:16px;font-family:'JetBrains Mono';font-size:12px;line-height:1.8;color:#94a3b8">
        <span style="color:#64748b">// Pseudocode — Node.js + node-cron</span><br/>
        <span style="color:var(--accent)">cron</span>.schedule(<span style="color:var(--accent3)">'0 */2 * * *'</span>, async () => {<br/>
        &nbsp;&nbsp;const doctors = await <span style="color:var(--accent2)">DB</span>.query(<span style="color:var(--accent3)">'SELECT * FROM staff WHERE role=doctor'</span>);<br/>
        &nbsp;&nbsp;for (const doc of doctors) {<br/>
        &nbsp;&nbsp;&nbsp;&nbsp;const record = await <span style="color:var(--accent2)">AttendanceDB</span>.getToday(doc.id);<br/>
        &nbsp;&nbsp;&nbsp;&nbsp;if (!record || record.status !== <span style="color:var(--accent3)">'present'</span>) {<br/>
        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;await <span style="color:var(--accent2)">AlertService</span>.send({ type: <span style="color:var(--accent3)">'absence'</span>, docId: doc.id });<br/>
        &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;await <span style="color:var(--accent2)">SMSGateway</span>.notify(doc.phone, PHCAdmin.phone);<br/>
        &nbsp;&nbsp;&nbsp;&nbsp;}<br/>
        &nbsp;&nbsp;}<br/>
        });
      </div>
    </div>
  `;
}

// ── ALERTS ─────────────────────────────────────────────────
function pageAlerts() {
  return `
    <div class="sec-head">
      <div><div class="sec-title">Alerts &amp; Notifications</div><div class="sec-sub">${alerts.length} active alerts</div></div>
      <button class="btn btn-secondary" onclick="showToast('✅ All alerts acknowledged')">Acknowledge All</button>
    </div>
    ${alerts.map((a,i)=>`
      <div class="alert-banner ${a.type}" style="margin-bottom:14px;cursor:pointer" onclick="acknowledgeAlert(${i})">
        <span style="font-size:22px">${a.icon}</span>
        <div style="flex:1">
          <div style="font-weight:700;font-size:14px">${a.title}</div>
          <div style="font-size:13px;margin-top:3px;opacity:.85">${a.msg}</div>
        </div>
        <div style="text-align:right;min-width:80px">
          <div class="mono" style="font-size:11px;color:var(--muted)">${a.time}</div>
          <button class="btn btn-secondary" style="padding:4px 10px;font-size:11px;margin-top:6px">Dismiss</button>
        </div>
      </div>
    `).join('')}
  `;
}

// ── REPORTS ────────────────────────────────────────────────
function pageReports() {
  return `
    <div class="sec-head">
      <div><div class="sec-title">Reports &amp; Analytics</div><div class="sec-sub">Monthly summary — March 2025</div></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-secondary" onclick="showToast('📊 PDF report downloading…')">Export PDF</button>
        <button class="btn btn-primary" onclick="showToast('📤 Report sent to DDHS')">Send to DDHS</button>
      </div>
    </div>
    <div class="three-col mb-16">
      <div class="stat-card"><div class="stat-label">Avg Attendance</div><div class="stat-value text-success">87%</div><div class="stat-sub">↑ +4% vs last month</div></div>
      <div class="stat-card"><div class="stat-label">Patients Seen</div><div class="stat-value text-accent">342</div><div class="stat-sub">📅 This month</div></div>
      <div class="stat-card"><div class="stat-label">Inventory Restocked</div><div class="stat-value text-accent2">8</div><div class="stat-sub">Items ordered</div></div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-title">📈 Weekly Attendance Trend</div>
        <div class="bar-chart" style="height:120px">
          ${[['W1',4],['W2',5],['W3',3],['W4',5]].map(([l,v])=>`
            <div class="bar-col">
              <div class="bar" style="height:${(v/5)*110}px;background:linear-gradient(var(--accent),var(--accent2))"></div>
              <div class="bar-lbl">${l}</div>
            </div>`).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-title">🫀 Top Conditions</div>
        ${[['Hypertension',34],['Diabetes',28],['Fever/Viral',22],['Anaemia',16]].map(([c,p])=>`
          <div style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px">
              <span>${c}</span><span class="mono" style="color:var(--accent)">${p}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${p}%;background:var(--accent)"></div></div>
          </div>`).join('')}
      </div>
    </div>
  `;
}

// ═══════════════════════════════════════════════════════════
// PAGE EVENTS & INTERACTIONS
// ═══════════════════════════════════════════════════════════
function bindPageEvents(id) {
  if (id === 'cron') {
    // Cron display updates itself via interval
  }
}

// Face Scan Simulation
function runFaceScan() {
  const zone = document.getElementById('faceZone');
  zone.innerHTML = `
    <div class="scan-ring" style="position:relative;overflow:hidden">
      <div class="inner">😊</div>
      <div class="scan-line"></div>
    </div>
    <div style="font-size:13px;color:var(--accent)"><span class="pulse-dot" style="background:var(--accent)"></span> Scanning face landmarks…</div>
  `;
  setTimeout(() => {
    attendanceState.faceVerified = true;
    zone.innerHTML = `
      <div style="font-size:48px">✅</div>
      <div style="font-size:14px;font-weight:600;color:var(--success)">Face Verified Successfully</div>
      <div style="font-size:12px;color:var(--muted)">Face-API.js: 68 landmarks matched · Confidence: 97.4%</div>
    `;
    const res = document.getElementById('faceResult');
    if (res) {
      res.style.display = 'block';
      res.innerHTML = `<div class="alert-banner success">✅ <div>Identity confirmed: <strong>Dr. Ramesh Kumar</strong> — Face-API landmark detection passed (97.4% confidence)</div></div>`;
    }
    if (attendanceState.gpsVerified) markPresent();
    showToast('✅ Face verification passed');
  }, 2500);
}

// GPS Simulation
function runGPS() {
  const geo = simulateGPS();
  const myLoc = document.getElementById('gpsMyLoc');
  const dist = document.getElementById('gpsDist');
  const status = document.getElementById('gpsStatus');
  const bar = document.getElementById('gpsBar');

  if (myLoc) myLoc.textContent = `${geo.lat.toFixed(4)}°N, ${geo.lng.toFixed(4)}°E`;
  if (dist) dist.textContent = `${geo.dist}m`;

  const pct = Math.min(100, Math.round((geo.dist / 200) * 100));
  if (bar) {
    bar.style.width = (100 - pct) + '%';
    bar.style.background = geo.withinBounds ? 'var(--success)' : 'var(--danger)';
  }

  if (status) {
    status.textContent = geo.withinBounds ? '✅ Within geofence (< 100m)' : '❌ Outside geofence (> 100m)';
    status.style.color = geo.withinBounds ? 'var(--success)' : 'var(--danger)';
  }

  if (geo.withinBounds) {
    attendanceState.gpsVerified = true;
    showToast(`📍 GPS verified — ${geo.dist}m from PHC (within 100m radius)`);
    if (attendanceState.faceVerified) markPresent();
  } else {
    showToast(`❌ GPS check failed — ${geo.dist}m from PHC (limit: 100m)`);
  }
}

function markPresent() {
  attendanceState.status = 'present';
  attendanceLog[0].status = 'present';
  showToast('🎉 Attendance marked — Present!');
}

// Modal helpers
function openModal(title, bodyHTML) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHTML;
  document.getElementById('modalOverlay').classList.add('open');
}
function closeModal(e) {
  if (!e || e.target === document.getElementById('modalOverlay'))
    document.getElementById('modalOverlay').classList.remove('open');
}

function openAddPatient() {
  openModal('Add New Patient', `
    <div class="field"><label>Full Name</label><input type="text" placeholder="Patient full name" /></div>
    <div class="two-col" style="gap:12px">
      <div class="field"><label>Age</label><input type="number" placeholder="Age" /></div>
      <div class="field"><label>Village</label><input type="text" placeholder="Village / Ward" /></div>
    </div>
    <div class="field"><label>Primary Condition</label><input type="text" placeholder="e.g. Hypertension" /></div>
    <div class="field"><label>ABHA / Health ID</label><input type="text" placeholder="ABHA number" /></div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="closeModal();showToast('✅ Patient added successfully')">Register Patient</button>
    </div>
  `);
}

function viewPatient(p) {
  openModal(`Patient: ${p.name}`, `
    <div style="display:flex;gap:16px;margin-bottom:16px">
      <div class="avatar" style="width:56px;height:56px;font-size:20px;border-radius:14px;background:var(--accent2)">${p.name.split(' ').map(w=>w[0]).slice(0,2).join('')}</div>
      <div>
        <div style="font-size:18px;font-weight:600">${p.name}</div>
        <div style="color:var(--muted)">Age ${p.age} · ${p.village} · ID: ${p.id}</div>
        <span class="badge ${p.status==='stable'?'badge-success':p.status==='critical'?'badge-danger':'badge-warn'}" style="margin-top:6px">${p.status}</span>
      </div>
    </div>
    <div class="gps-display">
      <div class="gps-row"><span>Condition</span><span style="color:var(--text)">${p.condition}</span></div>
      <div class="gps-row"><span>Last Visit</span><span style="color:var(--text)">${p.last}</span></div>
      <div class="gps-row"><span>Status</span><span style="color:${p.status==='critical'?'var(--danger)':'var(--success)'}">${p.status}</span></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Close</button>
      <button class="btn btn-primary" onclick="closeModal();showToast('📋 Prescription created')">Create Prescription</button>
    </div>
  `);
}

function openBookAppt() {
  openModal('Book Appointment', `
    <div class="field"><label>Patient Name</label><input type="text" placeholder="Search patient" /></div>
    <div class="field"><label>Appointment Type</label>
      <select><option>New Patient</option><option>Follow-up</option><option>Vaccination</option><option>Ante-Natal</option></select>
    </div>
    <div class="field"><label>Date</label><input type="date" /></div>
    <div class="field"><label>Time Slot</label>
      <select><option>09:00</option><option>10:00</option><option>11:00</option><option>14:00</option><option>15:00</option></select>
    </div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="closeModal();showToast('✅ Appointment booked')">Confirm</button>
    </div>
  `);
}

function openAddItem() {
  openModal('Add Inventory Item', `
    <div class="field"><label>Medicine / Item Name</label><input type="text" placeholder="e.g. Metformin 500mg" /></div>
    <div class="two-col" style="gap:12px">
      <div class="field"><label>Category</label>
        <select><option>Analgesic</option><option>Antibiotic</option><option>Antidiabetic</option><option>Vitamin</option><option>PPE</option></select>
      </div>
      <div class="field"><label>Unit</label><input type="text" placeholder="e.g. tablets, vials" /></div>
    </div>
    <div class="two-col" style="gap:12px">
      <div class="field"><label>Quantity</label><input type="number" placeholder="0" /></div>
      <div class="field"><label>Low Stock Threshold</label><input type="number" placeholder="0" /></div>
    </div>
    <div class="field"><label>Expiry Date</label><input type="date" /></div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="closeModal();showToast('📦 Item added to inventory')">Add Item</button>
    </div>
  `);
}

function openEditItem(id) {
  const item = inventory.find(i => i.id === id);
  if (!item) return;
  openModal(`Edit: ${item.name}`, `
    <div class="field"><label>Current Stock</label><input type="number" id="editStock" value="${item.stock}" /></div>
    <div class="field"><label>Low Stock Threshold</label><input type="number" id="editThresh" value="${item.lowThresh}" /></div>
    <div class="field"><label>Expiry Date</label><input type="date" id="editExpiry" value="${item.expiry}" /></div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveItem(${id})">Save Changes</button>
    </div>
  `);
}

function saveItem(id) {
  const item = inventory.find(i => i.id === id);
  if (item) {
    item.stock = parseInt(document.getElementById('editStock').value) || item.stock;
    item.lowThresh = parseInt(document.getElementById('editThresh').value) || item.lowThresh;
    item.expiry = document.getElementById('editExpiry').value || item.expiry;
  }
  closeModal();
  showPage('inventory');
  showToast('📦 Inventory updated successfully');
}

function acknowledgeAlert(i) {
  alerts[i].type = 'success';
  alerts[i].icon = '✅';
  showPage('alerts');
  showToast('✅ Alert acknowledged');
}

// ═══════════════════════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════════════════════
let toastTimeout;
function showToast(msg) {
  const t = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => t.classList.remove('show'), 3000);
}

// ═══════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  // Start clock for login screen time display
});