// app.js: validation messages, confirmations, double-submit lock, offline guard, fetchJson.
// Markup mirrors the Thymeleaf templates (th: attributes already resolved).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, submit, type, wait, jsonResponse } from './helpers.mjs';

/** Page with one form; window.confirm answers `answer` and records the questions. */
async function formPage(formHtml, { answer = true, url } = {}) {
    const asked = [];
    const page = await loadPage(formHtml, {
        url,
        before: (window) => { window.confirm = (message) => { asked.push(message); return answer; }; },
    });
    return { ...page, asked, form: page.document.querySelector('form') };
}

test('required and e-mail fields get Vietnamese messages and the is-invalid class', async () => {
    const { window, document, form, close } = await formPage(`<form action="/register" method="post">
        <input id="fullName" name="fullName" required>
        <input id="email" type="email" name="email" required>
        <button type="submit">Register</button></form>`);
    const name = document.getElementById('fullName');
    const email = document.getElementById('email');

    assert.equal(form.checkValidity(), false);
    assert.equal(name.validationMessage, 'Please fill in this field.');
    assert.ok(name.classList.contains('is-invalid'));

    type(window, email, 'khong-phai-email');
    form.checkValidity();
    assert.match(email.validationMessage, /^Invalid email address/);

    type(window, name, 'Nguyễn Văn A');
    assert.equal(name.validationMessage, '');
    assert.ok(!name.classList.contains('is-invalid'));
    close();
});

test('data-match compares a confirmation field with its partner', async () => {
    const { window, document, close } = await formPage(`<form method="post">
        <input id="password" required><input id="confirm" required data-match="password"></form>`);
    type(window, document.getElementById('password'), 'MatKhau123');
    const confirm = document.getElementById('confirm');
    type(window, confirm, 'Khac');
    assert.equal(confirm.validationMessage, 'Passwords do not match.');
    type(window, confirm, 'MatKhau123');
    assert.ok(confirm.validity.valid);
    close();
});

test('destructive actions ask first and stay on the page when cancelled', async () => {
    const { window, form, asked, close } = await formPage(
        '<form action="/librarian/books/1/archive" method="post"><button>Archive</button></form>', { answer: false });
    const event = submit(window, form);
    assert.equal(asked[0], 'Archive this item?');
    assert.ok(event.defaultPrevented);
    close();
});

test('each risky URL has its own question', async () => {
    const cases = [
        ['/librarian/books/1/batches/2/discard', /^Discard this entire book batch/],
        ['/my/reservations/5/cancel', /^Cancel this reservation/],
        ['/librarian/loans/7/return', /book return/],
        ['/admin/users/3/toggle', /lock or unlock/],
        ['/librarian/fines/4/resolve', /^Update this fine/],
        ['/my/borrow/9', /^Borrow this book\?/],
        ['/my/reservations/9', /^Reserve this book\?/],
        ['/librarian/loans', /^Issue a loan/],
    ];
    for (const [action, expected] of cases) {
        const { window, form, asked, close } = await formPage(
            `<form action="${action}" method="post"><button>Go</button></form>`, { answer: false });
        submit(window, form);
        assert.match(asked[0] || '', expected, action);
        close();
    }
});

test('safe forms are sent without a question', async () => {
    for (const [action, method] of [['/logout', 'post'], ['/my/profile', 'post'], ['/librarian/loans', 'get']]) {
        const { window, form, asked, close } = await formPage(
            `<form action="${action}" method="${method}"><button>Go</button></form>`);
        assert.ok(!submit(window, form).defaultPrevented, action);
        assert.equal(asked.length, 0, action);
        close();
    }
});

test('copy status asks only for LOST and DISCARDED', async () => {
    const { window, form, asked, close } = await formPage(`<form action="/librarian/books/1/copies/7/status" method="post">
        <select name="status"><option>AVAILABLE</option><option>DAMAGED</option><option>LOST</option><option>DISCARDED</option></select>
        <button>Change</button></form>`, { answer: false });
    form.elements.status.value = 'DISCARDED';
    submit(window, form);
    assert.equal(asked.length, 1); // Cancelled: the same form stays on the page.
    form.elements.status.value = 'DAMAGED';
    submit(window, form);
    assert.equal(asked.length, 1);
    close();
});

test('POST buttons are locked while sending, GET buttons are not', async () => {
    const { window, document, close } = await loadPage(`
        <form id="post" action="/librarian/loans/7/return" method="post"><button>Receive return</button></form>
        <form id="get" action="/books" method="get"><button>Search</button></form>`,
    { before: (w) => { w.confirm = () => true; } });
    submit(window, document.getElementById('post'));
    submit(window, document.getElementById('get'));
    await wait(10);
    const postButton = document.querySelector('#post button');
    assert.ok(postButton.disabled);
    assert.equal(postButton.textContent, 'Processing...');
    assert.ok(!document.querySelector('#get button').disabled);
    close();
});

test('forms are not sent while offline', async () => {
    let online = false;
    const alerts = [];
    const { window, document, close } = await loadPage(
        '<form action="/my/profile" method="post"><button>Update</button></form>', {
            before: (w) => {
                Object.defineProperty(w.navigator, 'onLine', { get: () => online, configurable: true });
                w.alert = (message) => alerts.push(message);
            },
        });
    const banner = document.querySelector('.bh-offline');
    assert.ok(!banner.hidden);
    assert.ok(submit(window, document.querySelector('form')).defaultPrevented);
    assert.match(alerts[0], /^No network connection/);

    online = true;
    window.dispatchEvent(new window.Event('online'));
    assert.ok(banner.hidden);
    assert.ok(!submit(window, document.querySelector('form')).defaultPrevented);
    close();
});

test('fetchJson sends the CSRF token on POST and explains errors in English', async () => {
    let sentToken;
    const { window, close } = await loadPage(
        '<meta name="_csrf" content="tok123"><meta name="_csrf_header" content="X-CSRF-TOKEN">', {
            before: (w) => {
                w.fetch = async (url, options) => {
                    sentToken = options.headers['X-CSRF-TOKEN'];
                    return jsonResponse({ ok: 1 });
                };
            },
        });
    assert.deepEqual(await window.BookHive.fetchJson('/api/x', { method: 'POST' }), { ok: 1 });
    assert.equal(sentToken, 'tok123');

    window.fetch = async () => new Response('', { status: 403 });
    await assert.rejects(window.BookHive.fetchJson('/api/stats'), { message: 'You do not have permission to view this data.' });
    window.fetch = async () => { throw new TypeError('network'); };
    await assert.rejects(window.BookHive.fetchJson('/api/stats'), /Unable to reach the server/);
    close();
});

test('one failing feature does not stop the others', async () => {
    const { window, document, consoleErrors, close } = await loadPage(`
        <form method="post" action="/librarian/books/new"><p><input name="coverUrl"></p></form>
        <form method="post" action="/librarian/categories/new"><input id="name" name="name"><input id="slug" name="slug"></form>`, {
        before: (w) => {
            const original = w.document.querySelector.bind(w.document);
            w.document.querySelector = (selector) => {
                if (selector === 'input[name="coverUrl"]') throw new Error('boom');
                return original(selector);
            };
        },
    });
    assert.ok(consoleErrors.some((line) => line.includes('[BookHive] initCoverPreview failed')));
    type(window, document.getElementById('name'), 'Văn học');
    assert.equal(document.getElementById('slug').value, 'van-hoc');
    close();
});

test('password fields get a show / hide button and are sent as passwords', async () => {
    const { window, document, close } = await loadPage(`
        <form method="post" action="/login"><label for="password">Password</label>
            <input id="password" type="password" name="password" required><button type="submit">Login</button></form>
        <form method="post" action="/my/password">
            <p><label>Current password <input type="password" name="oldPassword"></label><span></span></p></form>`);
    const toggles = document.querySelectorAll('.bh-password-toggle');
    assert.equal(toggles.length, 2, 'one button per password field');
    const [toggle, second] = toggles;
    const field = document.getElementById('password');
    assert.equal(toggle.type, 'button', 'does not submit the form');
    assert.equal(toggle.getAttribute('aria-controls'), 'password');
    assert.equal(toggle.textContent, 'Show password');

    toggle.click();
    assert.equal(field.type, 'text');
    assert.equal(toggle.textContent, 'Hide password');
    toggle.click();
    assert.equal(field.type, 'password');
    assert.equal(second.parentElement.tagName, 'P', 'placed after the label, not inside it');

    toggle.click();
    submit(window, field.form);
    assert.equal(field.type, 'password', 'hidden again before sending');
    assert.equal(toggle.textContent, 'Show password');
    await wait();
    assert.ok(!toggle.disabled, 'only the submit button is locked');
    assert.ok(field.form.querySelector('button[type=submit]').disabled);
    close();
});
