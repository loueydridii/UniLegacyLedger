const actorSelect = document.getElementById('actor-select');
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

const verifyForm = document.getElementById('verify-form');
const verProjectIdInput = document.getElementById('ver-project-id');
const verFileInput = document.getElementById('ver-file');
const verTextInput = document.getElementById('ver-text');
const verSubmitBtn = document.getElementById('ver-submit-btn');
const verSampleBtn = document.getElementById('ver-sample-btn');
const verifyFeedback = document.getElementById('verify-feedback');

const projectsTbody = document.getElementById('projects-tbody');
const refreshProjectsBtn = document.getElementById('refresh-projects-btn');
const ledgerFeedback = document.getElementById('ledger-feedback');

const sseStatus = document.getElementById('sse-status');
const sseStatusText = document.getElementById('sse-status-text');
const eventsList = document.getElementById('events-list');
const clearEventsBtn = document.getElementById('clear-events-btn');

const historyDialog = document.getElementById('history-dialog');
const historyDialogSubtitle = document.getElementById('history-dialog-subtitle');
const historyDialogBody = document.getElementById('history-dialog-body');
const closeHistoryBtn = document.getElementById('close-history-btn');

if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  historyDialog.addEventListener('pointerdown', (e) => {
    pressedOutside = outside(e, historyDialog);
  });
  historyDialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && outside(e, historyDialog)) {
      historyDialog.close();
    }
  });
}

function generateDemoId() {
  regProjectIdInput.value = `PROJ-2026-${Date.now().toString().slice(-6)}`;
}

function getActor() {
  return actorSelect.value;
}

function setFeedback(el, kind, message) {
  el.hidden = false;
  el.className = `feedback ${kind}`;
  el.textContent = message;
}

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

regNewIdBtn.addEventListener('click', generateDemoId);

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
    setFeedback(registerFeedback, 'err', 'Please complete all required project fields.');
    return;
  }

  regSubmitBtn.disabled = true;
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
      `Registered ${data.project.projectId} (Status: ${data.project.approvalStatus}) in block ${data.blockNumber} (${data.durationMs} ms) — txId: ${data.txId}`
    );
    verProjectIdInput.value = data.project.projectId;
    await loadProjects();
    generateDemoId();
  } catch (err) {
    setFeedback(registerFeedback, 'err', err.message || 'Network error');
  } finally {
    regSubmitBtn.disabled = false;
  }
});

async function submitReview(projectId, decision) {
  const actor = getActor();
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
      setFeedback(ledgerFeedback, 'err', `HTTP ${res.status} (${actor}): ${data.error || 'Action denied'}`);
      return;
    }
    setFeedback(
      ledgerFeedback,
      'ok',
      `${data.project.projectId} marked ${data.project.approvalStatus} by ${actor} in block ${data.blockNumber} (${data.durationMs} ms) — txId: ${data.txId}`
    );
    await loadProjects();
  } catch (err) {
    setFeedback(ledgerFeedback, 'err', err.message || 'Review request failed');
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

    historyDialogSubtitle.textContent = `Project ${projectId} — ${data.history.length} committed ledger transaction(s)`;
    historyDialogBody.replaceChildren();

    for (const entry of data.history) {
      const box = document.createElement('div');
      box.className = 'history-entry';

      const statusLine = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = `Status: ${entry.project?.approvalStatus ?? 'N/A'}`;
      statusLine.append(strong, ` · Timestamp: ${entry.timestamp}`);

      const txLine = document.createElement('div');
      const txLabel = document.createTextNode('txId: ');
      const txCode = document.createElement('code');
      txCode.textContent = entry.txId;
      txLine.append(txLabel, txCode);

      box.append(statusLine, txLine);
      historyDialogBody.append(box);
    }

    historyDialog.showModal();
  } catch (err) {
    setFeedback(ledgerFeedback, 'err', err.message || 'Failed to load history');
  }
}

closeHistoryBtn.addEventListener('click', () => historyDialog.close());
historyDialog.addEventListener('close', () => {
  historyDialog.returnValue = '';
});

function createBadge(status) {
  const span = document.createElement('span');
  const lower = String(status || '').toLowerCase();
  span.className = `badge badge-${lower === 'approved' ? 'approved' : lower === 'rejected' ? 'rejected' : 'pending'}`;
  span.textContent = status;
  return span;
}

function renderProjects(projects) {
  projectsTbody.replaceChildren();

  if (!projects || projects.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 7;
    td.className = 'empty-cell';
    td.textContent = 'No projects registered on the ledger yet.';
    tr.append(td);
    projectsTbody.append(tr);
    return;
  }

  for (const proj of projects.slice().reverse()) {
    const tr = document.createElement('tr');

    const thId = document.createElement('th');
    thId.scope = 'row';
    thId.textContent = proj.projectId;

    const tdTitle = document.createElement('td');
    tdTitle.textContent = proj.title;

    const tdStudent = document.createElement('td');
    tdStudent.textContent = `${proj.studentId} (${proj.universityId})`;

    const tdSupervisor = document.createElement('td');
    tdSupervisor.textContent = proj.supervisorId;

    const tdStatus = document.createElement('td');
    tdStatus.append(createBadge(proj.approvalStatus));
    if (proj.retractedAt) {
      const retracted = document.createElement('div');
      retracted.textContent = `Retracted: ${proj.retractionReason || 'No reason supplied'}`;
      tdStatus.append(retracted);
    }

    const tdHash = document.createElement('td');
    const hashCode = document.createElement('code');
    hashCode.textContent = `v${proj.version || 1} · ${proj.projectHash.slice(0, 14)}…`;
    hashCode.title = proj.projectHash;
    tdHash.append(hashCode);

    const tdActions = document.createElement('td');
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'row-actions';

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
      verProjectIdInput.focus();
    });

    actionsDiv.append(approveBtn, rejectBtn, historyBtn, verifyBtn);
    tdActions.append(actionsDiv);

    tr.append(thId, tdTitle, tdStudent, tdSupervisor, tdStatus, tdHash, tdActions);
    projectsTbody.append(tr);
  }
}

async function loadProjects() {
  try {
    const res = await fetch('/projects', {
      headers: { 'x-actor-id': getActor() },
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(ledgerFeedback, 'err', `HTTP ${res.status}: ${data.error}`);
      return;
    }
    renderProjects(data.projects);
  } catch (err) {
    setFeedback(ledgerFeedback, 'err', err.message || 'Unable to query projects');
  }
}

refreshProjectsBtn.addEventListener('click', loadProjects);

verSampleBtn.addEventListener('click', () => {
  verFileInput.value = '';
  verTextInput.value = '';
  setFeedback(verifyFeedback, 'ok', 'Cleared custom inputs — clicking Verify Integrity will check against application/sample-files/project-report-v1.txt.');
});

verifyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!verifyForm.checkValidity()) {
    verProjectIdInput.setAttribute('aria-invalid', 'true');
    verProjectIdInput.focus();
    setFeedback(verifyFeedback, 'err', 'Please enter or select a Project ID to verify.');
    return;
  }

  verSubmitBtn.disabled = true;
  try {
    const projectId = verProjectIdInput.value.trim();
    const actor = getActor();
    const file = verFileInput.files?.[0];
    let res;

    if (file) {
      const formData = new FormData();
      formData.set('file', file);
      res = await fetch(`/projects/${encodeURIComponent(projectId)}/verify`, {
        method: 'POST',
        headers: { 'x-actor-id': actor },
        body: formData,
      });
    } else if (verTextInput.value.length > 0) {
      res = await fetch(`/projects/${encodeURIComponent(projectId)}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-id': actor,
        },
        body: JSON.stringify({ fileContent: verTextInput.value }),
      });
    } else {
      res = await fetch(`/projects/${encodeURIComponent(projectId)}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-actor-id': actor,
        },
        body: JSON.stringify({ filePath: 'application/sample-files/project-report-v1.txt' }),
      });
    }

    const data = await res.json();
    if (!res.ok) {
      setFeedback(verifyFeedback, 'err', `HTTP ${res.status}: ${data.error || 'Verification error'}`);
      return;
    }

    if (data.matches) {
      setFeedback(
        verifyFeedback,
        'ok',
        `INTEGRITY VERIFIED (matches = true) — Status: ${data.approvalStatus} — SHA-256: ${data.computedHash}`
      );
    } else {
      setFeedback(
        verifyFeedback,
        'err',
        `HASH MISMATCH (matches = false) — Computed: ${data.computedHash} vs On-Chain: ${data.onChainHash}`
      );
    }
  } catch (err) {
    setFeedback(verifyFeedback, 'err', err.message || 'Verification failed');
  } finally {
    verSubmitBtn.disabled = false;
  }
});

function appendChaincodeEvent(evt) {
  const emptyItem = eventsList.querySelector('.event-empty');
  if (emptyItem) emptyItem.remove();

  const li = document.createElement('li');
  li.className = 'event-item';

  const header = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = `${evt.eventName} `;
  header.append(title, `· Block ${evt.blockNumber} · Project ${evt.payload?.projectId ?? 'N/A'} (${evt.payload?.approvalStatus ?? ''})`);

  const meta = document.createElement('div');
  const txCode = document.createElement('code');
  txCode.textContent = evt.txId;
  meta.append('txId: ', txCode);

  li.append(header, meta);
  eventsList.prepend(li);
}

function connectEvents() {
  const source = new EventSource('/events');

  source.addEventListener('connected', () => {
    sseStatus.className = 'sse-pill connected';
    sseStatusText.textContent = 'Live Chaincode Events';
  });

  source.addEventListener('ProjectRegistered', (e) => {
    appendChaincodeEvent(JSON.parse(e.data));
  });

  source.addEventListener('ProjectReviewed', (e) => {
    appendChaincodeEvent(JSON.parse(e.data));
  });

  source.addEventListener('stream_error', () => {
    sseStatus.className = 'sse-pill error';
    sseStatusText.textContent = 'Event Stream Error';
  });

  source.onerror = () => {
    sseStatus.className = 'sse-pill error';
    sseStatusText.textContent = 'Reconnecting events…';
  };
}

clearEventsBtn.addEventListener('click', () => {
  eventsList.replaceChildren();
  const li = document.createElement('li');
  li.className = 'event-empty';
  li.textContent = 'Waiting for committed chaincode events…';
  eventsList.append(li);
});

const workflowActions = [
  { name: 'Submit a project revision', method: 'POST', path: '/projects/{projectId}/revisions', help: 'The originating student submits a new title and file. The revision returns to Pending.', fields: [['projectId', 'Project ID'], ['title', 'Title'], ['file', 'Revised file', 'file']] },
  { name: 'View a historical version', path: '/projects/{projectId}/versions/{version}', fields: [['projectId', 'Project ID'], ['version', 'Version', 'number']] },
  { name: 'Verify a historical version file', method: 'POST', path: '/projects/{projectId}/versions/{version}/verify', fields: [['projectId', 'Project ID'], ['version', 'Version', 'number'], ['file', 'File to verify', 'file']] },
  { name: 'Consent to a project link', method: 'POST', path: '/projects/{projectId}/link-consents', help: 'The target university administrator grants consent for this source-to-target link.', fields: [['projectId', 'Source project ID'], ['targetProjectId', 'Target project ID']] },
  { name: 'Link projects', method: 'POST', path: '/projects/{projectId}/links', help: 'The source university administrator creates the link. Cross-university links require target consent.', fields: [['projectId', 'Source project ID'], ['targetProjectId', 'Target project ID']] },
  { name: 'Retract a project', method: 'POST', path: '/projects/{projectId}/retract', help: 'The originating university administrator records a retraction reason.', fields: [['projectId', 'Project ID'], ['reason', 'Reason']] },
  { name: 'Register a contribution', method: 'POST', path: '/contributions', help: 'Register evidence against an approved project version.', fields: [['contributionId', 'Contribution ID'], ['projectId', 'Project ID'], ['version', 'Project version', 'number'], ['description', 'Description'], ['evidenceUrl', 'Evidence URL'], ['evidenceHash', 'Evidence SHA-256'], ['claimedSkills', 'Claimed skills, comma separated', 'skills'], ['supervisorId', 'Supervisor ID']] },
  { name: 'Evaluate a contribution', method: 'POST', path: '/contributions/{contributionId}/evaluate', fields: [['contributionId', 'Contribution ID'], ['decision', 'Decision', 'decision'], ['verifiedSkills', 'Verified skills, comma separated', 'skills']] },
  { name: 'Endorse a contribution', method: 'POST', path: '/contributions/{contributionId}/endorse', fields: [['contributionId', 'Contribution ID']] },
  { name: 'View a contribution', path: '/contributions/{contributionId}', fields: [['contributionId', 'Contribution ID']] },
  { name: 'Issue a credential', method: 'POST', path: '/credentials', fields: [['credentialId', 'Credential ID'], ['contributionId', 'Contribution ID'], ['skill', 'Verified skill']] },
  { name: 'Verify a credential', path: '/credentials/{credentialId}/verify', fields: [['credentialId', 'Credential ID']] },
  { name: 'Revoke a credential', method: 'POST', path: '/credentials/{credentialId}/revoke', fields: [['credentialId', 'Credential ID']] },
  { name: 'Create a governance proposal', method: 'POST', path: '/governance/proposals', fields: [['proposalId', 'Proposal ID'], ['kind', 'Proposal kind', 'kind'], ['subject', 'Subject']] },
  { name: 'Vote on a proposal', method: 'POST', path: '/governance/proposals/{proposalId}/votes', fields: [['proposalId', 'Proposal ID'], ['yes', 'Vote', 'vote']] },
  { name: 'View a proposal', path: '/governance/proposals/{proposalId}', fields: [['proposalId', 'Proposal ID']] },
  { name: 'View governance members', path: '/governance/members', fields: [] },
];

const workflowAction = document.getElementById('workflow-action');
const workflowFields = document.getElementById('workflow-fields');
const workflowForm = document.getElementById('workflow-form');
const workflowResult = document.getElementById('workflow-result');
for (const [index, action] of workflowActions.entries()) {
  workflowAction.add(new Option(action.name, String(index)));
}

function renderWorkflow() {
  const action = workflowActions[Number(workflowAction.value)];
  document.getElementById('workflow-help').textContent = action.help || '';
  workflowFields.replaceChildren();
  workflowResult.hidden = true;
  for (const [name, label, kind] of action.fields) {
    const group = document.createElement('div');
    group.className = 'form-group';
    const caption = document.createElement('label');
    caption.htmlFor = `workflow-${name}`;
    caption.textContent = label;
    let input;
    if (['decision', 'kind', 'vote'].includes(kind)) {
      input = document.createElement('select');
      const choices = kind === 'decision' ? ['Approved', 'Rejected'] : kind === 'vote' ? ['Yes', 'No'] : ['AddMember', 'RemoveMember', 'Policy', 'FundamentalPolicy', 'Upgrade'];
      for (const choice of choices) input.add(new Option(choice, choice));
    } else {
      input = document.createElement('input');
      input.type = kind === 'file' ? 'file' : kind === 'number' ? 'number' : 'text';
      if (kind === 'number') { input.min = '1'; input.step = '1'; }
    }
    input.id = `workflow-${name}`;
    input.name = name;
    input.required = kind !== 'skills';
    group.append(caption, input);
    workflowFields.append(group);
  }
}
workflowAction.addEventListener('change', renderWorkflow);
workflowForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const action = workflowActions[Number(workflowAction.value)];
  const values = new FormData(workflowForm);
  const path = action.path.replace(/\{(\w+)\}/g, (_, key) => encodeURIComponent(values.get(key)));
  const button = workflowForm.querySelector('button');
  button.disabled = true;
  try {
    const headers = { 'x-actor-id': getActor() };
    const options = { method: action.method || 'GET', headers };
    if (action.method === 'POST') {
      for (const match of action.path.matchAll(/\{(\w+)\}/g)) values.delete(match[1]);
      if (action.fields.some((field) => field[2] === 'file')) {
        options.body = values;
      } else {
        const body = Object.fromEntries(values);
        for (const [name, , kind] of action.fields) {
          if (kind === 'skills') body[name] = body[name].split(',').map((skill) => skill.trim()).filter(Boolean);
          if (kind === 'number') body[name] = Number(body[name]);
          if (kind === 'vote') body[name] = body[name] === 'Yes';
        }
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
    }
    const response = await fetch(path, options);
    const data = await response.json();
    workflowResult.textContent = response.ok ? JSON.stringify(data, null, 2) : `HTTP ${response.status}: ${data.error || 'Request failed'}`;
    workflowResult.className = `workflow-result ${response.ok ? 'ok' : 'err'}`;
    workflowResult.hidden = false;
    if (response.ok && action.method === 'POST' && path.startsWith('/projects/')) await loadProjects();
  } catch (error) {
    workflowResult.textContent = error.message || 'Request failed';
    workflowResult.className = 'workflow-result err';
    workflowResult.hidden = false;
  } finally {
    button.disabled = false;
  }
});
renderWorkflow();

generateDemoId();
loadProjects();
connectEvents();
