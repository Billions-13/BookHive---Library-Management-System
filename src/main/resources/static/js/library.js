/* Interactions shared by the server-rendered BookHive pages. */
(() => {
    'use strict';
    const toggle = document.getElementById('nav-toggle');
    if (toggle) {
        const nav = document.getElementById('primary-nav');
        document.documentElement.classList.add('nav-ready');
        toggle.hidden = false;
        toggle.addEventListener('click', () => {
            toggle.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
        });
        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            nav.querySelectorAll('details[open]').forEach((menu) => menu.removeAttribute('open'));
            if (nav.classList.contains('open')) {
                nav.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
                toggle.focus();
            }
        });
        nav.querySelectorAll('details').forEach((item) => item.addEventListener('toggle', () => {
            if (item.open) nav.querySelectorAll('details[open]').forEach((other) => {
                if (other !== item) other.removeAttribute('open');
            });
        }));
    }

    const filters = document.querySelector('[data-search]');
    if (filters) {
        const key = 'bookhive:search:' + location.pathname;
        const save = filters.querySelector('[data-save-search]');
        const saved = filters.querySelector('[data-saved-search]');
        function showSaved(params) {
            saved.href = location.pathname + '?' + new URLSearchParams(params);
            saved.hidden = false;
        }
        try {
            const prior = localStorage.getItem(key);
            if (prior) showSaved(prior);
            save.hidden = false;
            save.addEventListener('click', () => {
                const params = new URLSearchParams(new FormData(filters)).toString();
                try { localStorage.setItem(key, params); showSaved(params); save.textContent = 'Filters saved'; }
                catch { save.textContent = 'Storage unavailable'; }
            });
        } catch { /* Storage can be disabled. Server-side search continues to work. */ }

        const terms = Array.from(filters.querySelectorAll('input:not([type=hidden])'))
            .map(input => input.value.trim()).filter(value => value.length > 1);
        if (terms.length) {
            const escaped = terms.map(value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
            const pattern = new RegExp('(' + escaped.join('|') + ')', 'ig');
            document.querySelectorAll('.data-table td').forEach(cell => {
                if (cell.children.length) return;
                const parts = cell.textContent.split(pattern);
                if (parts.length < 2) return;
                cell.replaceChildren(...parts.map((part, i) => {
                    if (i % 2 === 0) return document.createTextNode(part);
                    const mark = document.createElement('mark');
                    mark.textContent = part;
                    return mark;
                }));
            });
        }
    }

    const pending = new WeakMap();
    let counter = 0;
    function inlineError(field) {
        if (!field.willValidate || field.type === 'hidden') return;
        let note = field.dataset.errorId && document.getElementById(field.dataset.errorId);
        if (field.validity.valid && !note) return;
        if (!note) {
            note = document.createElement('small');
            note.id = 'field-feedback-' + (++counter);
            note.className = 'field-error';
            (field.closest('.bh-password-field')
    || field.closest('label')
    || field).after(note);
            field.dataset.errorId = note.id;
            field.setAttribute('aria-describedby', ((field.getAttribute('aria-describedby') || '') + ' ' + note.id).trim());
        }
        note.textContent = field.validity.valid ? '' : field.validationMessage;
        field.setAttribute('aria-invalid', String(!field.validity.valid));
    }
    document.addEventListener('input', event => {
        const field = event.target;
        if (!field.form) return;
        clearTimeout(pending.get(field));
        pending.set(field, setTimeout(() => inlineError(field), 300));
    });
    document.addEventListener('invalid', event => {
        inlineError(event.target);
    }, true);
    const fileInput = document.querySelector('input[name=coverFile]');
    if (fileInput) {
        const preview = document.createElement('img');
        preview.alt = 'Selected cover preview';
        preview.width = 130;
        preview.hidden = true;
        fileInput.closest('label').after(preview);
        let objectUrl;
        fileInput.addEventListener('change', () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            const file = fileInput.files[0];
            preview.hidden = true;
            fileInput.setCustomValidity('');
            if (!file) return;
            if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2000000) {
                fileInput.setCustomValidity('Choose a PNG or JPEG image up to 2 MB.');
                fileInput.reportValidity();
                return;
            }
            objectUrl = URL.createObjectURL(file);
            preview.src = objectUrl;
            preview.hidden = false;
        });
    }

    const stock = document.querySelector('[data-live-stock]');
    if (stock) {
        let loading = false;
        async function refresh() {
            if (loading || document.hidden || !navigator.onLine) return;
            loading = true;
            try {
                const counts = await window.BookHive.fetchJson(stock.dataset.url);
                const available = counts.availableCopies > 0;
                stock.textContent = available ? counts.availableCopies + ' available' : 'Out of stock';
                document.querySelectorAll('[data-when]').forEach(form => {
                    form.hidden = (form.dataset.when === 'available') !== available;
                });
                stock.removeAttribute('title');
            } catch { stock.title = 'Showing the last known availability. Refresh to retry.'; }
            finally { loading = false; }
        }
        window.setInterval(refresh, 20000);
        document.addEventListener('visibilitychange', refresh);
        window.addEventListener('online', refresh);
    }

    const print = document.querySelector('[data-print-labels]');
    if (print) {
        print.hidden = false;
        print.addEventListener('click', () => {
            const nodes = document.querySelectorAll('svg[data-barcode]');
            if (!nodes.length) { window.alert('This title has no active labels to print.'); return; }
            nodes.forEach(svg => window.JsBarcode(svg, svg.dataset.barcode, { format: 'CODE128', height: 40, width: 1.5 }));
            document.body.classList.add('print-labels');
            window.print();
        });
        window.addEventListener('afterprint', () => document.body.classList.remove('print-labels'));
    }
})();
