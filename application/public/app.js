const actorDropdown = document.getElementById('actor-dropdown');
const actorTrigger = document.getElementById('actor-trigger');
const actorTriggerText = document.getElementById('actor-trigger-text');
const actorMenu = document.getElementById('actor-menu');
const actorList = document.getElementById('actor-list');
const actorAuthority = document.getElementById('actor-authority');
const ledgerLatency = document.getElementById('ledger-latency');
const navProjectCount = document.getElementById('nav-project-count');
const projectIdDatalist = document.getElementById('project-id-list');

const themeToggleBtn = document.getElementById('theme-toggle');
const themeToggleLabel = document.getElementById('theme-toggle-label');

const toggleRegisterBtn = document.getElementById('toggle-register-btn');
const closeRegisterBtn = document.getElementById('close-register-btn');
const registerPanel = document.getElementById('register-panel');
const registerForm = document.getElementById('register-form');
const regProjectIdInput = document.getElementById('reg-project-id');
const regTitleInput = document.getElementById('reg-title');
const regSupervisorSelect = document.getElementById('reg-supervisor');
const regUniversitySelect = document.getElementById('reg-university');
const regFileInput = document.getElementById('reg-file');
const regHashPreview = document.getElementById('reg-hash-preview');
const regHashValue = document.getElementById('reg-hash-value');
const regSubmitBtn = document.getElementById('reg-submit-btn');
const regNewIdBtn = document.getElementById('reg-new-id-btn');
const registerFeedback = document.getElementById('register-feedback');

const projectsTbody = document.getElementById('projects-tbody');
const refreshProjectsBtn = document.getElementById('refresh-projects-btn');
const ledgerFeedback = document.getElementById('ledger-feedback');

const verifyForm = document.getElementById('verify-form');
const verProjectIdInput = document.getElementById('ver-project-id');
const verVersionInput = document.getElementById('ver-version');
const verFileInput = document.getElementById('ver-file');
const verTextInput = document.getElementById('ver-text');
const verSubmitBtn = document.getElementById('ver-submit-btn');
const verSampleBtn = document.getElementById('ver-sample-btn');
const verifySeal = document.getElementById('verify-seal');

const historyDialog = document.getElementById('history-dialog');
const historyDialogSubtitle = document.getElementById('history-dialog-subtitle');
const historyDialogBody = document.getElementById('history-dialog-body');
const closeHistoryBtn = document.getElementById('close-history-btn');

const confirmDialog = document.getElementById('confirm-dialog');
const confirmTitle = document.getElementById('confirm-dialog-title');
const confirmMessage = document.getElementById('confirm-dialog-message');
const confirmMeta = document.getElementById('confirm-dialog-meta');
const confirmProceedBtn = document.getElementById('confirm-proceed-btn');
const confirmCancelBtn = document.getElementById('confirm-cancel-btn');
const confirmCancelX = document.getElementById('confirm-cancel-x');

const ACTOR_PROFILES = {
  student1: {
    msp: 'Org1MSP',
    role: 'Student',
    shortLabel: 'student1 · Student (Org1MSP)',
    summary: 'authorized to register projects, submit revisions, and log contribution evidence.',
    responsibility: 'Registers new academic projects (Pending), submits project revisions, and logs individual contribution evidence with claimed skills against approved project versions.',
  },
  sup1: {
    msp: 'Org1MSP',
    role: 'Supervisor (University A)',
    shortLabel: 'sup1 · Supervisor (Org1MSP)',
    summary: 'authorized to approve/reject assigned projects and evaluate student contributions.',
    responsibility: 'Reviews and approves or rejects Pending projects assigned to sup1, and evaluates student contributions in Org1MSP to record supervisor-verified skills.',
  },
  sup2: {
    msp: 'Org2MSP',
    role: 'Supervisor (University B)',
    shortLabel: 'sup2 · Supervisor (Org2MSP)',
    summary: 'authorized to approve/reject assigned projects and evaluate student contributions.',
    responsibility: 'Reviews and approves or rejects Pending projects assigned to sup2, and evaluates student contributions in Org2MSP to record supervisor-verified skills.',
  },
  researcher1: {
    msp: 'Org1MSP',
    role: 'Researcher',
    shortLabel: 'researcher1 · Researcher (Org1MSP)',
    summary: 'read-only access to inspect projects, audit history, verify hashes, and check credentials.',
    responsibility: 'Read-only consortium access: discovers projects, inspects historical versions and audit history, verifies off-chain SHA-256 digests, and verifies skill credentials.',
  },
  university1: {
    msp: 'Org1MSP',
    role: 'University A Rep',
    shortLabel: 'university1 · University A Rep (Org1MSP)',
    summary: 'authorized to endorse contributions, issue/revoke credentials, and vote in governance.',
    responsibility: 'Endorses supervisor-approved contributions in Org1MSP, issues and revokes verified skill credentials, and creates or votes on consortium governance proposals.',
  },
  university2: {
    msp: 'Org2MSP',
    role: 'University B Rep',
    shortLabel: 'university2 · University B Rep (Org2MSP)',
    summary: 'authorized to endorse contributions, issue/revoke credentials, and vote in governance.',
    responsibility: 'Endorses supervisor-approved contributions in Org2MSP, issues and revokes verified skill credentials, and creates or votes on consortium governance proposals.',
  },
  universityAdmin1: {
    msp: 'Org1MSP',
    role: 'University A Admin',
    shortLabel: 'universityAdmin1 · Univ. A Admin (Org1MSP)',
    summary: 'authorized to consent to provenance links, link projects, and retract University A projects.',
    responsibility: 'Grants cross-university provenance link consents, creates provenance links for University A projects, and records formal retractions while preserving ledger history.',
  },
  universityAdmin2: {
    msp: 'Org2MSP',
    role: 'University B Admin',
    shortLabel: 'universityAdmin2 · Univ. B Admin (Org2MSP)',
    summary: 'authorized to consent to provenance links, link projects, and retract University B projects.',
    responsibility: 'Grants cross-university provenance link consents, creates provenance links for University B projects, and records formal retractions while preserving ledger history.',
  },
};

let currentActorId = 'student1';
let openTooltipActorId = null;

const VALID_VIEWS = ['ledger', 'verify', 'contributions', 'credentials', 'governance'];
let cachedProjects = [];
let hasLoadedProjectsOnce = false;
let membersLoaded = false;

/* ==================== THEME ==================== */
const themeToggleIcon = document.getElementById('theme-toggle-icon');

function renderThemeIcon(mode) {
  if (!themeToggleIcon) return;
  themeToggleIcon.replaceChildren();
  const ns = 'http://www.w3.org/2000/svg';
  if (mode === 'dark') {
    const moon = document.createElementNS(ns, 'path');
    moon.setAttribute('d', 'M8 2.25A5.75 5.75 0 1 0 13.75 8 4.4 4.4 0 0 1 8 2.25Z');
    moon.setAttribute('stroke', 'currentColor');
    moon.setAttribute('stroke-width', '1.5');
    moon.setAttribute('stroke-linejoin', 'round');
    themeToggleIcon.append(moon);
  } else {
    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', '8');
    circle.setAttribute('cy', '8');
    circle.setAttribute('r', '3');
    circle.setAttribute('stroke', 'currentColor');
    circle.setAttribute('stroke-width', '1.5');
    const rays = document.createElementNS(ns, 'path');
    rays.setAttribute('d', 'M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.5 4.5M11.5 11.5L12.6 12.6M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6');
    rays.setAttribute('stroke', 'currentColor');
    rays.setAttribute('stroke-width', '1.5');
    rays.setAttribute('stroke-linecap', 'round');
    themeToggleIcon.append(circle, rays);
  }
}

function applyTheme(mode) {
  const safe = mode === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', safe);
  themeToggleLabel.textContent = safe === 'dark' ? 'Dark' : 'Light';
  themeToggleBtn.setAttribute('aria-label', `Color theme: ${safe}. Switch to ${safe === 'dark' ? 'light' : 'dark'} mode.`);
  renderThemeIcon(safe);
  try {
    localStorage.setItem('unilegacy-theme', safe);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

themeToggleBtn.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

try {
  const saved = localStorage.getItem('unilegacy-theme');
  const initial = saved === 'dark' || saved === 'light'
    ? saved
    : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(initial);
} catch {
  applyTheme('light');
}

/* ==================== URL HASH ROUTER ==================== */
function getActiveViewFromHash() {
  const raw = window.location.hash.replace(/^#/, '').toLowerCase();
  return VALID_VIEWS.includes(raw) ? raw : 'ledger';
}

function activateView(viewName) {
  const target = VALID_VIEWS.includes(viewName) ? viewName : 'ledger';
  for (const tab of document.querySelectorAll('.nav-tab')) {
    const isActive = tab.dataset.view === target;
    if (isActive) {
      tab.setAttribute('aria-current', 'page');
    } else {
      tab.removeAttribute('aria-current');
    }
  }
  for (const panel of document.querySelectorAll('.workspace-view')) {
    panel.hidden = panel.dataset.viewPanel !== target;
  }
  if (target === 'governance' && !membersLoaded) {
    loadGovernanceMembers();
  }
}

window.addEventListener('hashchange', () => {
  activateView(getActiveViewFromHash());
});

/* ==================== DIALOG HELPERS ==================== */
function setupDialogBackdropClose(dialog) {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = outside(e);
  });
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && outside(e)) dialog.close('cancel');
  });
}

setupDialogBackdropClose(historyDialog);
closeHistoryBtn.addEventListener('click', () => historyDialog.close());
historyDialog.addEventListener('close', () => {
  historyDialog.returnValue = '';
});

function requestConfirmation({ title, message, metaLines, confirmLabel }) {
  return new Promise((resolve) => {
    confirmTitle.textContent = title;
    confirmMessage.textContent = message;
    confirmMeta.textContent = metaLines.join('\n');
    confirmProceedBtn.textContent = confirmLabel;

    const cleanup = (accepted) => {
      confirmProceedBtn.removeEventListener('click', onProceed);
      confirmCancelBtn.removeEventListener('click', onCancel);
      confirmCancelX.removeEventListener('click', onCancel);
      confirmDialog.removeEventListener('cancel', onNativeCancel);
      if (confirmDialog.open) confirmDialog.close();
      resolve(accepted);
    };

    const onProceed = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onNativeCancel = (e) => {
      e.preventDefault();
      cleanup(false);
    };

    confirmProceedBtn.addEventListener('click', onProceed);
    confirmCancelBtn.addEventListener('click', onCancel);
    confirmCancelX.addEventListener('click', onCancel);
    confirmDialog.addEventListener('cancel', onNativeCancel);
    confirmDialog.showModal();
    confirmCancelBtn.focus();
  });
}

/* ==================== FABRIC IDENTITY DROPDOWN & SHARED UTILITIES ==================== */
function getActor() {
  return currentActorId;
}

function setOpenTooltip(actorId) {
  openTooltipActorId = actorId;
  for (const item of actorList.querySelectorAll('.actor-item')) {
    const id = item.dataset.actorId;
    const isOpen = id === actorId;
    const infoBtn = item.querySelector('.actor-info-btn');
    const tip = item.querySelector('.actor-tooltip');
    if (infoBtn) infoBtn.setAttribute('aria-expanded', String(isOpen));
    if (tip) tip.hidden = !isOpen;
  }
}

function setActorMenuOpen(open) {
  actorMenu.hidden = !open;
  actorTrigger.setAttribute('aria-expanded', String(open));
  if (!open) {
    setOpenTooltip(null);
  }
}

function createInfoIconSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const circle = document.createElementNS(ns, 'circle');
  circle.setAttribute('cx', '8');
  circle.setAttribute('cy', '8');
  circle.setAttribute('r', '6.25');
  circle.setAttribute('stroke', 'currentColor');
  circle.setAttribute('stroke-width', '1.4');
  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('cx', '8');
  dot.setAttribute('cy', '5.1');
  dot.setAttribute('r', '0.85');
  dot.setAttribute('fill', 'currentColor');
  const line = document.createElementNS(ns, 'path');
  line.setAttribute('d', 'M8 7.3V11');
  line.setAttribute('stroke', 'currentColor');
  line.setAttribute('stroke-width', '1.5');
  line.setAttribute('stroke-linecap', 'round');
  svg.append(circle, dot, line);
  return svg;
}

function buildActorMenu() {
  actorList.replaceChildren();
  for (const [actorId, profile] of Object.entries(ACTOR_PROFILES)) {
    const li = document.createElement('li');
    li.className = 'actor-item';
    li.dataset.actorId = actorId;

    const row = document.createElement('div');
    row.className = 'actor-row';

    const optBtn = document.createElement('button');
    optBtn.type = 'button';
    optBtn.className = 'actor-option';
    optBtn.setAttribute('role', 'menuitemradio');
    optBtn.setAttribute('aria-checked', String(actorId === currentActorId));

    const mainSpan = document.createElement('span');
    mainSpan.className = 'actor-option-main';
    const idSpan = document.createElement('span');
    idSpan.className = 'actor-option-id';
    idSpan.textContent = actorId;
    const roleSpan = document.createElement('span');
    roleSpan.className = 'actor-option-role';
    roleSpan.textContent = `${profile.role} · ${profile.msp}`;
    mainSpan.append(idSpan, roleSpan);

    const checkSpan = document.createElement('span');
    checkSpan.className = 'actor-check';
    checkSpan.setAttribute('aria-hidden', 'true');
    checkSpan.textContent = actorId === currentActorId ? '✓' : '';

    optBtn.append(mainSpan, checkSpan);
    optBtn.addEventListener('click', () => {
      setActor(actorId);
      setActorMenuOpen(false);
      actorTrigger.focus();
    });

    const tipId = `actor-tip-${actorId}`;
    const infoBtn = document.createElement('button');
    infoBtn.type = 'button';
    infoBtn.className = 'actor-info-btn';
    infoBtn.setAttribute('aria-label', `Role responsibilities for ${actorId}`);
    infoBtn.setAttribute('aria-expanded', 'false');
    infoBtn.setAttribute('aria-describedby', tipId);
    infoBtn.append(createInfoIconSvg());

    const tooltip = document.createElement('div');
    tooltip.className = 'actor-tooltip';
    tooltip.id = tipId;
    tooltip.setAttribute('role', 'tooltip');
    tooltip.hidden = true;

    const tipTitle = document.createElement('p');
    tipTitle.className = 'actor-tooltip-title';
    tipTitle.textContent = `${actorId} · ${profile.role} (${profile.msp})`;
    const tipBody = document.createElement('p');
    tipBody.className = 'actor-tooltip-body';
    tipBody.textContent = profile.responsibility;
    tooltip.append(tipTitle, tipBody);

    infoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpenTooltip(openTooltipActorId === actorId ? null : actorId);
    });

    row.append(optBtn, infoBtn);
    li.append(row, tooltip);
    actorList.append(li);
  }
}

function setActor(actorId) {
  if (!ACTOR_PROFILES[actorId]) return;
  currentActorId = actorId;
  const profile = ACTOR_PROFILES[actorId];
  actorTriggerText.textContent = profile.shortLabel;
  for (const item of actorList.querySelectorAll('.actor-item')) {
    const selected = item.dataset.actorId === actorId;
    const optBtn = item.querySelector('.actor-option');
    const check = item.querySelector('.actor-check');
    if (optBtn) optBtn.setAttribute('aria-checked', String(selected));
    if (check) check.textContent = selected ? '✓' : '';
  }
  updateActorAuthority();
}

actorTrigger.addEventListener('click', () => {
  setActorMenuOpen(actorMenu.hidden);
});

document.addEventListener('click', (e) => {
  if (!actorMenu.hidden && !actorDropdown.contains(e.target)) {
    setActorMenuOpen(false);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !actorMenu.hidden) {
    if (openTooltipActorId) {
      setOpenTooltip(null);
    } else {
      setActorMenuOpen(false);
      actorTrigger.focus();
    }
  }
});

const govRoleNotice = document.getElementById('gov-role-notice');

function updateGovRoleNotice() {
  if (!govRoleNotice) return;
  const actor = getActor();
  const isUniversityRep = actor === 'university1' || actor === 'university2';
  if (isUniversityRep) {
    govRoleNotice.hidden = true;
    govRoleNotice.replaceChildren();
    return;
  }
  govRoleNotice.hidden = false;
  govRoleNotice.replaceChildren();
  const text = document.createElement('span');
  text.textContent = `Acting as ${actor}: creating proposals and voting require a university representative identity (university1 or university2). Submitting now will test chaincode 403 enforcement.`;
  const switchBtn = document.createElement('button');
  switchBtn.type = 'button';
  switchBtn.className = 'btn btn-secondary btn-sm';
  switchBtn.textContent = 'Switch to university1';
  switchBtn.addEventListener('click', () => {
    setActor('university1');
  });
  govRoleNotice.append(text, switchBtn);
}

function updateActorAuthority() {
  const actor = getActor();
  const profile = ACTOR_PROFILES[actor] || { msp: 'Org1MSP', role: 'Participant', summary: '' };
  actorAuthority.replaceChildren();
  const strong = document.createElement('strong');
  strong.textContent = actor;
  const code = document.createElement('code');
  code.textContent = profile.msp;
  actorAuthority.append('Acting as ', strong, ' (', code, ` · ${profile.role}) — ${profile.summary}`);
  updateGovRoleNotice();
}

function setFeedback(el, kind, message) {
  el.hidden = false;
  el.className = `feedback ${kind}`;
  el.textContent = message;
}

function clearFeedback(el) {
  el.hidden = true;
  el.textContent = '';
}

function createCopyButton(value, label = 'Copy') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn-copy';
  btn.textContent = label;
  btn.setAttribute('aria-label', `${label} full value`);
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value);
      btn.textContent = 'Copied';
      setTimeout(() => {
        btn.textContent = label;
      }, 1600);
    } catch {
      btn.textContent = 'Select manually';
    }
  });
  return btn;
}

function createSealBadge(status) {
  const span = document.createElement('span');
  const lower = String(status || '').toLowerCase();
  if (lower === 'approved' || lower === 'valid' || lower === 'active' || lower === 'endorsed') {
    span.className = 'seal-badge seal-approved';
    span.textContent = `✓ ${status}`;
  } else if (lower === 'rejected' || lower === 'revoked' || lower === 'retracted') {
    span.className = 'seal-badge seal-rejected';
    span.textContent = `✕ ${status}`;
  } else {
    span.className = 'seal-badge seal-pending';
    span.textContent = `◷ ${status || 'Pending'}`;
  }
  return span;
}

function renderResultCard(container, ok, title, data, errorText = '') {
  container.replaceChildren();
  container.hidden = false;
  container.className = `result-card ${ok ? 'ok' : 'err'}`;

  if (!ok) {
    const p = document.createElement('div');
    p.textContent = errorText || 'Request failed';
    container.append(p);
    return;
  }

  const head = document.createElement('div');
  head.className = 'result-head';
  const titleEl = document.createElement('span');
  titleEl.className = 'result-title';
  titleEl.textContent = title;
  head.append(titleEl);

  const primaryObj = data.project || data.contribution || data.credential || data.proposal || data.result || data;
  const statusVal = primaryObj?.approvalStatus || primaryObj?.status || (primaryObj?.revoked === true ? 'Revoked' : primaryObj?.revoked === false ? 'Valid' : null);
  if (statusVal) {
    head.append(createSealBadge(statusVal));
  }
  container.append(head);

  const dl = document.createElement('dl');
  dl.className = 'result-kv';

  const addRow = (k, v, copyable = false) => {
    if (v === undefined || v === null || v === '') return;
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    if (copyable) {
      const code = document.createElement('code');
      code.textContent = String(v);
      dd.append(code, ' ', createCopyButton(String(v), 'Copy'));
    } else if (Array.isArray(v)) {
      dd.textContent = v.length > 0 ? v.join(', ') : 'None';
    } else if (typeof v === 'object') {
      const code = document.createElement('code');
      code.textContent = JSON.stringify(v);
      dd.append(code);
    } else {
      dd.textContent = String(v);
    }
    dl.append(dt, dd);
  };

  if (data.blockNumber) addRow('Block #', data.blockNumber);
  if (data.txId) addRow('Transaction ID', data.txId, true);
  if (data.durationMs !== undefined) addRow('Latency', `${data.durationMs} ms`);

  if (primaryObj && typeof primaryObj === 'object' && !Array.isArray(primaryObj)) {
    const priorityKeys = [
      ['projectId', 'Project ID', false],
      ['version', 'Version', false],
      ['title', 'Title', false],
      ['contributionId', 'Contribution ID', false],
      ['credentialId', 'Credential ID', false],
      ['proposalId', 'Proposal ID', false],
      ['skill', 'Verified Skill', false],
      ['kind', 'Proposal Kind', false],
      ['subject', 'Subject', false],
      ['studentId', 'Student', false],
      ['supervisorId', 'Supervisor', false],
      ['universityId', 'University', false],
      ['issuerUniversity', 'Issuer', false],
      ['claimedSkills', 'Claimed Skills', false],
      ['verifiedSkills', 'Verified Skills', false],
      ['endorsedBy', 'Endorsed By', false],
      ['projectHash', 'SHA-256 Digest', true],
      ['evidenceHash', 'Evidence SHA-256', true],
      ['retractionReason', 'Retraction Reason', false],
      ['yesVotes', 'Yes Votes', false],
      ['noVotes', 'No Votes', false],
      ['votes', 'Votes', false],
    ];
    for (const [key, label, copyable] of priorityKeys) {
      if (key in primaryObj) addRow(label, primaryObj[key], copyable);
    }
  }

  if (dl.children.length > 0) {
    container.append(dl);
  }

  const details = document.createElement('details');
  details.className = 'raw-json-details';
  const summary = document.createElement('summary');
  summary.textContent = 'View raw ledger payload (JSON)';
  const pre = document.createElement('pre');
  pre.textContent = JSON.stringify(data, null, 2);
  details.append(summary, pre);
  container.append(details);
}

/* ==================== REGISTER PROJECT ==================== */
function setRegisterOpen(open) {
  registerPanel.hidden = !open;
  toggleRegisterBtn.setAttribute('aria-expanded', String(open));
  toggleRegisterBtn.textContent = open ? 'Hide registration form' : 'Register project';
  if (open) regTitleInput.focus();
}

toggleRegisterBtn.addEventListener('click', () => {
  setRegisterOpen(registerPanel.hidden);
});

closeRegisterBtn.addEventListener('click', () => {
  setRegisterOpen(false);
  toggleRegisterBtn.focus();
});

function generateDemoId() {
  regProjectIdInput.value = `PROJ-2026-${Date.now().toString().slice(-6)}`;
  regProjectIdInput.removeAttribute('aria-invalid');
}

regNewIdBtn.addEventListener('click', generateDemoId);

async function computeFileSha256(file) {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

regFileInput.addEventListener('change', async () => {
  const file = regFileInput.files?.[0];
  if (!file) {
    regHashPreview.hidden = true;
    regHashValue.textContent = '';
    return;
  }
  const digest = await computeFileSha256(file);
  regHashValue.textContent = digest;
  regHashPreview.hidden = false;
});

for (const field of [regProjectIdInput, regTitleInput, verProjectIdInput]) {
  field.addEventListener('blur', () => {
    field.setAttribute('aria-invalid', String(!field.checkValidity()));
  });
  field.addEventListener('input', () => {
    field.setCustomValidity('');
    if (field.checkValidity()) {
      field.removeAttribute('aria-invalid');
    }
  });
}

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!registerForm.checkValidity()) {
    const firstInvalid = registerForm.querySelector(':invalid');
    firstInvalid?.setAttribute('aria-invalid', 'true');
    firstInvalid?.focus();
    setFeedback(registerFeedback, 'err', 'Complete all required project fields before submitting.');
    return;
  }

  regSubmitBtn.disabled = true;
  regSubmitBtn.textContent = 'Submitting to Fabric…';
  try {
    const actor = getActor();
    const file = regFileInput.files?.[0];
    let res;

    if (file) {
      const formData = new FormData();
      formData.set('projectId', regProjectIdInput.value.trim());
      formData.set('studentId', actor);
      formData.set('title', regTitleInput.value.trim());
      formData.set('supervisorId', regSupervisorSelect.value);
      formData.set('universityId', regUniversitySelect.value);
      formData.set('file', file);
      res = await fetch('/projects', {
        method: 'POST',
        headers: { 'x-actor-id': actor },
        body: formData,
      });
    } else {
      res = await fetch('/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-id': actor,
        },
        body: JSON.stringify({
          projectId: regProjectIdInput.value.trim(),
          studentId: actor,
          title: regTitleInput.value.trim(),
          supervisorId: regSupervisorSelect.value,
          universityId: regUniversitySelect.value,
          filePath: 'application/sample-files/project-report-v1.txt',
        }),
      });
    }

    const data = await res.json();
    if (!res.ok) {
      setFeedback(registerFeedback, 'err', `HTTP ${res.status}: ${data.error || 'Registration failed'}`);
      return;
    }

    setFeedback(
      registerFeedback,
      'ok',
      `Registered ${data.project.projectId} (${data.project.approvalStatus}) in block #${data.blockNumber} (${data.durationMs} ms) — txId: ${data.txId}`
    );
    verProjectIdInput.value = data.project.projectId;
    await loadProjects();
    generateDemoId();
  } catch (err) {
    setFeedback(registerFeedback, 'err', err.message || 'Network error while registering project.');
  } finally {
    regSubmitBtn.disabled = false;
    regSubmitBtn.textContent = 'Register project on ledger';
  }
});

/* ==================== PROJECTS TABLE & REVIEW ==================== */
async function submitReview(projectId, decision) {
  const actor = getActor();
  if (decision === 'Rejected') {
    const confirmed = await requestConfirmation({
      title: 'Confirm permanent project rejection',
      message: 'Rejecting a project writes an irreversible Rejected state to unilegacychannel. Pending review cannot be reopened without a new revision.',
      metaLines: [
        `Project: ${projectId}`,
        `Decision: Rejected`,
        `Fabric identity: ${actor}`,
      ],
      confirmLabel: 'Confirm rejection',
    });
    if (!confirmed) return;
  }

  try {
    const res = await fetch(`/projects/${encodeURIComponent(projectId)}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-actor-id': actor,
      },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(ledgerFeedback, 'err', `HTTP ${res.status} (${actor}): ${data.error || 'Review action denied'}`);
      return;
    }
    setFeedback(
      ledgerFeedback,
      'ok',
      `${data.project.projectId} marked ${data.project.approvalStatus} by ${actor} in block #${data.blockNumber} (${data.durationMs} ms) — txId: ${data.txId}`
    );
    await loadProjects();
  } catch (err) {
    setFeedback(ledgerFeedback, 'err', err.message || 'Review request failed.');
  }
}

async function openHistory(projectId) {
  try {
    const res = await fetch(`/projects/${encodeURIComponent(projectId)}/history`, {
      headers: { 'x-actor-id': getActor() },
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(ledgerFeedback, 'err', `HTTP ${res.status}: ${data.error}`);
      return;
    }

    historyDialogSubtitle.textContent = `Project ${projectId} — ${data.history.length} committed ledger transaction(s) (${data.durationMs} ms)`;
    historyDialogBody.replaceChildren();

    for (const entry of data.history) {
      const box = document.createElement('div');
      box.className = 'history-entry';

      const head = document.createElement('div');
      head.className = 'history-entry-head';
      const badge = createSealBadge(entry.project?.approvalStatus ?? 'N/A');
      const stamp = document.createElement('span');
      stamp.className = 'mono';
      stamp.textContent = `v${entry.project?.version || 1} · ${entry.timestamp}`;
      head.append(badge, stamp);

      const txLine = document.createElement('div');
      const txCode = document.createElement('code');
      txCode.textContent = entry.txId;
      txLine.append('txId: ', txCode, ' ', createCopyButton(entry.txId, 'Copy txId'));

      box.append(head, txLine);

      if (entry.project?.projectHash) {
        const hashLine = document.createElement('div');
        const hashCode = document.createElement('code');
        hashCode.textContent = entry.project.projectHash;
        hashLine.append('SHA-256: ', hashCode, ' ', createCopyButton(entry.project.projectHash, 'Copy hash'));
        box.append(hashLine);
      }

      historyDialogBody.append(box);
    }

    historyDialog.showModal();
    closeHistoryBtn.focus();
  } catch (err) {
    setFeedback(ledgerFeedback, 'err', err.message || 'Failed to load ledger history.');
  }
}

function updateProjectDatalist(projects) {
  projectIdDatalist.replaceChildren();
  for (const proj of projects) {
    const opt = document.createElement('option');
    opt.value = proj.projectId;
    opt.label = `${proj.title} (v${proj.version || 1} · ${proj.approvalStatus})`;
    projectIdDatalist.append(opt);
  }
}

function renderProjectsError(message) {
  projectsTbody.replaceChildren();
  const tr = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 7;
  td.className = 'empty-cell';

  const box = document.createElement('div');
  box.className = 'empty-state-box';
  const text = document.createElement('p');
  text.textContent = `Could not query projects from unilegacychannel: ${message}`;
  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'btn btn-secondary';
  retryBtn.textContent = 'Retry ledger query';
  retryBtn.addEventListener('click', loadProjects);
  box.append(text, retryBtn);
  td.append(box);
  tr.append(td);
  projectsTbody.append(tr);
}

function renderProjects(projects) {
  projectsTbody.replaceChildren();
  cachedProjects = projects || [];
  navProjectCount.textContent = String(cachedProjects.length);
  updateProjectDatalist(cachedProjects);

  if (cachedProjects.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.className = 'empty-cell';

    const box = document.createElement('div');
    box.className = 'empty-state-box';
    const msg = document.createElement('p');
    msg.textContent = 'No academic projects are registered on unilegacychannel yet.';
    const cta = document.createElement('button');
    cta.type = 'button';
    cta.className = 'btn btn-primary';
    cta.textContent = 'Register first project';
    cta.addEventListener('click', () => setRegisterOpen(true));
    box.append(msg, cta);
    td.append(box);
    tr.append(td);
    projectsTbody.append(tr);

    if (!hasLoadedProjectsOnce) {
      setRegisterOpen(true);
    }
    return;
  }

  for (const proj of cachedProjects.slice().reverse()) {
    const tr = document.createElement('tr');

    const thId = document.createElement('th');
    thId.scope = 'row';
    const idWrap = document.createElement('div');
    idWrap.className = 'proj-id-cell';
    const idSpan = document.createElement('span');
    idSpan.className = 'proj-id-code';
    idSpan.textContent = proj.projectId;
    const verSpan = document.createElement('span');
    verSpan.className = 'proj-version-tag';
    verSpan.textContent = `v${proj.version || 1}`;
    idWrap.append(idSpan, verSpan);
    thId.append(idWrap);

    const tdTitle = document.createElement('td');
    tdTitle.textContent = proj.title;

    const tdStudent = document.createElement('td');
    const studentName = document.createTextNode(proj.studentId);
    const uniMeta = document.createElement('span');
    uniMeta.className = 'sub-meta';
    uniMeta.textContent = proj.universityId;
    tdStudent.append(studentName, uniMeta);

    const tdSupervisor = document.createElement('td');
    tdSupervisor.textContent = proj.supervisorId;

    const tdStatus = document.createElement('td');
    tdStatus.append(createSealBadge(proj.approvalStatus));
    if (proj.retractedAt) {
      const retracted = document.createElement('div');
      retracted.className = 'retracted-note';
      retracted.textContent = `Retracted: ${proj.retractionReason || 'No reason supplied'}`;
      tdStatus.append(retracted);
    }

    const tdHash = document.createElement('td');
    const digestWrap = document.createElement('div');
    digestWrap.className = 'digest-cell';
    const hashShort = document.createElement('span');
    hashShort.className = 'digest-short';
    hashShort.textContent = `${proj.projectHash.slice(0, 12)}…`;
    hashShort.title = proj.projectHash;
    const copyBtn = createCopyButton(proj.projectHash, 'Copy SHA-256');
    digestWrap.append(hashShort, copyBtn);
    tdHash.append(digestWrap);

    const tdActions = document.createElement('td');
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'row-actions';

    if (String(proj.approvalStatus).toLowerCase() === 'pending') {
      const approveBtn = document.createElement('button');
      approveBtn.type = 'button';
      approveBtn.className = 'btn btn-primary btn-sm';
      approveBtn.textContent = 'Approve';
      approveBtn.addEventListener('click', () => submitReview(proj.projectId, 'Approved'));

      const rejectBtn = document.createElement('button');
      rejectBtn.type = 'button';
      rejectBtn.className = 'btn btn-danger btn-sm';
      rejectBtn.textContent = 'Reject';
      rejectBtn.addEventListener('click', () => submitReview(proj.projectId, 'Rejected'));

      actionsDiv.append(approveBtn, rejectBtn);
    }

    const historyBtn = document.createElement('button');
    historyBtn.type = 'button';
    historyBtn.className = 'btn btn-secondary btn-sm';
    historyBtn.textContent = 'History';
    historyBtn.addEventListener('click', () => openHistory(proj.projectId));

    const verifyBtn = document.createElement('button');
    verifyBtn.type = 'button';
    verifyBtn.className = 'btn btn-secondary btn-sm';
    verifyBtn.textContent = 'Verify';
    verifyBtn.addEventListener('click', () => {
      verProjectIdInput.value = proj.projectId;
      verVersionInput.value = '';
      window.location.hash = '#verify';
      verProjectIdInput.focus();
    });

    const manageBtn = document.createElement('button');
    manageBtn.type = 'button';
    manageBtn.className = 'btn btn-secondary btn-sm';
    manageBtn.textContent = 'Manage';
    manageBtn.addEventListener('click', () => {
      const pidField = document.querySelector('#lifecycle-fields [name="projectId"]');
      if (pidField) {
        pidField.value = proj.projectId;
        pidField.focus();
        pidField.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    actionsDiv.append(historyBtn, verifyBtn, manageBtn);
    tdActions.append(actionsDiv);

    tr.append(thId, tdTitle, tdStudent, tdSupervisor, tdStatus, tdHash, tdActions);
    projectsTbody.append(tr);
  }
}

async function loadProjects() {
  refreshProjectsBtn.disabled = true;
  refreshProjectsBtn.textContent = 'Refreshing…';
  try {
    const res = await fetch('/projects', {
      headers: { 'x-actor-id': getActor() },
    });
    const data = await res.json();
    if (!res.ok) {
      const errMsg = `HTTP ${res.status}: ${data.error || 'Query failed'}`;
      setFeedback(ledgerFeedback, 'err', errMsg);
      if (!hasLoadedProjectsOnce) renderProjectsError(errMsg);
      return;
    }
    ledgerLatency.textContent = `Ledger query: ${data.durationMs} ms`;
    renderProjects(data.projects);
    hasLoadedProjectsOnce = true;
  } catch (err) {
    const errMsg = err.message || 'Unable to reach Fabric gateway API.';
    setFeedback(ledgerFeedback, 'err', errMsg);
    if (!hasLoadedProjectsOnce) renderProjectsError(errMsg);
  } finally {
    refreshProjectsBtn.disabled = false;
    refreshProjectsBtn.textContent = 'Refresh ledger';
  }
}

refreshProjectsBtn.addEventListener('click', () => {
  clearFeedback(ledgerFeedback);
  loadProjects();
});

/* ==================== VERIFY HASH (T8 & HISTORICAL VERSIONS) ==================== */
function renderVerifySeal(state, title, desc, data = null) {
  verifySeal.replaceChildren();
  verifySeal.dataset.state = state;

  const titleP = document.createElement('p');
  titleP.className = 'seal-status-title';
  titleP.textContent = title;
  const descP = document.createElement('p');
  descP.className = 'seal-status-desc';
  descP.textContent = desc;
  verifySeal.append(titleP, descP);

  if (!data || !data.computedHash) return;

  const compare = document.createElement('div');
  compare.className = 'hash-compare';

  const makeRow = (label, hash) => {
    const row = document.createElement('div');
    row.className = 'hash-row';
    const top = document.createElement('div');
    top.className = 'hash-row-label';
    const span = document.createElement('span');
    span.textContent = label;
    top.append(span, createCopyButton(hash, 'Copy'));
    const code = document.createElement('code');
    code.textContent = hash;
    row.append(top, code);
    return row;
  };

  compare.append(
    makeRow('Computed SHA-256 (submitted artifact)', data.computedHash),
    makeRow(`On-Chain SHA-256 (${data.projectId}${data.version ? ` · v${data.version}` : ''} · ${data.approvalStatus})`, data.onChainHash)
  );
  verifySeal.append(compare);
}

verSampleBtn.addEventListener('click', () => {
  verFileInput.value = '';
  verTextInput.value = '';
  renderVerifySeal(
    'idle',
    'Ready to verify sample artifact',
    'Custom file and text inputs cleared. Click "Verify SHA-256 digest" to check application/sample-files/project-report-v1.txt.'
  );
});

verifyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!verifyForm.checkValidity()) {
    verProjectIdInput.setAttribute('aria-invalid', 'true');
    verProjectIdInput.focus();
    renderVerifySeal('error', 'Project ID required', 'Enter or select a registered Project ID before running verification.');
    return;
  }

  verSubmitBtn.disabled = true;
  verSubmitBtn.textContent = 'Verifying digest…';
  try {
    const projectId = verProjectIdInput.value.trim();
    const version = verVersionInput.value.trim();
    const actor = getActor();
    const file = verFileInput.files?.[0];
    const endpoint = version
      ? `/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(version)}/verify`
      : `/projects/${encodeURIComponent(projectId)}/verify`;

    let res;
    if (file) {
      const formData = new FormData();
      formData.set('file', file);
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'x-actor-id': actor },
        body: formData,
      });
    } else if (verTextInput.value.length > 0) {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-id': actor },
        body: JSON.stringify({ fileContent: verTextInput.value }),
      });
    } else {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-actor-id': actor },
        body: JSON.stringify({ filePath: 'application/sample-files/project-report-v1.txt' }),
      });
    }

    const data = await res.json();
    if (!res.ok) {
      renderVerifySeal('error', `Verification failed (HTTP ${res.status})`, data.error || 'Could not query on-chain hash.');
      return;
    }

    if (data.matches) {
      renderVerifySeal(
        'verified',
        '✓ INTEGRITY VERIFIED',
        `Exact cryptographic match for ${data.projectId} (${data.approvalStatus}, queried in ${data.durationMs} ms).`,
        data
      );
    } else {
      renderVerifySeal(
        'mismatch',
        '✕ HASH MISMATCH — TAMPER DETECTED',
        `Submitted artifact does NOT match the immutable on-chain digest for ${data.projectId} (${data.durationMs} ms).`,
        data
      );
    }
  } catch (err) {
    renderVerifySeal('error', 'Verification request error', err.message || 'Network error.');
  } finally {
    verSubmitBtn.disabled = false;
    verSubmitBtn.textContent = 'Verify SHA-256 digest';
  }
});

/* ==================== DYNAMIC SUBTAB WORKFLOW BUILDER ==================== */
function buildDynamicFields(container, fields, prefix) {
  container.replaceChildren();
  for (const field of fields) {
    const group = document.createElement('div');
    group.className = field.full ? 'form-group span-full' : 'form-group';

    const label = document.createElement('label');
    label.htmlFor = `${prefix}-${field.name}`;
    label.textContent = field.label;
    if (field.required !== false) {
      const req = document.createElement('span');
      req.className = 'req';
      req.setAttribute('aria-hidden', 'true');
      req.textContent = ' *';
      label.append(req);
    }

    let input;
    if (field.type === 'select') {
      input = document.createElement('select');
      for (const opt of field.options) {
        input.add(new Option(opt.label ?? opt, opt.value ?? opt));
      }
    } else {
      input = document.createElement('input');
      input.type = field.type || 'text';
      if (field.type === 'number') {
        input.min = '1';
        input.step = '1';
        if (field.defaultValue) input.value = field.defaultValue;
      }
      if (field.placeholder) input.placeholder = field.placeholder;
      if (field.list) input.setAttribute('list', field.list);
    }

    input.id = `${prefix}-${field.name}`;
    input.name = field.name;
    input.required = field.required !== false;

    group.append(label, input);
    if (field.hint) {
      const hint = document.createElement('span');
      hint.className = 'hint';
      hint.textContent = field.hint;
      group.append(hint);
    }
    container.append(group);
  }
}

async function executeWorkflowSpec(spec, formEl, submitBtn, resultEl, onSuccess) {
  if (!formEl.checkValidity()) {
    const invalid = formEl.querySelector(':invalid');
    invalid?.setAttribute('aria-invalid', 'true');
    invalid?.focus();
    renderResultCard(resultEl, false, '', null, 'Complete all required fields before submitting.');
    return;
  }

  const values = new FormData(formEl);
  if (spec.confirm) {
    const targetId = values.get(spec.confirm.idField) || 'record';
    const accepted = await requestConfirmation({
      title: spec.confirm.title,
      message: spec.confirm.message,
      metaLines: [
        `Target: ${targetId}`,
        `Action: ${spec.submitLabel}`,
        `Fabric identity: ${getActor()}`,
      ],
      confirmLabel: spec.confirm.confirmLabel,
    });
    if (!accepted) return;
  }

  const resolvedPath = spec.path.replace(/\{(\w+)\}/g, (_, key) => encodeURIComponent(String(values.get(key) || '').trim()));
  const originalLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting…';

  try {
    const headers = { 'x-actor-id': getActor() };
    const options = { method: spec.method || 'GET', headers };

    if (spec.method === 'POST') {
      for (const match of spec.path.matchAll(/\{(\w+)\}/g)) {
        values.delete(match[1]);
      }
      if (spec.fields.some((f) => f.type === 'file')) {
        options.body = values;
      } else {
        const body = Object.fromEntries(values);
        for (const f of spec.fields) {
          if (f.kind === 'skills') {
            body[f.name] = String(body[f.name] || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
          }
          if (f.type === 'number' && body[f.name] !== undefined) {
            body[f.name] = Number(body[f.name]);
          }
          if (f.kind === 'boolVote') {
            body[f.name] = body[f.name] === 'Yes';
          }
        }
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
    }

    const res = await fetch(resolvedPath, options);
    const data = await res.json();
    if (!res.ok) {
      renderResultCard(resultEl, false, '', null, `HTTP ${res.status} (${getActor()}): ${data.error || 'Transaction failed'}`);
      return;
    }

    renderResultCard(resultEl, true, spec.successTitle, data);
    if (onSuccess) await onSuccess(data);
  } catch (err) {
    renderResultCard(resultEl, false, '', null, err.message || 'Network error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
}

/* ==================== 1. PROJECT LIFECYCLE & PROVENANCE ==================== */
const LIFECYCLE_SPECS = {
  revise: {
    method: 'POST',
    path: '/projects/{projectId}/revisions',
    help: 'The originating student submits a revised title and artifact. The project increments to the next version and returns to Pending while archiving prior approved versions.',
    submitLabel: 'Submit project revision',
    successTitle: 'Project revision committed',
    fields: [
      { name: 'projectId', label: 'Project ID', list: 'project-id-list', placeholder: 'e.g. PROJ-2026-002' },
      { name: 'title', label: 'Revised Title', placeholder: 'Updated project title' },
      { name: 'file', label: 'Revised Artifact File', type: 'file', full: true },
    ],
  },
  version: {
    method: 'GET',
    path: '/projects/{projectId}/versions/{version}',
    help: 'Query an archived immutable project version and its original SHA-256 hash.',
    submitLabel: 'Inspect project version',
    successTitle: 'Historical version retrieved',
    fields: [
      { name: 'projectId', label: 'Project ID', list: 'project-id-list', placeholder: 'e.g. PROJ-2026-002' },
      { name: 'version', label: 'Version Number', type: 'number', defaultValue: '1' },
    ],
  },
  consent: {
    method: 'POST',
    path: '/projects/{projectId}/link-consents',
    help: 'The target university administrator (universityAdmin1 or universityAdmin2) records consent for a cross-university provenance link.',
    submitLabel: 'Grant link consent',
    successTitle: 'Cross-university link consent recorded',
    fields: [
      { name: 'projectId', label: 'Source Project ID', list: 'project-id-list', placeholder: 'Source project' },
      { name: 'targetProjectId', label: 'Target Project ID', list: 'project-id-list', placeholder: 'Target project' },
    ],
  },
  link: {
    method: 'POST',
    path: '/projects/{projectId}/links',
    help: 'The source university administrator links a project to prior work. Cross-university links require target consent first.',
    submitLabel: 'Create provenance link',
    successTitle: 'Provenance link committed',
    fields: [
      { name: 'projectId', label: 'Source Project ID', list: 'project-id-list', placeholder: 'Source project' },
      { name: 'targetProjectId', label: 'Target Project ID', list: 'project-id-list', placeholder: 'Target project' },
    ],
  },
  retract: {
    method: 'POST',
    path: '/projects/{projectId}/retract',
    help: 'The originating university administrator records an immutable retraction reason. Ledger history is preserved.',
    submitLabel: 'Retract project',
    successTitle: 'Project retraction recorded',
    danger: true,
    confirm: {
      idField: 'projectId',
      title: 'Confirm project retraction',
      message: 'Retracting marks this project permanently retracted on the consortium ledger while preserving its audit history.',
      confirmLabel: 'Confirm retraction',
    },
    fields: [
      { name: 'projectId', label: 'Project ID', list: 'project-id-list', placeholder: 'Project to retract' },
      { name: 'reason', label: 'Retraction Reason', placeholder: 'Formal institutional reason', full: true },
    ],
  },
};

const lifecycleForm = document.getElementById('lifecycle-form');
const lifecycleFields = document.getElementById('lifecycle-fields');
const lifecycleHelp = document.getElementById('lifecycle-help');
const lifecycleSubmitBtn = document.getElementById('lifecycle-submit-btn');
const lifecycleResult = document.getElementById('lifecycle-result');
let activeLifecycle = 'revise';

function selectLifecycle(key) {
  activeLifecycle = key;
  const spec = LIFECYCLE_SPECS[key];
  for (const btn of document.querySelectorAll('[data-lifecycle]')) {
    const active = btn.dataset.lifecycle === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  lifecycleHelp.textContent = spec.help;
  lifecycleSubmitBtn.textContent = spec.submitLabel;
  lifecycleSubmitBtn.className = spec.danger ? 'btn btn-danger' : 'btn btn-primary';
  lifecycleResult.hidden = true;
  buildDynamicFields(lifecycleFields, spec.fields, 'lc');
}

for (const btn of document.querySelectorAll('[data-lifecycle]')) {
  btn.addEventListener('click', () => selectLifecycle(btn.dataset.lifecycle));
}

lifecycleForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const spec = LIFECYCLE_SPECS[activeLifecycle];
  executeWorkflowSpec(spec, lifecycleForm, lifecycleSubmitBtn, lifecycleResult, async () => {
    if (spec.method === 'POST') await loadProjects();
  });
});

/* ==================== 2. CONTRIBUTIONS ==================== */
const CONTRIB_SPECS = {
  register: {
    method: 'POST',
    path: '/contributions',
    help: 'As a student, register individual work evidence against an approved project version. Selecting a known Project ID auto-fills its URL and SHA-256 digest if empty.',
    submitLabel: 'Register contribution',
    successTitle: 'Contribution registered on ledger',
    fields: [
      { name: 'contributionId', label: 'Contribution ID', placeholder: 'e.g. CONTRIB-2026-001' },
      { name: 'projectId', label: 'Project ID', list: 'project-id-list', placeholder: 'Approved Project ID' },
      { name: 'version', label: 'Project Version', type: 'number', defaultValue: '1' },
      { name: 'supervisorId', label: 'Evaluating Supervisor', type: 'select', options: ['sup1', 'sup2'] },
      { name: 'description', label: 'Work Performed', placeholder: 'Summary of student contribution', full: true },
      { name: 'evidenceUrl', label: 'Evidence URL', placeholder: 'offchain://PROJ-.../file.txt' },
      { name: 'evidenceHash', label: 'Evidence SHA-256 (64 hex chars)', placeholder: '64-character SHA-256 digest' },
      { name: 'claimedSkills', label: 'Claimed Skills (comma-separated)', kind: 'skills', required: false, placeholder: 'Go, Hyperledger Fabric, Distributed Systems', full: true },
    ],
  },
  evaluate: {
    method: 'POST',
    path: '/contributions/{contributionId}/evaluate',
    help: 'As the assigned supervisor (sup1 or sup2), approve or reject the contribution and record verified skills.',
    submitLabel: 'Record evaluation',
    successTitle: 'Contribution evaluation committed',
    fields: [
      { name: 'contributionId', label: 'Contribution ID', placeholder: 'e.g. CONTRIB-2026-001' },
      { name: 'decision', label: 'Decision', type: 'select', options: ['Approved', 'Rejected'] },
      { name: 'verifiedSkills', label: 'Verified Skills (comma-separated)', kind: 'skills', required: false, placeholder: 'Go, Hyperledger Fabric', full: true },
    ],
  },
  endorse: {
    method: 'POST',
    path: '/contributions/{contributionId}/endorse',
    help: 'As the responsible university representative (university1 or university2), endorse an approved contribution so it can back a credential.',
    submitLabel: 'Endorse contribution',
    successTitle: 'Institutional endorsement recorded',
    fields: [
      { name: 'contributionId', label: 'Contribution ID', placeholder: 'e.g. CONTRIB-2026-001', full: true },
    ],
  },
};

const contribForm = document.getElementById('contrib-form');
const contribFields = document.getElementById('contrib-fields');
const contribHelp = document.getElementById('contrib-help');
const contribSubmitBtn = document.getElementById('contrib-submit-btn');
const contribResult = document.getElementById('contrib-result');
const contribLookupForm = document.getElementById('contrib-lookup-form');
const contribLookupBtn = document.getElementById('contrib-lookup-btn');
const contribLookupResult = document.getElementById('contrib-lookup-result');
let activeContrib = 'register';

function selectContrib(key) {
  activeContrib = key;
  const spec = CONTRIB_SPECS[key];
  for (const btn of document.querySelectorAll('[data-contrib]')) {
    const active = btn.dataset.contrib === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  contribHelp.textContent = spec.help;
  contribSubmitBtn.textContent = spec.submitLabel;
  contribResult.hidden = true;
  buildDynamicFields(contribFields, spec.fields, 'contrib');

  if (key === 'register') {
    const projInput = document.getElementById('contrib-projectId');
    projInput?.addEventListener('change', () => {
      const match = cachedProjects.find((p) => p.projectId === projInput.value.trim());
      if (!match) return;
      const urlInput = document.getElementById('contrib-evidenceUrl');
      const hashInput = document.getElementById('contrib-evidenceHash');
      const verInput = document.getElementById('contrib-version');
      const supInput = document.getElementById('contrib-supervisorId');
      if (urlInput && !urlInput.value) urlInput.value = match.projectUrl || '';
      if (hashInput && !hashInput.value) hashInput.value = match.projectHash || '';
      if (verInput) verInput.value = String(match.version || 1);
      if (supInput && match.supervisorId) supInput.value = match.supervisorId;
    });
  }
}

for (const btn of document.querySelectorAll('[data-contrib]')) {
  btn.addEventListener('click', () => selectContrib(btn.dataset.contrib));
}

contribForm.addEventListener('submit', (e) => {
  e.preventDefault();
  executeWorkflowSpec(CONTRIB_SPECS[activeContrib], contribForm, contribSubmitBtn, contribResult, (data) => {
    const id = data.contribution?.contributionId;
    if (id) document.getElementById('contrib-lookup-id').value = id;
  });
});

contribLookupForm.addEventListener('submit', (e) => {
  e.preventDefault();
  executeWorkflowSpec(
    {
      method: 'GET',
      path: '/contributions/{contributionId}',
      successTitle: 'Contribution record',
      fields: [{ name: 'contributionId', label: 'Contribution ID' }],
    },
    contribLookupForm,
    contribLookupBtn,
    contribLookupResult
  );
});

/* ==================== 3. CREDENTIALS ==================== */
const CRED_SPECS = {
  issue: {
    method: 'POST',
    path: '/credentials',
    help: 'As an authorized university representative (university1 or university2), issue a verifiable skill credential backed by an endorsed contribution.',
    submitLabel: 'Issue credential',
    successTitle: 'Skill credential issued',
    fields: [
      { name: 'credentialId', label: 'Credential ID', placeholder: 'e.g. CRED-2026-001' },
      { name: 'contributionId', label: 'Endorsed Contribution ID', placeholder: 'e.g. CONTRIB-2026-001' },
      { name: 'skill', label: 'Verified Skill', placeholder: 'Must match supervisor-verified skill', full: true },
    ],
  },
  revoke: {
    method: 'POST',
    path: '/credentials/{credentialId}/revoke',
    help: 'As the issuing university representative, permanently revoke a credential. Verifiers will immediately see the Revoked status.',
    submitLabel: 'Revoke credential',
    successTitle: 'Credential revoked on ledger',
    danger: true,
    confirm: {
      idField: 'credentialId',
      title: 'Confirm credential revocation',
      message: 'Revoking a credential is recorded permanently on unilegacychannel. Employers verifying this ID will see it marked Revoked.',
      confirmLabel: 'Confirm revocation',
    },
    fields: [
      { name: 'credentialId', label: 'Credential ID', placeholder: 'e.g. CRED-2026-001', full: true },
    ],
  },
};

const credManageForm = document.getElementById('cred-manage-form');
const credManageFields = document.getElementById('cred-manage-fields');
const credManageHelp = document.getElementById('cred-manage-help');
const credManageSubmitBtn = document.getElementById('cred-manage-submit-btn');
const credManageResult = document.getElementById('cred-manage-result');
const credVerifyForm = document.getElementById('cred-verify-form');
const credVerifyBtn = document.getElementById('cred-verify-btn');
const credVerifyResult = document.getElementById('cred-verify-result');
let activeCred = 'issue';

function selectCred(key) {
  activeCred = key;
  const spec = CRED_SPECS[key];
  for (const btn of document.querySelectorAll('[data-cred]')) {
    const active = btn.dataset.cred === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  credManageHelp.textContent = spec.help;
  credManageSubmitBtn.textContent = spec.submitLabel;
  credManageSubmitBtn.className = spec.danger ? 'btn btn-danger' : 'btn btn-primary';
  credManageResult.hidden = true;
  buildDynamicFields(credManageFields, spec.fields, 'cred');
}

for (const btn of document.querySelectorAll('[data-cred]')) {
  btn.addEventListener('click', () => selectCred(btn.dataset.cred));
}

credManageForm.addEventListener('submit', (e) => {
  e.preventDefault();
  executeWorkflowSpec(CRED_SPECS[activeCred], credManageForm, credManageSubmitBtn, credManageResult, (data) => {
    const id = data.credential?.credentialId;
    if (id) document.getElementById('cred-verify-id').value = id;
  });
});

credVerifyForm.addEventListener('submit', (e) => {
  e.preventDefault();
  executeWorkflowSpec(
    {
      method: 'GET',
      path: '/credentials/{credentialId}/verify',
      successTitle: 'Credential verification',
      fields: [{ name: 'credentialId', label: 'Credential ID' }],
    },
    credVerifyForm,
    credVerifyBtn,
    credVerifyResult
  );
});

/* ==================== 4. GOVERNANCE ==================== */
const GOV_SPECS = {
  propose: {
    method: 'POST',
    path: '/governance/proposals',
    help: 'As a member university representative (university1 or university2), submit a consortium membership, policy, or upgrade proposal.',
    submitLabel: 'Create governance proposal',
    successTitle: 'Governance proposal created',
    fields: [
      { name: 'proposalId', label: 'Proposal ID', placeholder: 'e.g. PROP-2026-001' },
      { name: 'kind', label: 'Proposal Kind', type: 'select', options: ['AddMember', 'RemoveMember', 'Policy', 'FundamentalPolicy', 'Upgrade'] },
      { name: 'subject', label: 'Subject / Target University', placeholder: 'e.g. Org3MSP or policy title', full: true },
    ],
  },
  vote: {
    method: 'POST',
    path: '/governance/proposals/{proposalId}/votes',
    help: 'Cast your university’s single vote on an open proposal. Duplicate votes from the same MSP are rejected by chaincode.',
    submitLabel: 'Cast university vote',
    successTitle: 'Vote recorded on ledger',
    fields: [
      { name: 'proposalId', label: 'Proposal ID', placeholder: 'e.g. PROP-2026-001' },
      { name: 'yes', label: 'Ballot', type: 'select', kind: 'boolVote', options: ['Yes', 'No'] },
    ],
  },
};

const govForm = document.getElementById('gov-form');
const govFields = document.getElementById('gov-fields');
const govHelp = document.getElementById('gov-help');
const govSubmitBtn = document.getElementById('gov-submit-btn');
const govResult = document.getElementById('gov-result');
const govLookupForm = document.getElementById('gov-lookup-form');
const govLookupBtn = document.getElementById('gov-lookup-btn');
const govLookupResult = document.getElementById('gov-lookup-result');
const membersList = document.getElementById('members-list');
const refreshMembersBtn = document.getElementById('refresh-members-btn');
let activeGov = 'propose';

function selectGov(key) {
  activeGov = key;
  const spec = GOV_SPECS[key];
  for (const btn of document.querySelectorAll('[data-gov]')) {
    const active = btn.dataset.gov === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  govHelp.textContent = spec.help;
  govSubmitBtn.textContent = spec.submitLabel;
  govResult.hidden = true;
  buildDynamicFields(govFields, spec.fields, 'gov');
}

for (const btn of document.querySelectorAll('[data-gov]')) {
  btn.addEventListener('click', () => selectGov(btn.dataset.gov));
}

async function loadGovernanceMembers() {
  refreshMembersBtn.disabled = true;
  refreshMembersBtn.textContent = 'Refreshing…';
  try {
    const res = await fetch('/governance/members', {
      headers: { 'x-actor-id': getActor() },
    });
    const data = await res.json();
    membersList.replaceChildren();
    if (!res.ok) {
      const p = document.createElement('p');
      p.className = 'feedback err';
      p.textContent = `HTTP ${res.status}: ${data.error || 'Unable to load consortium members'}`;
      membersList.append(p);
      return;
    }
    const members = Array.isArray(data.members) ? data.members : [];
    if (members.length === 0) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'No consortium members returned yet.';
      membersList.append(p);
    } else {
      for (const m of members) {
        const chip = document.createElement('span');
        chip.className = 'member-chip';
        chip.textContent = typeof m === 'string' ? m : (m.mspId || m.id || JSON.stringify(m));
        membersList.append(chip);
      }
    }
    membersLoaded = true;
  } catch (err) {
    membersList.replaceChildren();
    const p = document.createElement('p');
    p.className = 'feedback err';
    p.textContent = err.message || 'Network error loading members';
    membersList.append(p);
  } finally {
    refreshMembersBtn.disabled = false;
    refreshMembersBtn.textContent = 'Refresh members';
  }
}

refreshMembersBtn.addEventListener('click', loadGovernanceMembers);

govForm.addEventListener('submit', (e) => {
  e.preventDefault();
  executeWorkflowSpec(GOV_SPECS[activeGov], govForm, govSubmitBtn, govResult, async (data) => {
    const id = data.proposal?.proposalId;
    if (id) document.getElementById('gov-lookup-id').value = id;
    await loadGovernanceMembers();
  });
});

govLookupForm.addEventListener('submit', (e) => {
  e.preventDefault();
  executeWorkflowSpec(
    {
      method: 'GET',
      path: '/governance/proposals/{proposalId}',
      successTitle: 'Governance proposal',
      fields: [{ name: 'proposalId', label: 'Proposal ID' }],
    },
    govLookupForm,
    govLookupBtn,
    govLookupResult
  );
});

/* ==================== INIT ==================== */
buildActorMenu();
setActor('student1');
generateDemoId();
selectLifecycle('revise');
selectContrib('register');
selectCred('issue');
selectGov('propose');
activateView(getActiveViewFromHash());
loadProjects();
