/*
 * BookHive – shared JavaScript (vanilla ES6, no build step). Member 3.
 *
 * Works with any page markup; include it once per page:
 *   <script th:src="@{/js/app.js}" defer></script>
 *
 * - English messages for the browser's form validation (required, email, min/max...)
 * - Confirmation before destructive or binding POST actions, recognised by the form's URL
 *   (archive, discard, cancel, return, toggle, resolve, borrow, reserve, issue a loan)
 *   or a data-confirm="..." attribute
 * - Submit buttons are disabled while a POST form is being sent (no double submit)
 * - Search forms keep the chosen sort / page size / filters and re-run when sort or size changes
 * - Tables with 5+ rows get a quick filter box (Vietnamese accents are ignored)
 * - Book form: live preview of the cover image URL
 * - Category form: the slug is filled in from the Vietnamese name
 * - CSV import: extension, size, required columns and row count are checked before upload
 * - Password fields get a "Show password / Hide password" button
 * - Keyboard: "/" jumps to the page's search box, Esc clears the table quick filter
 * - A banner warns when the network connection drops; forms are not sent while offline
 * - window.BookHive.fetchJson(): fetch() with the CSRF token and English error messages
 */
(() => {
    'use strict';

    /* ---------- Form validation messages ---------- */

    function messageFor(field) {
        const v = field.validity;
        if (v.valueMissing) {
            if (field.type === 'file') return 'Please choose a file.';
            if (field.tagName === 'SELECT') return 'Please select an option.';
            return 'Please fill in this field.';
        }
        if (v.typeMismatch) {
            if (field.type === 'email') return 'Invalid email address (e.g. name@hcmiu.edu.vn).';
            if (field.type === 'url') return 'The URL must start with http:// or https://';
            return 'Invalid value.';
        }
        if (v.tooShort) return `Enter at least ${field.minLength} characters.`;
        if (v.tooLong) return `Enter no more than ${field.maxLength} characters.`;
        if (v.rangeUnderflow) return `The minimum value is ${field.min}.`;
        if (v.rangeOverflow) return `The maximum value is ${field.max}.`;
        if (v.badInput || v.stepMismatch) return 'Please enter a valid number.';
        if (v.patternMismatch) return field.dataset.patternMessage || 'Invalid format.';
        return '';
    }

    /** data-match="otherId": e.g. password confirmation. */
    function checkMatch(field) {
        if (!field.dataset || !field.dataset.match) return;
        const other = document.getElementById(field.dataset.match);
        const mismatch = other && field.value && field.value !== other.value;
        field.setCustomValidity(mismatch ? 'Passwords do not match.' : '');
    }

    // "invalid" does not bubble, so listen in the capture phase.
    document.addEventListener('invalid', (event) => {
        const field = event.target;
        if (!field.validity.customError) field.setCustomValidity(messageFor(field));
        field.classList.add('is-invalid');
    }, true);

    const clearError = (event) => {
        const field = event.target;
        if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement
            || field instanceof HTMLTextAreaElement)) return;
        field.setCustomValidity('');
        checkMatch(field);
        document.querySelectorAll(`[data-match="${field.id}"]`).forEach(checkMatch);
        if (field.checkValidity()) field.classList.remove('is-invalid');
    };
    document.addEventListener('input', clearError);
    document.addEventListener('change', clearError);

    /* ---------- Confirmation before destructive actions ---------- */

    const CONFIRM_BY_URL = [
        [/\/archive$/, 'Archive this item?'],
        [/\/discard$/, 'Discard this entire book batch? This cannot be undone.'],
        [/\/cancel$/, 'Cancel this reservation? You will lose your place in the queue.'],
        [/\/return$/, 'Confirm book return? Late fines are calculated automatically.'],
        [/\/toggle$/, 'Change the lock or unlock status of this account?'],
        [/\/resolve$/, 'Update this fine? This cannot be undone.'],
        // Actions that create a loan or take a place in the reservation queue.
        [/^\/my\/borrow\/\d+$/, 'Borrow this book? Collect it at the desk and return it on time.'],
        [/^\/my\/reservations\/\d+$/, 'Reserve this book? When a copy is returned, the library will hold it for two days.'],
        [/^\/librarian\/loans$/, 'Issue a loan for the selected reader?'],
    ];

    function confirmMessage(form) {
        if (form.dataset.confirm) return form.dataset.confirm;
        if ((form.method || '').toLowerCase() !== 'post') return null;
        const path = new URL(form.action, window.location.href).pathname;
        // Copy status: only losing or discarding a copy needs a second thought.
        if (/\/copies\/\d+\/status$/.test(path)) {
            const status = form.elements.namedItem('status');
            return status && ['LOST', 'DISCARDED'].includes(status.value)
                ? 'Mark this copy as lost or discarded?' : null;
        }
        const rule = CONFIRM_BY_URL.find(([pattern]) => pattern.test(path));
        return rule ? rule[1] : null;
    }

    /* ---------- Submit: confirm, then lock the buttons ---------- */

    function lockButtons(form) {
        form.querySelectorAll('button[type=submit], button:not([type]), input[type=submit]').forEach((button) => {
            button.dataset.originalText = button.textContent;
            // Disable after the browser has collected the form data (a disabled button is not submitted).
            setTimeout(() => {
                button.disabled = true;
                if (button.tagName === 'BUTTON') button.textContent = 'Processing...';
            }, 0);
        });
    }

    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        // Offline: keep the user on the page with what they typed instead of a browser error page.
        if (navigator.onLine === false) {
            event.preventDefault();
            window.alert('No network connection. Check your connection and submit again. Your input is preserved.');
            return;
        }
        if (event.defaultPrevented) return;
        if (form.dataset.sending) { event.preventDefault(); return; }
        const message = confirmMessage(form);
        if (message && !window.confirm(message)) {
            event.preventDefault();
            return;
        }
        if ((form.method || '').toLowerCase() === 'post') {
            form.dataset.sending = 'true';
            lockButtons(form);
        }
    });

    // Coming back with the browser's Back button must not leave buttons disabled.
    window.addEventListener('pageshow', (event) => {
        if (!event.persisted) return;
        document.querySelectorAll('form[data-sending]').forEach(form => delete form.dataset.sending);
        document.querySelectorAll('button[data-original-text]').forEach((button) => {
            button.disabled = false;
            button.textContent = button.dataset.originalText;
        });
    });

    /* ---------- fetch() helper for pages that call the JSON API ---------- */

    function csrf() {
        const token = document.querySelector('meta[name="_csrf"]')?.content
            || document.querySelector('input[name="_csrf"]')?.value;
        const header = document.querySelector('meta[name="_csrf_header"]')?.content || 'X-CSRF-TOKEN';
        return token ? { [header]: token } : {};
    }

    async function fetchJson(url, options = {}) {
        const method = (options.method || 'GET').toUpperCase();
        const headers = { Accept: 'application/json', ...(method === 'GET' ? {} : csrf()), ...(options.headers || {}) };
        let response;
        try {
            response = await fetch(url, { credentials: 'same-origin', ...options, headers });
        } catch (networkError) {
            throw new Error('Unable to reach the server. Check your connection and try again.');
        }
        if (response.redirected && new URL(response.url).pathname === '/login') {
            throw new Error('Your session has expired. Please sign in again.');
        }
        if (response.status === 401 || response.status === 403) {
            throw new Error('You do not have permission to view this data.');
        }
        if (!response.ok) throw new Error(`Server error ${response.status}. Please try again later.`);
        if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
            throw new Error('The server returned an invalid data format.');
        }
        return response.json();
    }

    /* ---------- Search forms: keep the chosen options, apply sort / size at once ---------- */

    /** Runs a page feature once the DOM is ready; one broken feature must not stop the others. */
    const onReady = (fn) => {
        const run = () => {
            try {
                fn();
            } catch (error) {
                console.error(`[BookHive] ${fn.name || 'feature'} failed:`, error);
            }
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
        else run();
    };

    // Changing one of these only changes how results are shown, so search again immediately.
    const DISPLAY_FIELDS = ['sort', 'direction', 'thenBy', 'size'];

    function initSearchForms() {
        const params = new URLSearchParams(window.location.search);
        document.querySelectorAll('form').forEach((form) => {
            if ((form.getAttribute('method') || 'get').toLowerCase() !== 'get') return;
            form.querySelectorAll('select[name]').forEach((select) => {
                // The list pages render these selects without a selected option, so after a search
                // they jump back to the first value. Show the value that is actually in use.
                const value = params.get(select.name);
                if (value !== null && Array.from(select.options).some((o) => o.value === value)) {
                    select.value = value;
                }
                if (DISPLAY_FIELDS.includes(select.name)) {
                    select.addEventListener('change', () => (form.requestSubmit ? form.requestSubmit() : form.submit()));
                }
            });
        });
    }

    onReady(initSearchForms);

    /* ---------- Tables: quick filter on the rows already on the page ---------- */

    /** Lower-case and drop Vietnamese accents, so "nguyen" matches "Nguyễn". */
    const fold = (text) => (text || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd').replace(/Đ/g, 'D')
        .toLowerCase();

    const MIN_ROWS_FOR_FILTER = 5;

    /** Rows with data cells; header rows may sit in <tbody> when a table has no <thead>. */
    function dataRows(table) {
        return Array.from(table.rows).filter((row) => row.parentElement.tagName !== 'THEAD'
            && Array.from(row.cells).some((cell) => cell.tagName === 'TD'));
    }

    function initTableFilters() {
        document.querySelectorAll('table').forEach((table, index) => {
            const rows = dataRows(table);
            if (rows.length < MIN_ROWS_FOR_FILTER || 'noFilter' in table.dataset) return;

            const id = `bh-table-filter-${index + 1}`;
            const box = document.createElement('div');
            box.className = 'bh-table-filter mb-2';
            box.innerHTML = `<label for="${id}" class="form-label small mb-1">Quick table filter</label>`
                + `<input id="${id}" type="search" class="form-control form-control-sm"`
                + ' placeholder="Search name, code or status (accents optional)">'
                + '<div class="small text-muted mt-1" aria-live="polite"></div>';
            table.before(box);

            const input = box.querySelector('input');
            const summary = box.querySelector('div');
            input.addEventListener('input', () => {
                const query = fold(input.value.trim());
                let shown = 0;
                rows.forEach((row) => {
                    const match = !query || fold(row.textContent).includes(query);
                    row.hidden = !match;
                    if (match) shown += 1;
                });
                summary.textContent = query ? `Showing ${shown}/${rows.length} rows` : '';
            });
        });
    }

    onReady(initTableFilters);

    /* ---------- Book form: preview the cover image from its URL ---------- */

    function initCoverPreview() {
        const input = document.querySelector('input[name="coverUrl"]');
        if (!input) return;

        const box = document.createElement('div');
        box.className = 'bh-cover-preview mt-2';
        const img = document.createElement('img');
        img.alt = 'Cover image preview';
        img.referrerPolicy = 'no-referrer';
        img.hidden = true;
        Object.assign(img.style, { maxWidth: '160px', maxHeight: '240px', objectFit: 'cover', borderRadius: '8px' });
        const note = document.createElement('div');
        note.className = 'small text-muted';
        note.setAttribute('aria-live', 'polite');
        box.append(img, note);
        (input.closest('p, .mb-3, div') || input).after(box);

        const show = () => {
            const url = input.value.trim();
            if (!url) {
                img.hidden = true;
                img.removeAttribute('src');
                note.textContent = '';
            } else if (!/^https?:\/\/\S+$/i.test(url)) {
                img.hidden = true;
                note.textContent = 'The image URL must start with http:// or https://';
            } else if (img.getAttribute('src') !== url) {
                note.textContent = 'Loading image...';
                img.src = url;
            }
        };
        img.addEventListener('load', () => {
            img.hidden = false;
            note.textContent = '';
        });
        img.addEventListener('error', () => {
            if (!img.getAttribute('src')) return;
            img.hidden = true;
            note.textContent = 'Unable to load the image from this URL.';
        });

        let timer;
        input.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(show, 400);
        });
        show(); // edit form: the book may already have a cover
    }

    onReady(initCoverPreview);

    /* ---------- Category form: build the slug from the Vietnamese name ---------- */

    const slugify = (text) => fold(text)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);

    function initSlugFields() {
        document.querySelectorAll('form').forEach((form) => {
            // Only the create/edit form; the category list also has a GET filter with name and slug.
            if ((form.getAttribute('method') || 'get').toLowerCase() !== 'post') return;
            const name = form.querySelector('input[name="name"]');
            const slug = form.querySelector('input[name="slug"]');
            if (!name || !slug) return;

            if (!slug.pattern) {
                slug.pattern = '[a-z0-9]+(-[a-z0-9]+)*';
                slug.dataset.patternMessage = 'Use lowercase ASCII letters, numbers and hyphens only (e.g. computer-science).';
            }
            // Follow the name until the librarian types a slug of their own.
            let auto = !slug.value || slug.value === slugify(name.value);
            slug.addEventListener('input', () => {
                auto = slug.value === '' || slug.value === slugify(name.value);
            });
            name.addEventListener('input', () => {
                if (auto) slug.value = slugify(name.value);
            });
        });
    }

    onReady(initSlugFields);

    /* ---------- CSV import: check the file before uploading it ---------- */

    // Same rules as CatalogCsvService on the server.
    const CSV_COLUMNS = ['isbn', 'title', 'publisher', 'publication_year', 'language'];
    const CSV_MAX_BYTES = 2000000;
    const CSV_MAX_ROWS = 1000;

    /** Blob.text() with a FileReader fallback for older browsers. */
    const readText = (file) => (typeof file.text === 'function'
        ? file.text()
        : new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file, 'UTF-8');
        }));

    const formatBytes = (bytes) => (bytes >= 1024 * 1024
        ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`);

    /** Returns { problem, rows }; problem is '' when the file looks importable. */
    async function checkCsv(file) {
        if (!/\.csv$/i.test(file.name)) return { problem: 'Only .csv files are accepted.', rows: 0 };
        if (file.size === 0) return { problem: 'The file is empty.', rows: 0 };
        if (file.size > CSV_MAX_BYTES) {
            return { problem: `File too large (${formatBytes(file.size)}); maximum 2 MB.`, rows: 0 };
        }
        const text = (await readText(file)).replace(/^\uFEFF/, '');
        // A record may span physical lines when a field is quoted (RFC 4180).
        const records = [];
        let quoted = false, start = 0;
        for (let i = 0; i < text.length; i++) {
            if (text[i] === '"') {
                if (quoted && text[i + 1] === '"') i++;
                else quoted = !quoted;
            } else if (!quoted && text[i] === '\n') {
                const record = text.slice(start, i).trim();
                if (record) records.push(record);
                start = i + 1;
            }
        }
        if (quoted) return { problem: 'A quoted CSV field is not closed.', rows: 0 };
        if (text.slice(start).trim()) records.push(text.slice(start).trim());
        const header = (records[0] || '').split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());
        const missing = CSV_COLUMNS.filter(column => !header.includes(column));
        const rows = Math.max(0, records.length - 1);
        if (missing.length) return { problem: `Missing columns: ${missing.join(', ')}.`, rows };
        if (rows === 0) return { problem: 'The file contains only headers, with no books.', rows };
        if (rows > CSV_MAX_ROWS) return { problem: `The file contains ${rows} rows; maximum ${CSV_MAX_ROWS} rows.`, rows };
        return { problem: '', rows };
    }

    function initCsvImport() {
        const input = document.querySelector('form[action$="/catalog/import"] input[type="file"]');
        if (!input) return;
        const info = document.createElement('div');
        info.className = 'small mt-1';
        info.setAttribute('aria-live', 'polite');
        (input.closest('p, label, .mb-3, div') || input).after(info);

        input.addEventListener('change', async () => {
            input.setCustomValidity('');
            const file = input.files[0];
            if (!file) {
                info.textContent = '';
                return;
            }
            info.textContent = 'Checking file...';
            let problem;
            let rows = 0;
            try {
                ({ problem, rows } = await checkCsv(file));
            } catch (error) {
                problem = 'Unable to read the file. Please select it again.';
            }
            input.setCustomValidity(problem);
            info.className = `small mt-1 ${problem ? 'text-danger' : 'text-success'}`;
            info.textContent = problem
                ? problem
                : `${file.name} (${formatBytes(file.size)}): approximately ${rows} book titles, all required columns present.`;
            if (problem && input.reportValidity) input.reportValidity();
        });
    }

    onReady(initCsvImport);

    /* ---------- Password fields: show / hide what was typed ---------- */

    function initPasswordToggles() {
    const eye = `
        <svg width="21" height="21" viewBox="0 0 24 24"
             fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round"
             stroke-linejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7
                     -3.5 7-10 7-10-7-10-7z"/>
            <circle cx="12" cy="12" r="3"/>
        </svg>`;

    const eyeOff = `
        <svg width="21" height="21" viewBox="0 0 24 24"
             fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round"
             stroke-linejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7
                     -3.5 7-10 7-10-7-10-7z"/>
            <circle cx="12" cy="12" r="3"/>
            <path d="M3 3l18 18"/>
        </svg>`;

    document.querySelectorAll('input[type="password"]').forEach((input) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'bh-password-toggle';

        if (input.id) {
            button.setAttribute('aria-controls', input.id);
        }

     const wrapper = document.createElement('div');
wrapper.className = 'bh-password-field';

const label = input.closest('label');

if (label) {
    if (!input.id) {
        input.id = 'bh-password-' + input.name;
    }

    label.htmlFor = input.id;
    label.after(wrapper);
} else {
    input.before(wrapper);
}

wrapper.append(input, button);

        const show = (visible) => {
            input.type = visible ? 'text' : 'password';
            button.innerHTML = visible ? eyeOff : eye;

            const description = visible
                ? 'Hide password'
                : 'Show password';

            button.title = description;
            button.setAttribute('aria-label', description);
        };

        button.addEventListener('click', () => {
            show(input.type === 'password');
        });

        if (input.form) {
            input.form.addEventListener('submit', () => show(false));
        }

        show(false);
    });
}

    onReady(initPasswordToggles);

    /* ---------- Keyboard: "/" jumps to the search box ---------- */

    const isTyping = (element) => element instanceof HTMLElement
        && (element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName));

    /** The first text field of a GET (search) form; on pages without one, the table quick filter. */
    function searchBox() {
        const textFields = 'input:not([type]), input[type="text"], input[type="search"]';
        for (const form of document.querySelectorAll('form')) {
            if ((form.getAttribute('method') || 'get').toLowerCase() !== 'get') continue;
            const field = Array.from(form.querySelectorAll(textFields)).find((f) => !f.disabled && !f.closest('[hidden]'));
            if (field) return field;
        }
        return document.querySelector('.bh-table-filter input');
    }

    function initSearchShortcut() {
        const box = searchBox();
        if (box) {
            box.setAttribute('aria-keyshortcuts', '/');
            if (!box.title) box.title = 'Shortcut: /';
        }

        document.addEventListener('keydown', (event) => {
            const target = event.target;
            // Esc empties the quick filter and shows every row again.
            if (event.key === 'Escape' && target instanceof HTMLInputElement
                && target.closest('.bh-table-filter') && target.value) {
                target.value = '';
                target.dispatchEvent(new Event('input', { bubbles: true }));
                return;
            }
            if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
            if (isTyping(document.activeElement)) return; // the user is typing a "/" into a field
            const field = searchBox();
            if (!field) return;
            event.preventDefault();
            field.focus();
            if (typeof field.select === 'function') field.select();
        });
    }

    onReady(initSearchShortcut);

    /* ---------- Network: warn when the connection drops ---------- */

    function initOfflineNotice() {
        const banner = document.createElement('div');
        banner.className = 'bh-offline alert alert-warning text-center rounded-0 mb-0';
        banner.setAttribute('role', 'status');
        banner.textContent = 'You are offline. Forms cannot be submitted until the connection is restored.';
        Object.assign(banner.style, { position: 'fixed', top: '0', left: '0', right: '0', zIndex: '2000' });
        document.body.prepend(banner);

        const update = () => {
            banner.hidden = navigator.onLine !== false;
        };
        window.addEventListener('offline', update);
        window.addEventListener('online', update);
        update();
    }

    onReady(initOfflineNotice);

    window.BookHive = { fetchJson };
})();


/* Falling leaves background */

document.addEventListener("DOMContentLoaded", () => {
    const background = document.createElement("div");
    background.className = "leaf-background";
    background.setAttribute("aria-hidden", "true");

    const icons = ["🍃", "🌿", "🍃"];

    for (let i = 0; i < 20; i++) {
        const leaf = document.createElement("span");

        leaf.className = "falling-leaf";
        leaf.textContent = icons[i % icons.length];

        leaf.style.left = Math.random() * 100 + "%";
        leaf.style.fontSize = (15 + Math.random() * 15) + "px";
        leaf.style.animationDuration = (10 + Math.random() * 12) + "s";
        leaf.style.animationDelay = -(Math.random() * 20) + "s";

        background.appendChild(leaf);
    }

    document.body.prepend(background);
});
