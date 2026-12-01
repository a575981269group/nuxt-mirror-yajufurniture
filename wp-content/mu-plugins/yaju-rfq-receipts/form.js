(function () {
  'use strict';

  if (!window.crypto || typeof window.crypto.randomUUID !== 'function' ||
      typeof window.fetch !== 'function' || typeof window.FormData !== 'function' ||
      typeof window.AbortController !== 'function') return;

  const reported = new Set();
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const signedReceipt = /^\d{10}\.[a-f0-9]{24}\.[a-f0-9]{32}$/;

  function acknowledged(data, honeypot) {
    if (!data || typeof data.receipt !== 'string' || typeof data.first !== 'boolean') return false;
    return signedReceipt.test(data.receipt) ||
      (data.receipt === '' && !data.first && Boolean(honeypot) && honeypot !== '0');
  }

  function reportLead(receipt) {
    if (!receipt || reported.has(receipt) || typeof window.gtag !== 'function') return;
    reported.add(receipt);
    try {
      window.gtag('event', 'generate_lead', {
        event_category: 'RFQ', event_label: document.title, value: 1,
      });
    } catch (error) {
      // Analytics runs independently of the saved inquiry.
    }
  }

  function enhance(form) {
    const notice = form.querySelector('[data-yj-status]');
    const button = form.querySelector('.yj-submit');
    const id = form.elements.namedItem('yj_request_id');
    const nonce = form.elements.namedItem('_yj_nonce');
    // WordPress's hidden input named "action" shadows the form.action property.
    const endpoint = new URL(form.getAttribute('action'), document.baseURI);
    if (!notice || !button || !id || !nonce || form.method !== 'post' ||
        endpoint.origin !== window.location.origin) return;

    let active = null;
    let confirmed = !notice.hidden && notice.classList.contains('yj-ok');
    let interrupted = false;
    const fields = 'textarea, select, input:not([type=hidden])';
    if (confirmed) button.disabled = true;

    // This tab keeps only the opaque key. Campaign parameters and submitted fields stay out of storage.
    const page = new URL(window.location.href);
    const scope = 'yaju.rfq.pending:' + JSON.stringify([page.pathname, form.id, form.lang, page.searchParams.get('product')]);
    const nullHistoryKey = scope + ':originally-null';
    const navigation = performance.getEntriesByType('navigation')[0];
    let canRestore = !confirmed && (notice.classList.contains('yj-bad') ||
      (navigation && (navigation.type === 'reload' || navigation.type === 'back_forward')));
    let attempt = '';
    let storage = null;
    try {
      storage = window.sessionStorage;
      const saved = storage.getItem(scope);
      if (!confirmed && uuid.test(saved)) attempt = saved;
    } catch (error) {}

    function historyKey(state) {
      if (state === null) return nullHistoryKey;
      if (Object.prototype.toString.call(state) !== '[object Object]') return '';
      return Object.prototype.hasOwnProperty.call(state, nullHistoryKey) ? nullHistoryKey : scope;
    }

    if (!confirmed && !attempt) {
      try {
        const state = history.state;
        const key = historyKey(state);
        if (state && key && uuid.test(state[key])) attempt = state[key];
      } catch (error) {}
    }

    function retainAttempt() {
      try {
        if (storage) {
          storage.setItem(scope, attempt);
          if (storage.getItem(scope) === attempt) return true;
        }
      } catch (error) {}
      try {
        const state = history.state;
        const key = historyKey(state);
        if (!key || (state && key in state && !uuid.test(state[key]))) return false;
        if (state && state[key] === attempt) return true;
        history.replaceState({ ...state, [key]: attempt }, '');
        return Boolean(history.state && history.state[key] === attempt);
      } catch (error) {
        return false;
      }
    }

    function show(text, state, focus = true) {
      notice.classList.toggle('yj-ok', state === 'success');
      notice.classList.toggle('yj-bad', state === 'error');
      notice.hidden = false;
      notice.textContent = text;
      if (focus) notice.focus();
    }

    function newAttempt() {
      try {
        if (storage && storage.getItem(scope) === attempt) storage.removeItem(scope);
      } catch (error) {}
      try {
        const state = history.state;
        const key = historyKey(state);
        if (state && key && state[key] === attempt) {
          const next = { ...state };
          delete next[key];
          history.replaceState(key === nullHistoryKey && !Object.keys(next).length ? null : next, '');
        }
      } catch (error) {}
      attempt = '';
      canRestore = false;
      id.value = '';
    }

    function finish(request) {
      window.clearTimeout(request.timer);
      active = null;
      button.disabled = confirmed;
      button.removeAttribute('aria-busy');
    }

    function interrupt(focus) {
      if (!active) return;
      active.controller.abort();
      finish(active);
      show(notice.dataset.retry, 'error', focus);
    }

    function edit(event) {
      if (!confirmed || active || !event.target.matches(fields)) return;
      confirmed = false;
      newAttempt();
      button.disabled = false;
      notice.hidden = true;
    }

    form.addEventListener('input', edit);
    form.addEventListener('change', edit);

    // Window receives the bubbling submit after the site's attribution fields have been filled.
    window.addEventListener('submit', async function (event) {
      if (event.target !== form || event.defaultPrevented) return;
      if (active || confirmed) {
        event.preventDefault();
        return;
      }
      if (!attempt && canRestore && uuid.test(id.value)) attempt = id.value;
      const previous = attempt;
      if (!attempt) {
        try {
          attempt = window.crypto.randomUUID();
        } catch (error) {
          return; // The native POST remains available if secure randomness is blocked.
        }
      }
      if (!retainAttempt()) {
        // The native handler can deduplicate its original POST using the form nonce and body.
        id.value = previous;
        attempt = previous;
        return;
      }
      event.preventDefault();
      id.value = attempt;
      const request = { controller: new AbortController() };
      active = request;
      request.timer = window.setTimeout(() => interrupt(true), 20000);
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      show(notice.dataset.pending, 'pending');
      try {
        const body = new FormData(form);
        body.set('yj_inline', '1');
        const response = await window.fetch(endpoint.href, {
          method: 'POST', body: body, mode: 'same-origin', credentials: 'same-origin',
          headers: { Accept: 'application/json' }, redirect: 'error', cache: 'no-store',
          signal: request.controller.signal,
        });
        const result = await response.json();
        if (active !== request) return;
        const data = result && result.data;
        if (data && result.success === false) {
          if (typeof data.nonce === 'string' && data.nonce) nonce.value = data.nonce;
          const message = typeof data.message === 'string' && data.message.trim();
          if (response.status === 409 && data.code === 'receipt_conflict' && message) newAttempt();
          show(message || notice.dataset.retry, 'error');
        } else if (response.ok && result && result.success === true &&
            acknowledged(data, body.get('yj_company_fax'))) {
          // Only the values in the completed POST were acknowledged.
          confirmed = Array.from(form.querySelectorAll(fields)).every(field =>
            !field.name || field.disabled || body.get(field.name) === field.value
          );
          newAttempt();
          show(confirmed ? notice.dataset.success : notice.dataset.changed, 'success');
          if (data.first) {
            reportLead(data.receipt);
          }
        } else {
          show(notice.dataset.retry, 'error');
        }
      } catch (error) {
        if (active === request) show(notice.dataset.retry, 'error');
      } finally {
        if (active === request) finish(request);
      }
    });

    window.addEventListener('pagehide', function () {
      if (active) {
        interrupted = true;
        interrupt(false);
      }
    });
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;
      button.disabled = confirmed;
      if (interrupted) {
        interrupted = false;
        notice.focus();
      }
    });
  }

  function start() {
    document.querySelectorAll('form.yj-rfq[data-yj-receipt]').forEach(enhance);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
