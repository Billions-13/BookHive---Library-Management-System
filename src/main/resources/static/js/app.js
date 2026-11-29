/*
 * BookHive – shared JavaScript (vanilla ES6, no build step). Member 3.
 *
 * Works with any page markup; include it once per page:
 *   <script th:src="@{/js/app.js}" defer></script>
 *
 * - Vietnamese messages for the browser's form validation (required, email, min/max...)
 * - Confirmation before destructive or binding POST actions, recognised by the form's URL
 *   (archive, discard, cancel, return, toggle, resolve, borrow, reserve, issue a loan)
 *   or a data-confirm="..." attribute
 * - Submit buttons are disabled while a POST form is being sent (no double submit)
 * - Search forms keep the chosen sort / page size / filters and re-run when sort or size changes
 * - Tables with 5+ rows get a quick filter box (Vietnamese accents are ignored)
 * - Book form: live preview of the cover image URL
 * - Category form: the slug is filled in from the Vietnamese name
 * - CSV import: extension, size, required columns and row count are checked before upload
 * - Password fields get a "Hiện mật khẩu / Ẩn mật khẩu" button
 * - Keyboard: "/" jumps to the page's search box, Esc clears the table quick filter
 * - A banner warns when the network connection drops; forms are not sent while offline
 * - window.BookHive.fetchJson(): fetch() with the CSRF token and Vietnamese error messages
 */
(() => {
    'use strict';

    /* ---------- Form validation messages ---------- */

    function messageFor(field) {
        const v = field.validity;
        if (v.valueMissing) {
            if (field.type === 'file') return 'Vui lòng chọn file.';
            if (field.tagName === 'SELECT') return 'Vui lòng chọn một mục.';
            return 'Vui lòng nhập thông tin này.';
        }
        if (v.typeMismatch) {
            if (field.type === 'email') return 'Email không hợp lệ (ví dụ: ten@hcmiu.edu.vn).';
            if (field.type === 'url') return 'Đường dẫn phải bắt đầu bằng http:// hoặc https://';
            return 'Giá trị không hợp lệ.';
        }
        if (v.tooShort) return `Cần ít nhất ${field.minLength} ký tự.`;
        if (v.tooLong) return `Tối đa ${field.maxLength} ký tự.`;
        if (v.rangeUnderflow) return `Giá trị nhỏ nhất là ${field.min}.`;
        if (v.rangeOverflow) return `Giá trị lớn nhất là ${field.max}.`;
        if (v.badInput || v.stepMismatch) return 'Vui lòng nhập một số hợp lệ.';
        if (v.patternMismatch) return field.dataset.patternMessage || 'Sai định dạng.';
        return '';
    }

    /** data-match="otherId": e.g. password confirmation. */
    function checkMatch(field) {
        if (!field.dataset || !field.dataset.match) return;
        const other = document.getElementById(field.dataset.match);
        const mismatch = other && field.value && field.value !== other.value;
        field.setCustomValidity(mismatch ? 'Mật khẩu nhập lại không khớp.' : '');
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
        [/\/archive$/, 'Ẩn mục này khỏi danh sách (xoá mềm)?'],
        [/\/discard$/, 'Thanh lý toàn bộ lô sách này? Không thể hoàn tác.'],
        [/\/cancel$/, 'Huỷ lượt đặt trước này? Bạn sẽ mất vị trí trong hàng đợi.'],
        [/\/return$/, 'Xác nhận đã nhận trả sách? Nếu trả trễ, tiền phạt được tính tự động.'],
        [/\/toggle$/, 'Đổi trạng thái khoá / mở khoá của tài khoản này?'],
        [/\/resolve$/, 'Cập nhật khoản phạt này? Không thể hoàn tác.'],
        // Actions that create a loan or take a place in the reservation queue.
        [/^\/my\/borrow\/\d+$/, 'Mượn cuốn sách này? Vui lòng nhận sách tại quầy và trả đúng hạn.'],
        [/^\/my\/reservations\/\d+$/, 'Đặt trước cuốn sách này? Khi có sách trả về, thư viện giữ sách cho bạn 2 ngày.'],
        [/^\/librarian\/loans$/, 'Lập phiếu mượn cho bạn đọc đã chọn?'],
    ];

    function confirmMessage(form) {
        if (form.dataset.confirm) return form.dataset.confirm;
        if ((form.method || '').toLowerCase() !== 'post') return null;
        const path = new URL(form.action, window.location.href).pathname;
        // Copy status: only losing or discarding a copy needs a second thought.
        if (/\/copies\/\d+\/status$/.test(path)) {
            const status = form.elements.namedItem('status');
            return status && ['LOST', 'DISCARDED'].includes(status.value)
                ? 'Đánh dấu cuốn sách này là bị mất / đã thanh lý?' : null;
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
                if (button.tagName === 'BUTTON') button.textContent = 'Đang xử lý...';
            }, 0);
        });
    }

    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        // Offline: keep the user on the page with what they typed instead of a browser error page.
        if (navigator.onLine === false) {
            event.preventDefault();
            window.alert('Không có kết nối mạng. Kiểm tra mạng rồi bấm gửi lại, dữ liệu bạn nhập vẫn còn.');
            return;
        }
        const message = confirmMessage(form);
        if (message && !window.confirm(message)) {
            event.preventDefault();
            return;
        }
        if ((form.method || '').toLowerCase() === 'post') lockButtons(form);
    });

    // Coming back with the browser's Back button must not leave buttons disabled.
    window.addEventListener('pageshow', (event) => {
        if (!event.persisted) return;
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
            throw new Error('Không kết nối được máy chủ. Kiểm tra mạng và thử lại.');
        }
        if (response.redirected && new URL(response.url).pathname === '/login') {
            throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        }
        if (response.status === 401 || response.status === 403) {
            throw new Error('Bạn không có quyền xem dữ liệu này.');
        }
        if (!response.ok) throw new Error(`Máy chủ báo lỗi ${response.status}. Vui lòng thử lại sau.`);
        if (!(response.headers.get('Content-Type') || '').includes('application/json')) {
            throw new Error('Dữ liệu trả về không đúng định dạng.');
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
    const DISPLAY_FIELDS = ['sort', 'direction', 'size'];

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
            box.innerHTML = `<label for="${id}" class="form-label small mb-1">Lọc nhanh trong bảng</label>`
                + `<input id="${id}" type="search" class="form-control form-control-sm"`
                + ' placeholder="Gõ tên, mã, trạng thái... (không cần dấu)">'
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
                summary.textContent = query ? `Đang hiện ${shown}/${rows.length} dòng` : '';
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
        img.alt = 'Xem trước ảnh bìa';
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
                note.textContent = 'Link ảnh phải bắt đầu bằng http:// hoặc https://';
            } else if (img.getAttribute('src') !== url) {
                note.textContent = 'Đang tải ảnh...';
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
            note.textContent = 'Không tải được ảnh từ link này.';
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
                slug.dataset.patternMessage = 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang (vd: cong-nghe-thong-tin).';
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
        if (!/\.csv$/i.test(file.name)) return { problem: 'Chỉ nhận file có đuôi .csv.', rows: 0 };
        if (file.size === 0) return { problem: 'File đang rỗng.', rows: 0 };
        if (file.size > CSV_MAX_BYTES) {
            return { problem: `File quá lớn (${formatBytes(file.size)}), tối đa 2 MB.`, rows: 0 };
        }
        const text = (await readText(file)).replace(/^\uFEFF/, '');
        const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
        const header = (lines[0] || '').split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
        const missing = CSV_COLUMNS.filter((column) => !header.includes(column));
        const rows = Math.max(0, lines.length - 1);
        if (missing.length) return { problem: `Thiếu cột: ${missing.join(', ')}.`, rows };
        if (rows === 0) return { problem: 'File chỉ có dòng tiêu đề, chưa có sách nào.', rows };
        if (rows > CSV_MAX_ROWS) return { problem: `File có ${rows} dòng, tối đa ${CSV_MAX_ROWS} dòng.`, rows };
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
            info.textContent = 'Đang kiểm tra file...';
            let problem;
            let rows = 0;
            try {
                ({ problem, rows } = await checkCsv(file));
            } catch (error) {
                problem = 'Không đọc được file. Hãy chọn lại file.';
            }
            input.setCustomValidity(problem);
            info.className = `small mt-1 ${problem ? 'text-danger' : 'text-success'}`;
            info.textContent = problem
                ? problem
                : `${file.name} (${formatBytes(file.size)}): khoảng ${rows} đầu sách, đủ các cột bắt buộc.`;
            if (problem && input.reportValidity) input.reportValidity();
        });
    }

    onReady(initCsvImport);

    /* ---------- Password fields: show / hide what was typed ---------- */

    function initPasswordToggles() {
        document.querySelectorAll('input[type="password"]').forEach((input) => {
            const button = document.createElement('button');
            button.type = 'button'; // must never submit the form
            button.className = 'bh-password-toggle btn btn-link btn-sm p-0 ms-2 align-baseline';
            if (input.id) button.setAttribute('aria-controls', input.id);

            const show = (visible) => {
                input.type = visible ? 'text' : 'password';
                button.textContent = visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
            };
            button.addEventListener('click', () => show(input.type === 'password'));
            // Send it as a password field again, so the browser still offers to save it.
            if (input.form) input.form.addEventListener('submit', () => show(false));
            show(false);

            // Outside the <label>, or the button text would become part of the field's name.
            (input.closest('label') || input).after(button);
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
            if (!box.title) box.title = 'Phím tắt: /';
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
        banner.textContent = 'Mất kết nối mạng. Các thao tác sẽ chưa gửi được cho tới khi có mạng lại.';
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
