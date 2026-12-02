// app.js page features: search forms, table quick filter, cover preview, category slug, CSV check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, type, wait } from './helpers.mjs';

const CATALOG_FORM = `<form action="/books" method="get">
    <input name="title" value="java">
    <select name="sort"><option value="title">Title</option><option value="isbn">ISBN</option>
        <option value="publicationYear">Year</option><option value="publisher">Publisher</option></select>
    <select name="direction"><option value="asc">Ascending</option><option value="desc">Descending</option></select>
    <select name="size"><option>10</option><option>20</option><option>50</option><option>100</option></select>
    <select name="active"><option value="">Any</option><option value="true">Yes</option><option value="false">No</option></select>
    <button type="submit">Search / Filter</button></form>`;

test('search forms show the options in use and re-run when sort or size changes', async () => {
    let searches = 0;
    const { window, document, close } = await loadPage(CATALOG_FORM, {
        url: 'http://localhost:8080/books?title=java&sort=publisher&direction=desc&size=50&active=false',
        before: (w) => { w.HTMLFormElement.prototype.requestSubmit = () => { searches += 1; }; },
    });
    const select = (name) => document.querySelector(`select[name=${name}]`);
    assert.equal(select('sort').value, 'publisher');
    assert.equal(select('direction').value, 'desc');
    assert.equal(select('size').value, '50');
    assert.equal(select('active').value, 'false');

    select('size').value = '100';
    select('size').dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(searches, 1);
    select('active').value = 'true';
    select('active').dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(searches, 1, 'filters wait for the Search button');
    close();
});

test('tables with 5+ rows get a quick filter that ignores accents', async () => {
    const readers = ['Nguyễn Văn Sinh', 'Trần Thị Giảng', 'Lê Đức Anh', 'Phạm Minh Đức', 'Võ Thị Hoa'];
    const rows = readers.map((name, i) => `<tr><td>${i + 1}</td><td>${name}</td><td>COPY00${i}</td></tr>`).join('');
    const { window, document, close } = await loadPage(`
        <table id="loans" border="1"><tr><th>ID</th><th>Reader</th><th>Copy</th></tr>${rows}</table>
        <table id="small"><tr><th>A</th></tr><tr><td>1</td></tr></table>`);
    const boxes = document.querySelectorAll('.bh-table-filter');
    assert.equal(boxes.length, 1, 'only the big table');
    const input = boxes[0].querySelector('input');
    assert.ok(document.querySelector(`label[for="${input.id}"]`));

    const visible = () => Array.from(document.getElementById('loans').rows)
        .filter((row) => !row.hidden && row.cells[0].tagName === 'TD').length;
    type(window, input, 'duc');
    assert.equal(visible(), 2, '"duc" matches both Đức rows');
    assert.ok(!document.getElementById('loans').rows[0].hidden, 'header row stays');
    assert.equal(boxes[0].querySelector('div').textContent, 'Showing 2/5 rows');
    type(window, input, '');
    assert.equal(visible(), 5);
    close();
});

test('book form previews the cover image URL', async () => {
    const { window, document, close } = await loadPage(`<form method="post" action="/librarian/books/1/edit">
        <p><label>Cover URL <input id="coverUrl" name="coverUrl" value="https://covers.example/old.jpg"></label></p></form>`);
    const box = document.querySelector('.bh-cover-preview');
    const img = box.querySelector('img');
    const note = box.querySelector('div');
    assert.equal(img.getAttribute('src'), 'https://covers.example/old.jpg', 'existing cover shown on edit');

    const input = document.getElementById('coverUrl');
    type(window, input, 'ftp://example/x.png');
    await wait(450);
    assert.match(note.textContent, /^The image URL must start/);

    type(window, input, 'https://covers.example/new.jpg');
    await wait(450);
    img.dispatchEvent(new window.Event('load'));
    assert.ok(!img.hidden);
    img.dispatchEvent(new window.Event('error'));
    assert.equal(note.textContent, 'Unable to load the image from this URL.');
    close();
});

test('category slug follows the Vietnamese name until it is edited by hand', async () => {
    const { window, document, close } = await loadPage(`
        <form action="/librarian/categories" method="get"><input name="name"><input name="slug"></form>
        <form action="/librarian/categories/new" method="post">
            <p><input id="name" name="name" required></p><p><input id="slug" name="slug" required></p></form>`);
    const name = document.getElementById('name');
    const slug = document.getElementById('slug');
    type(window, name, 'Công nghệ Thông tin & Đồ hoạ');
    assert.equal(slug.value, 'cong-nghe-thong-tin-do-hoa');
    assert.equal(document.querySelector('form[method=get] input[name=slug]').value, '', 'filter form untouched');

    type(window, slug, 'cntt');
    type(window, name, 'Khác');
    assert.equal(slug.value, 'cntt');

    type(window, slug, 'Sai Dinh Dang');
    slug.form.checkValidity();
    assert.match(slug.validationMessage, /^Use lowercase ASCII letters/);
    close();
});

test('CSV file is checked before upload', async () => {
    const { window, document, close } = await loadPage(`<form action="/librarian/catalog/import" method="post" enctype="multipart/form-data">
        <label>Choose .csv <input type="file" name="file" accept=".csv,text/csv" required></label><button>Import</button></form>`);
    const input = document.querySelector('input[type=file]');
    const info = () => input.closest('label').nextElementSibling.textContent;
    const choose = async (name, content) => {
        Object.defineProperty(input, 'files', { value: [new window.File([content], name)], configurable: true });
        input.dispatchEvent(new window.Event('change', { bubbles: true }));
        await wait(100);
    };
    const header = 'isbn,title,publisher,publication_year,language';

    await choose('books.xlsx', 'x');
    assert.equal(info(), 'Only .csv files are accepted.');
    await choose('books.csv', 'ma,ten\n1,abc\n');
    assert.match(info(), /^Missing columns: isbn, title/);
    await choose('books.csv', `${header}\n`);
    assert.equal(info(), 'The file contains only headers, with no books.');
    const tooMany = Array.from({ length: 1001 }, (_, i) => `97800${i},Sách ${i},NXB,2020,vi`).join('\n');
    await choose('books.csv', `${header}\n${tooMany}`);
    assert.equal(info(), 'The file contains 1001 rows; maximum 1000 rows.');

    const bom = String.fromCharCode(0xfeff);
    await choose('books.csv', `${bom}"isbn","title","publisher","publication_year","language"\r\n978,Giải tích,NXB,2021,vi\r\n979,Vật lý,NXB,2020,vi\r\n`);
    assert.ok(!input.validity.customError);
    assert.match(info(), /approximately 2 book titles/);
    close();
});

/** Presses a key on `target` and returns the event, to check whether the page used it. */
function press(window, target, key, init = {}) {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
}

const bookRows = (count) => Array.from({ length: count }, (_, i) => `<tr><td>${i + 1}</td><td>Sách số ${i + 1}</td></tr>`).join('');

test('"/" jumps to the search box but never interrupts typing', async () => {
    const { window, document, close } = await loadPage(`
        <form method="post" action="/logout"><button>Logout</button></form>
        <form action="/books" method="get"><select name="sort"><option>title</option></select>
            <label>Title <input name="title" value="java"></label><button>Search</button></form>
        <form method="post" action="/librarian/authors/new"><textarea id="bio" name="biography"></textarea></form>`);
    const title = document.querySelector('input[name="title"]');
    assert.equal(title.getAttribute('aria-keyshortcuts'), '/');
    assert.equal(title.title, 'Shortcut: /');

    const event = press(window, document.body, '/');
    assert.equal(document.activeElement, title);
    assert.ok(event.defaultPrevented, 'the "/" is not typed into the search box');

    const bio = document.getElementById('bio');
    bio.focus();
    assert.ok(!press(window, bio, '/').defaultPrevented, 'a "/" typed in a field stays there');
    assert.equal(document.activeElement, bio);
    bio.blur();
    assert.ok(!press(window, document.body, '/', { ctrlKey: true }).defaultPrevented, 'Ctrl + / is left to the browser');
    close();
});

test('without a search form "/" goes to the quick filter, and Esc clears it', async () => {
    const { window, document, close } = await loadPage(`<table><tr><th>ID</th><th>Title</th></tr>${bookRows(6)}</table>`);
    const filter = document.querySelector('.bh-table-filter input');
    press(window, document.body, '/');
    assert.equal(document.activeElement, filter);

    const hidden = () => Array.from(document.querySelectorAll('tr')).filter((row) => row.hidden).length;
    type(window, filter, 'so 3');
    assert.equal(hidden(), 5);
    press(window, filter, 'Escape');
    assert.equal(filter.value, '');
    assert.equal(hidden(), 0, 'every row is shown again');
    close();
});
