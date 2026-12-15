import { trackAnalyticsEvent } from './main.js';

const form = document.querySelector('[data-the-one-form]');
if (form) {
  const purposeSelect = form.querySelector('select[name="purpose"]');
  const propertyGroup = form.querySelector('[data-group-property]');
  const bookingGroup = form.querySelector('[data-group-booking]');
  const reviewGroup = form.querySelector('[data-group-review]');
  const submitBtn = form.querySelector('[data-form-submit]');
  const statusBox = form.querySelector('[data-form-status]');

  const estMinInput = form.querySelector('input[name="estimatedMin"]');
  const estMaxInput = form.querySelector('input[name="estimatedMax"]');
  const sourceInput = form.querySelector('input[name="source"]');
  const estSummary = document.querySelector('[data-locked-estimate-banner]');

  function syncVisibleFields() {
    const purpose = purposeSelect ? purposeSelect.value : 'Quote / Call-Back Request';
    const needsProperty = purpose === 'Quote / Call-Back Request' || purpose === 'Booking';
    const isBooking = purpose === 'Booking';
    const isReview = purpose === 'Review';

    propertyGroup?.classList.toggle('hidden', !needsProperty);
    bookingGroup?.classList.toggle('hidden', !isBooking);
    reviewGroup?.classList.toggle('hidden', !isReview);

    // Toggle client required flags only on visible purpose-appropriate inputs
    const addr = form.querySelector('input[name="streetAddress"]');
    const zip = form.querySelector('select[name="zip"]');
    const panels = form.querySelector('input[name="panelCount"]');
    const prefDate = form.querySelector('input[name="preferredDate"]');
    const rating = form.querySelector('select[name="rating"]');

    if (addr) addr.required = needsProperty;
    if (zip) zip.required = needsProperty;
    if (panels) panels.required = needsProperty;
    if (prefDate) prefDate.required = isBooking;
    if (rating) rating.required = isReview;
  }

  purposeSelect?.addEventListener('change', syncVisibleFields);
  syncVisibleFields();

  // Listen for "Lock In This Estimate" or "Request Plan" pre-fill events
  window.addEventListener('msw:prefill-form', (ev) => {
    const detail = ev.detail || {};
    if (detail.purpose && purposeSelect) {
      purposeSelect.value = detail.purpose;
      syncVisibleFields();
    }
    if (detail.serviceSlug) {
      const srv = form.querySelector('select[name="serviceSlug"]');
      if (srv) srv.value = detail.serviceSlug;
    }
    if (detail.panelCount) {
      const p = form.querySelector('input[name="panelCount"]');
      if (p) p.value = String(detail.panelCount);
    }
    if (detail.roofHeight) {
      const rh = form.querySelector('select[name="roofHeight"]');
      if (rh) rh.value = String(detail.roofHeight);
    }
    if (detail.accessibility) {
      const ac = form.querySelector('input[name="accessibility"]');
      if (ac) ac.value = String(detail.accessibility);
    }
    if (detail.message) {
      const msg = form.querySelector('textarea[name="message"]');
      if (msg) msg.value = detail.message;
    }
    if (detail.estimatedMin != null && estMinInput) estMinInput.value = String(detail.estimatedMin);
    if (detail.estimatedMax != null && estMaxInput) estMaxInput.value = String(detail.estimatedMax);
    if (detail.source && sourceInput) sourceInput.value = String(detail.source);

    if (detail.estimatedMin != null && detail.estimatedMax != null && estSummary) {
      estSummary.textContent = `Locked estimate range: $${Number(detail.estimatedMin).toLocaleString()} – $${Number(detail.estimatedMax).toLocaleString()} (confirmed by phone).`;
      estSummary.classList.remove('hidden');
    }

    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const nameInput = form.querySelector('input[name="name"]');
    setTimeout(() => nameInput?.focus(), 350);
  });

  function clearErrors() {
    form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    if (statusBox) {
      statusBox.className = 'alert hidden';
      statusBox.textContent = '';
    }
  }

  function showError(msg, fieldErrors = {}) {
    if (statusBox) {
      statusBox.className = 'alert alert-error';
      statusBox.textContent = msg;
    }
    Object.entries(fieldErrors).forEach(([field, errMsg]) => {
      const input = form.querySelector(`[name="${field}"]`);
      const errNode = form.querySelector(`[data-error-for="${field}"]`);
      if (input) input.classList.add('is-invalid');
      if (errNode) errNode.textContent = errMsg;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    const phoneRaw = String(form.querySelector('input[name="phone"]')?.value || '');
    const digits = phoneRaw.replace(/\D/g, '');
    const normalizedDigits = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
    if (normalizedDigits.length !== 10) {
      showError('Please enter a valid 10-digit US phone number so we can call you back.', {
        phone: 'Valid 10-digit US phone number required.',
      });
      return;
    }

    const tcpaBox = form.querySelector('input[name="tcpaConsent"]');
    if (tcpaBox && !tcpaBox.checked) {
      showError('Please check the consent box so our technician can call you back.', {
        tcpaConsent: 'Call-back consent is required.',
      });
      return;
    }

    const photosInput = form.querySelector('input[name="photos"]');
    if (photosInput && photosInput.files && photosInput.files.length > 3) {
      showError('Please attach at most 3 photos.', { photos: 'Maximum 3 photos allowed.' });
      return;
    }

    const fd = new FormData(form);
    if (tcpaBox) {
      fd.set('tcpaConsent', tcpaBox.checked ? 'true' : 'false');
    }

    const origLabel = submitBtn ? submitBtn.textContent : 'Submit Request';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending Request...';
    }

    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'X-CSRF-Token': window.__MSW_CSRF__ || '',
        },
        body: fd,
      });

      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Please check the form fields and try again.', data.fieldErrors || {});
        return;
      }

      trackAnalyticsEvent('form_submit', { purpose: data.purpose || 'unknown' });
      if (statusBox) {
        statusBox.className = 'alert alert-success';
        statusBox.innerHTML = '';
        const title = document.createElement('strong');
        title.textContent = `Confirmed (${data.requestId}): `;
        const body = document.createElement('span');
        body.textContent = data.message;
        statusBox.appendChild(title);
        statusBox.appendChild(body);
      }
      form.reset();
      estSummary?.classList.add('hidden');
      syncVisibleFields();
    } catch {
      showError('Network connection error. Please call us directly during call hours.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origLabel;
      }
    }
  });
}

// Wire Maintenance Plan "Request Plan" buttons to pre-fill The ONE Form
document.querySelectorAll('[data-request-plan]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const planName = btn.getAttribute('data-plan-name') || 'Maintenance Plan';
    const cadence = btn.getAttribute('data-plan-cadence') || '';
    window.dispatchEvent(
      new CustomEvent('msw:prefill-form', {
        detail: {
          purpose: 'Booking',
          serviceSlug: 'residential-cleaning',
          message: `Interested in the ${planName} (${cadence}). Please call me to review pricing for my roof.`,
          source: 'web_form',
        },
      })
    );
  });
});
