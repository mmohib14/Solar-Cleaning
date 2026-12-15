const csrf = () => window.__MSW_CSRF__ || '';

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrf(),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// 1. Admin Login / Initial Bootstrap / Password Reset Forms
const bootstrapForm = document.querySelector('[data-admin-bootstrap-form]');
if (bootstrapForm) {
  bootstrapForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.querySelector('[data-auth-status]');
    const fd = new FormData(bootstrapForm);
    try {
      const res = await apiJson('/api/admin/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd.entries())),
      });
      if (res.redirect) window.location.assign(res.redirect);
    } catch (err) {
      if (status) {
        status.className = 'alert alert-error';
        status.textContent = err.message;
      }
    }
  });
}

const loginForm = document.querySelector('[data-admin-login-form]');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.querySelector('[data-auth-status]');
    const totpRow = document.querySelector('[data-2fa-login-row]');
    const fd = new FormData(loginForm);
    try {
      const res = await apiJson('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd.entries())),
      });
      if (res.requires2fa) {
        totpRow?.classList.remove('hidden');
        if (status) {
          status.className = 'alert alert-info';
          status.textContent = 'Enter your 6-digit authenticator code to complete sign-in.';
        }
        totpRow?.querySelector('input')?.focus();
        return;
      }
      if (res.redirect) window.location.assign(res.redirect);
    } catch (err) {
      if (status) {
        status.className = 'alert alert-error';
        status.textContent = err.message;
      }
    }
  });
}

const forgotBtn = document.querySelector('[data-forgot-toggle]');
const forgotBox = document.querySelector('[data-forgot-box]');
forgotBtn?.addEventListener('click', () => {
  forgotBox?.classList.toggle('hidden');
});

const forgotForm = document.querySelector('[data-forgot-form]');
forgotForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const status = document.querySelector('[data-forgot-status]');
  const fd = new FormData(forgotForm);
  try {
    const res = await apiJson('/api/admin/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: fd.get('email') }),
    });
    if (status) {
      status.className = 'alert alert-success';
      status.textContent = res.message;
    }
  } catch (err) {
    if (status) {
      status.className = 'alert alert-error';
      status.textContent = err.message;
    }
  }
});

const resetPwForm = document.querySelector('[data-reset-pw-form]');
resetPwForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const status = document.querySelector('[data-reset-status]');
  const fd = new FormData(resetPwForm);
  try {
    const res = await apiJson('/api/admin/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(fd.entries())),
    });
    if (status) {
      status.className = 'alert alert-success';
      status.textContent = res.message;
    }
  } catch (err) {
    if (status) {
      status.className = 'alert alert-error';
      status.textContent = err.message;
    }
  }
});

// 2. Admin Dashboard Workspace
const dashRoot = document.querySelector('[data-admin-dashboard]');
if (dashRoot) {
  const tabBtns = dashRoot.querySelectorAll('[data-admin-tab]');
  const panels = dashRoot.querySelectorAll('[data-admin-panel]');
  const toastEl = dashRoot.querySelector('[data-admin-toast]');

  function showToast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.className = `alert ${isError ? 'alert-error' : 'alert-success'}`;
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    setTimeout(() => toastEl.classList.add('hidden'), 5000);
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-admin-tab');
      tabBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      panels.forEach((p) => p.classList.toggle('hidden', p.getAttribute('data-admin-panel') !== target));
    });
  });

  document.querySelector('[data-admin-logout]')?.addEventListener('click', async () => {
    await apiJson('/api/admin/auth/logout', { method: 'POST', body: '{}' });
    window.location.assign('/admin/login');
  });

  async function refreshOverviewAndLeads() {
    const q = document.querySelector('[data-lead-search]')?.value || '';
    const st = document.querySelector('[data-lead-status-filter]')?.value || 'All';

    const [ov, ld] = await Promise.all([
      apiJson('/api/admin/overview'),
      apiJson(`/api/admin/leads?q=${encodeURIComponent(q)}&status=${encodeURIComponent(st)}`),
    ]);

    const map = {
      totalLeads: ov.overview.totalLeads,
      newCount: ov.overview.newCount,
      contactedCount: ov.overview.contactedCount,
      bookedCount: ov.overview.bookedCount,
      completedCount: ov.overview.completedCount,
      monthlyRevenue: `$${Number(ov.overview.monthlyRevenue || 0).toLocaleString()}`,
      conversionRate: `${ov.overview.conversionRate}%`,
      missedCallFollowups: ov.overview.missedCallFollowups,
    };

    Object.entries(map).forEach(([k, val]) => {
      const node = dashRoot.querySelector(`[data-kpi="${k}"]`);
      if (node) node.textContent = String(val);
    });

    const tbody = dashRoot.querySelector('[data-leads-tbody]');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!ld.leads.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 8;
      td.className = 'muted';
      td.textContent = 'No leads match your current filter. Submit The ONE Form or Log a Phone Call.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    ld.leads.forEach((lead) => {
      const tr = document.createElement('tr');

      const tdReq = document.createElement('td');
      tdReq.className = 'mono';
      tdReq.style.whiteSpace = 'nowrap';
      tdReq.textContent = lead.request_id;

      const tdCustomer = document.createElement('td');
      const nameStrong = document.createElement('strong');
      nameStrong.textContent = lead.name;
      const sub = document.createElement('div');
      sub.className = 'muted';
      sub.style.fontSize = '0.8rem';
      sub.textContent = `${lead.phone} · ${lead.zip || 'McLean'}`;
      tdCustomer.append(nameStrong, sub);

      const tdPurpose = document.createElement('td');
      tdPurpose.textContent = lead.purpose;

      const tdStatus = document.createElement('td');
      const sel = document.createElement('select');
      sel.className = 'select';
      sel.style.minHeight = '34px';
      sel.style.minWidth = '122px';
      sel.style.padding = '6px 8px';
      ['New', 'Contacted', 'Quoted', 'Booked', 'Completed', 'Cancelled'].forEach((s) => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
        opt.selected = lead.status === s;
        sel.appendChild(opt);
      });
      tdStatus.appendChild(sel);

      const tdQuote = document.createElement('td');
      const priceInput = document.createElement('input');
      priceInput.type = 'number';
      priceInput.className = 'input tabular';
      priceInput.style.minHeight = '34px';
      priceInput.style.width = '100px';
      priceInput.value = lead.quoted_price ?? '';
      priceInput.placeholder = lead.estimated_min ? `Est $${lead.estimated_min}` : 'USD';
      tdQuote.appendChild(priceInput);

      const tdSync = document.createElement('td');
      tdSync.textContent = `${lead.leadsmart_status} (${lead.leadsmart_attempts || 0})`;

      const tdNotes = document.createElement('td');
      const notesInput = document.createElement('input');
      notesInput.type = 'text';
      notesInput.className = 'input';
      notesInput.style.minHeight = '34px';
      notesInput.style.minWidth = '150px';
      notesInput.value = lead.notes || '';
      notesInput.placeholder = 'Call notes...';
      tdNotes.appendChild(notesInput);

      const tdActions = document.createElement('td');
      tdActions.style.display = 'flex';
      tdActions.style.gap = '6px';
      tdActions.style.flexWrap = 'wrap';

      const saveBtn = document.createElement('button');
      saveBtn.className = 'btn btn-primary btn-sm';
      saveBtn.type = 'button';
      saveBtn.textContent = 'Save';
      saveBtn.addEventListener('click', async () => {
        try {
          await apiJson(`/api/admin/leads/${lead.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              status: sel.value,
              quotedPrice: priceInput.value,
              notes: notesInput.value,
            }),
          });
          showToast(`Saved ${lead.request_id}`);
          await refreshOverviewAndLeads();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const retryBtn = document.createElement('button');
      retryBtn.className = 'btn btn-secondary btn-sm';
      retryBtn.type = 'button';
      retryBtn.textContent = 'Sync LeadSmart';
      retryBtn.addEventListener('click', async () => {
        try {
          const r = await apiJson(`/api/admin/leads/${lead.id}/retry-leadsmart`, {
            method: 'POST',
            body: '{}',
          });
          showToast(`LeadSmart status: ${r.syncResult.status}`);
          await refreshOverviewAndLeads();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const reviewReqBtn = document.createElement('button');
      reviewReqBtn.className = 'btn btn-secondary btn-sm';
      reviewReqBtn.type = 'button';
      reviewReqBtn.textContent = 'Review Invite';
      reviewReqBtn.addEventListener('click', async () => {
        try {
          const res = await apiJson(`/api/admin/leads/${lead.id}/request-review`, {
            method: 'POST',
            body: '{}',
          });
          const modal = document.querySelector('[data-review-invite-modal]');
          const smsPre = modal?.querySelector('[data-sms-template-preview]');
          const statusNote = modal?.querySelector('[data-email-invite-note]');
          if (smsPre) smsPre.value = res.smsText;
          if (statusNote) {
            statusNote.textContent = res.emailSent
              ? 'Review invitation email sent. Copy SMS template below if texting customer.'
              : 'Review link & SMS template ready below (configure SMTP/Resend in .env to auto-email).';
          }
          modal?.classList.remove('hidden');
        } catch (err) {
          showToast(err.message, true);
        }
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.type = 'button';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        try {
          if (!delBtn.dataset.armed) {
            delBtn.dataset.armed = '1';
            delBtn.textContent = 'Confirm?';
            setTimeout(() => {
              delete delBtn.dataset.armed;
              delBtn.textContent = 'Delete';
            }, 3500);
            return;
          }
          await apiJson(`/api/admin/leads/${lead.id}`, { method: 'DELETE' });
          showToast(`Deleted ${lead.request_id}`);
          await refreshOverviewAndLeads();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      tdActions.append(saveBtn, retryBtn, reviewReqBtn, delBtn);
      tr.append(tdReq, tdCustomer, tdPurpose, tdStatus, tdQuote, tdSync, tdNotes, tdActions);
      tbody.appendChild(tr);
    });
  }

  document.querySelector('[data-lead-search]')?.addEventListener('input', refreshOverviewAndLeads);
  document.querySelector('[data-lead-status-filter]')?.addEventListener('change', refreshOverviewAndLeads);
  document.querySelector('[data-close-review-modal]')?.addEventListener('click', () => {
    document.querySelector('[data-review-invite-modal]')?.classList.add('hidden');
  });

  // Log a Phone Call submission
  const callForm = document.querySelector('[data-log-call-form]');
  callForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(callForm);
    try {
      const payload = Object.fromEntries(fd.entries());
      payload.followupNeeded = Boolean(callForm.querySelector('input[name="followupNeeded"]')?.checked);
      const res = await apiJson('/api/admin/calls', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast(`Phone call logged (${res.requestId})`);
      callForm.reset();
      await refreshOverviewAndLeads();
      window.location.reload();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Resolve Missed-Call Followups
  document.querySelectorAll('[data-resolve-call]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-resolve-call');
      try {
        await apiJson(`/api/admin/calls/${id}/resolve`, { method: 'PATCH', body: '{}' });
        btn.replaceWith(document.createTextNode('Resolved'));
        await refreshOverviewAndLeads();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // Pricing Rule Save + Publish Calculator Gate
  document.querySelectorAll('[data-save-pricing]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const row = btn.closest('tr');
      const id = btn.getAttribute('data-save-pricing');
      if (!row) return;
      try {
        await apiJson(`/api/admin/pricing/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            label: row.querySelector('[name="label"]')?.value,
            unit_price: Number(row.querySelector('[name="unit_price"]')?.value || 0),
            min_price: Number(row.querySelector('[name="min_price"]')?.value || 0),
            multiplier: Number(row.querySelector('[name="multiplier"]')?.value || 1),
            description: row.querySelector('[name="description"]')?.value || '',
          }),
        });
        showToast('Pricing rule saved.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.querySelector('[data-toggle-calc-publish]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const nextState = btn.getAttribute('data-next-state') === '1';
    try {
      await apiJson('/api/admin/pricing/publish', {
        method: 'POST',
        body: JSON.stringify({ published: nextState }),
      });
      showToast(nextState ? 'Public calculator published!' : 'Public calculator hidden.');
      setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Plans Save
  document.querySelectorAll('[data-save-plan]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const card = btn.closest('[data-plan-card]');
      const id = btn.getAttribute('data-save-plan');
      if (!card) return;
      try {
        await apiJson(`/api/admin/plans/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: card.querySelector('[name="name"]')?.value,
            cadence: card.querySelector('[name="cadence"]')?.value,
            price_label: card.querySelector('[name="price_label"]')?.value,
            base_price: Number(card.querySelector('[name="base_price"]')?.value || 0),
            description: card.querySelector('[name="description"]')?.value,
          }),
        });
        showToast('Maintenance plan updated.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // Services Save
  document.querySelectorAll('[data-save-service]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const card = btn.closest('[data-service-card]');
      const id = btn.getAttribute('data-save-service');
      if (!card) return;
      try {
        await apiJson(`/api/admin/services/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: card.querySelector('[name="title"]')?.value,
            starting_price: Number(card.querySelector('[name="starting_price"]')?.value || 0),
            summary: card.querySelector('[name="summary"]')?.value,
            is_active: card.querySelector('[name="is_active"]')?.checked,
          }),
        });
        showToast('Service saved.');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // Reviews Moderation
  document.querySelectorAll('[data-moderate-review]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-moderate-review');
      const status = btn.getAttribute('data-review-status');
      try {
        await apiJson(`/api/admin/reviews/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        showToast(`Review marked ${status}.`);
        setTimeout(() => window.location.reload(), 400);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // Website Settings Save
  const settingsForm = document.querySelector('[data-settings-form]');
  settingsForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(settingsForm);
    const settings = Object.fromEntries(fd.entries());
    settings.badge_licensed = settingsForm.querySelector('[name="badge_licensed"]')?.checked ? 'true' : 'false';
    settings.badge_insured = settingsForm.querySelector('[name="badge_insured"]')?.checked ? 'true' : 'false';
    try {
      await apiJson('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ settings }),
      });
      showToast('Website settings saved.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Two-Factor Auth Setup / Enable / Disable
  document.querySelector('[data-2fa-setup-btn]')?.addEventListener('click', async () => {
    try {
      const res = await apiJson('/api/admin/2fa/setup', { method: 'POST', body: '{}' });
      const box = document.querySelector('[data-2fa-setup-box]');
      const sec = document.querySelector('[data-2fa-secret]');
      const uri = document.querySelector('[data-2fa-uri]');
      if (sec) sec.textContent = res.secretBase32;
      if (uri) uri.textContent = res.otpauthUri;
      box?.classList.remove('hidden');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.querySelector('[data-2fa-enable-form]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = e.currentTarget.querySelector('input[name="code"]')?.value || '';
    try {
      await apiJson('/api/admin/2fa/enable', { method: 'POST', body: JSON.stringify({ code }) });
      showToast('Two-factor authentication enabled!');
      setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.querySelector('[data-2fa-disable-btn]')?.addEventListener('click', async () => {
    try {
      await apiJson('/api/admin/2fa/disable', { method: 'POST', body: '{}' });
      showToast('Two-factor authentication disabled.');
      setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Manual Worker Queue Run
  document.querySelector('[data-run-worker-btn]')?.addEventListener('click', async () => {
    try {
      const res = await apiJson('/api/admin/jobs/run-once', { method: 'POST', body: '{}' });
      showToast(`Worker processed ${res.processed} job(s), ${res.reminders} reminder(s).`);
      setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  refreshOverviewAndLeads().catch((err) => showToast(err.message, true));
}
