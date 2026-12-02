// dashboard.js on the real templates/librarian/dashboard.html, with GET /api/stats and Chart.js replaced.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, staticFile, wait, jsonResponse } from './helpers.mjs';

const PAGE = staticFile('../templates/librarian/dashboard.html');

/**
 * Opens the dashboard; `respond` answers fetch(), a fake Chart records the chart config.
 * `online()` decides what navigator.onLine says.
 */
async function openDashboard(respond, { withChart = true, online = () => true } = {}) {
    const charts = [];
    const timers = [];
    let fetches = 0;
    let visibility = 'visible';
    const page = await loadPage(PAGE, {
        url: 'http://localhost:8080/librarian/dashboard.html',
        scripts: ['js/app.js', 'js/dashboard.js'],
        before: (w) => {
            w.fetch = async (...args) => { fetches += 1; return respond(...args); };
            w.setInterval = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
            Object.defineProperty(w.navigator, 'onLine', { get: online, configurable: true });
            Object.defineProperty(w.document, 'visibilityState', { get: () => visibility, configurable: true });
            if (withChart) {
                w.Chart = class {
                    constructor(canvas, config) {
                        this.canvas = canvas;
                        this.data = config.data;
                        this.options = config.options;
                        this.type = config.type;
                        this.updates = 0;
                        charts.push(this);
                    }

                    update() { this.updates += 1; }
                };
            }
        },
    });
    await wait(50);
    return {
        ...page,
        charts,
        timers,
        fetches: () => fetches,
        setVisibility: (value) => { visibility = value; },
    };
}

const STATS = { totalTitles: 1250, availableCopies: 120, borrowedCopies: 18, overdueLoans: 4 };

test('headline numbers use English number format', async () => {
    const { document, close } = await openDashboard(() => jsonResponse(STATS));
    const value = (key) => document.querySelector(`[data-stat="${key}"]`).textContent;
    assert.equal(value('totalTitles'), '1,250');
    assert.equal(value('availableCopies'), '120');
    assert.equal(value('borrowedCopies'), '18');
    assert.equal(value('overdueLoans'), '4');
    assert.match(document.getElementById('updatedAt').textContent, /^Updated at .* refreshes every minute$/);
    assert.ok(document.getElementById('errorBox').classList.contains('d-none'));
    close();
});

test('chart splits the copies into available / on time / overdue with one hue', async () => {
    const { document, charts, close } = await openDashboard(() => jsonResponse(STATS));
    assert.equal(charts.length, 1);
    const [chart] = charts;
    assert.equal(chart.type, 'bar');
    assert.equal(chart.options.indexAxis, 'y');
    // [...x] copies arrays out of the jsdom realm so deepEqual compares values only.
    assert.deepEqual([...chart.data.labels], ['Available', 'Borrowed – on time', 'Borrowed – overdue']);
    assert.deepEqual([...chart.data.datasets[0].data], [120, 14, 4]);
    assert.equal(typeof chart.data.datasets[0].backgroundColor, 'string', 'single colour, not one per bar');
    assert.equal(chart.options.plugins.legend.display, false);

    const rows = Array.from(document.querySelectorAll('#circulationTable tbody tr'), (row) => row.textContent);
    assert.deepEqual(rows, ['Available120', 'Borrowed – on time14', 'Borrowed – overdue4']);
    assert.match(document.getElementById('circulationChart').getAttribute('aria-label'), /Available 120/);
    close();
});

test('overdue loans never exceed the copies on loan', async () => {
    const { charts, close } = await openDashboard(() => jsonResponse({ ...STATS, borrowedCopies: 2, overdueLoans: 5 }));
    assert.deepEqual([...charts[0].data.datasets[0].data], [120, 0, 2]);
    close();
});

test('access denied and missing Chart.js are explained', async () => {
    let page = await openDashboard(() => new Response('', { status: 403 }));
    assert.equal(page.document.getElementById('errorBox').textContent, 'You do not have permission to view this data.');
    assert.equal(page.document.querySelector('[data-stat="totalTitles"]').textContent, '—');
    page.close();

    page = await openDashboard(() => jsonResponse(STATS), { withChart: false });
    assert.match(page.document.getElementById('errorBox').textContent, /Chart\.js/);
    page.close();
});

test('refreshes every minute only while the tab is visible', async () => {
    const page = await openDashboard(() => jsonResponse(STATS));
    assert.equal(page.fetches(), 1);
    const timer = page.timers.find((t) => t.ms === 60000);
    assert.ok(timer, '60 s timer registered');

    page.setVisibility('hidden');
    timer.fn();
    await wait(30);
    assert.equal(page.fetches(), 1, 'hidden tab: no request');

    page.setVisibility('visible');
    timer.fn();
    await wait(30);
    assert.equal(page.fetches(), 2);
    assert.equal(page.charts.length, 1, 'the chart is updated, not drawn again');
    assert.equal(page.charts[0].updates, 1);
    page.close();
});

test('offline it keeps the last numbers and loads again when the network is back', async () => {
    let online = true;
    const page = await openDashboard(() => jsonResponse(STATS), { online: () => online });
    const { window, document } = page;
    const status = () => document.getElementById('updatedAt').textContent;
    const timer = page.timers.find((t) => t.ms === 60000);
    assert.equal(page.fetches(), 1);

    online = false;
    window.dispatchEvent(new window.Event('offline'));
    timer.fn();
    await wait(30);
    assert.equal(page.fetches(), 1, 'no request while offline');
    assert.match(status(), /^Offline · showing data from \d{2}:\d{2} · will refresh when online$/);
    assert.ok(document.getElementById('errorBox').classList.contains('d-none'), 'no red error');
    assert.equal(document.querySelector('[data-stat="totalTitles"]').textContent, '1,250', 'last numbers stay');

    online = true;
    window.dispatchEvent(new window.Event('online'));
    await wait(30);
    assert.equal(page.fetches(), 2, 'loads by itself when the connection returns');
    assert.match(status(), /^Updated at/);
    page.close();

    online = false;
    const offlinePage = await openDashboard(() => jsonResponse(STATS), { online: () => online });
    assert.equal(offlinePage.fetches(), 0);
    assert.equal(offlinePage.document.querySelector('[data-stat="overdueLoans"]').textContent, '—');
    assert.equal(offlinePage.document.getElementById('updatedAt').textContent, 'Offline · data will load when online');
    offlinePage.close();
});

test('monthly loans and popular titles use database series in chart and table', async () => {
    const stats = { ...STATS, monthlyLoans: [{ label: '2026-11', count: 9 }], popularBooks: [{ label: 'Calculus', count: 4 }] };
    const { charts, document, close } = await openDashboard(() => jsonResponse(stats));
    assert.equal(charts.length, 3);
    assert.deepEqual(Array.from(charts[1].data.datasets[0].data), [9]);
    assert.match(document.getElementById('popularTable').textContent, /Calculus4/);
    close();
});
