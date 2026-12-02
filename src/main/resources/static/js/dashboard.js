/*
 * BookHive – statistics page (/librarian/dashboard.html). Member 3.
 * Reads GET /api/stats (Member 1) and shows four headline numbers plus one Chart.js bar chart.
 * Needs /js/app.js (BookHive.fetchJson) and Chart.js loaded first.
 * Refreshes itself every minute while the tab is visible. Offline, it keeps the last numbers
 * and loads again as soon as the connection is back.
 */
(() => {
    'use strict';

    const STATS_URL = '/api/stats';
    // One series hue, recessive grid/axes.
    const COLOR = { bar: '#2a78d6', barHover: '#256abf', grid: '#e1e0d9', axis: '#c3c2b7', muted: '#898781', text: '#52514e' };
    const number = new Intl.NumberFormat('en-GB');

    const updatedAt = document.getElementById('updatedAt');
    const errorBox = document.getElementById('errorBox');
    const refreshButton = document.getElementById('refreshButton');
    const REFRESH_MS = 60000;
    let chart;
    let loading = false;
    let lastLoad = 0;
    let shownAt = ''; // time of the numbers on screen, "HH:mm"

    /** Tiles that never received a number show a dash instead of the loading dots. */
    function markMissing() {
        document.querySelectorAll('[data-stat]').forEach((element) => {
            if (element.textContent === '…') element.textContent = '—';
        });
    }

    function showStats(stats) {
        document.querySelectorAll('[data-stat]').forEach((element) => {
            const value = stats[element.dataset.stat];
            element.textContent = typeof value === 'number' ? number.format(value) : '—';
        });
    }

    /** Copies in circulation split into three parts, kept in their natural order. */
    function circulationParts(stats) {
        const overdue = Math.min(stats.overdueLoans, stats.borrowedCopies);
        return [
            ['Available', stats.availableCopies],
            ['Borrowed – on time', Math.max(0, stats.borrowedCopies - overdue)],
            ['Borrowed – overdue', overdue],
        ];
    }

    function showTable(parts) {
        const table = document.getElementById('circulationTable');
        table.replaceChildren();
        const head = table.createTHead().insertRow();
        ['Category', 'Copies'].forEach((text, i) => {
            const th = document.createElement('th');
            th.scope = 'col';
            th.textContent = text;
            if (i === 1) th.className = 'text-end';
            head.appendChild(th);
        });
        const body = table.createTBody();
        parts.forEach(([label, value]) => {
            const row = body.insertRow();
            row.insertCell().textContent = label;
            const cell = row.insertCell();
            cell.className = 'text-end';
            cell.textContent = number.format(value);
        });
    }

    function showChart(parts) {
        const labels = parts.map(([label]) => label);
        const values = parts.map(([, value]) => value);
        document.getElementById('circulationChart').setAttribute('aria-label',
            `Book circulation: ${parts.map(([l, v]) => `${l} ${v}`).join(', ')}`);
        if (chart) {
            chart.data.datasets[0].data = values;
            chart.update();
            return;
        }
        chart = new Chart(document.getElementById('circulationChart'), {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Copies',
                    data: values,
                    backgroundColor: COLOR.bar,
                    hoverBackgroundColor: COLOR.barHover,
                    borderRadius: 4,
                    borderSkipped: 'start',
                    maxBarThickness: 28,
                }],
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', axis: 'y', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: (c) => ` Copies: ${number.format(c.parsed.x)}` } },
                },
                scales: {
                    x: { beginAtZero: true, grace: '5%', ticks: { precision: 0, color: COLOR.muted },
                        grid: { color: COLOR.grid }, border: { display: false } },
                    y: { ticks: { color: COLOR.text }, grid: { display: false }, border: { color: COLOR.axis } },
                },
            },
        });
    }

    const historyCharts = new Map();

    function showSeries(canvasId, tableId, entries, title) {
        const canvas = document.getElementById(canvasId);
        if (!canvas || !Array.isArray(entries)) return;
        const labels = entries.map(entry => entry.label);
        const values = entries.map(entry => entry.count);
        const table = document.getElementById(tableId);
        table.replaceChildren();
        const heading = table.createTHead().insertRow();
        [title, 'Loans'].forEach(label => {
            const th = document.createElement('th');
            th.scope = 'col';
            th.textContent = label;
            heading.appendChild(th);
        });
        const body = table.createTBody();
        entries.forEach(entry => {
            const row = body.insertRow();
            row.insertCell().textContent = entry.label;
            row.insertCell().textContent = number.format(entry.count);
        });
        if (!entries.length) body.insertRow().insertCell().textContent = 'No loans recorded yet.';
        if (!window.Chart) return;
        const existing = historyCharts.get(canvasId);
        if (existing) {
            existing.data.labels = labels;
            existing.data.datasets[0].data = values;
            existing.update();
        } else {
            historyCharts.set(canvasId, new Chart(canvas, {
                type: canvasId === 'trendChart' ? 'line' : 'bar',
                data: { labels, datasets: [{ label: 'Loans', data: values, borderColor: '#315e49',
                    backgroundColor: '#8eaf91', tension: 0.2 }] },
                options: { responsive: true, maintainAspectRatio: false,
                    indexAxis: canvasId === 'popularChart' ? 'y' : 'x',
                    plugins: { legend: { display: false } } }
            }));
        }
    }

    async function load() {
        if (loading) return;
        if (navigator.onLine === false) {
            // No request and no red error every minute: keep what is on screen and wait for "online".
            errorBox.classList.add('d-none');
            updatedAt.textContent = shownAt
                ? `Offline · showing data from ${shownAt} · will refresh when online`
                : 'Offline · data will load when online';
            markMissing();
            return;
        }
        loading = true;
        lastLoad = Date.now();
        refreshButton.disabled = true;
        errorBox.classList.add('d-none');
        updatedAt.textContent = 'Loading statistics...';
        try {
            if (!window.Chart) throw new Error('Unable to load Chart.js. Check your network connection.');
            const stats = await window.BookHive.fetchJson(STATS_URL);
            showStats(stats);
            const parts = circulationParts(stats);
            showTable(parts);
            showChart(parts);
            showSeries('trendChart', 'trendTable', stats.monthlyLoans, 'Month');
            showSeries('popularChart', 'popularTable', stats.popularBooks, 'Title');
            shownAt = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
            updatedAt.textContent = `Updated at ${shownAt} · refreshes every minute`;
        } catch (error) {
            errorBox.textContent = error.message;
            errorBox.classList.remove('d-none');
            updatedAt.textContent = shownAt ? `Showing data from ${shownAt}` : 'No data yet';
            markMissing();
        } finally {
            refreshButton.disabled = false;
            loading = false;
        }
    }

    refreshButton.addEventListener('click', load);

    // Keep the numbers current while the page is open, but send no requests from a hidden tab.
    setInterval(() => {
        if (document.visibilityState === 'visible') load();
    }, REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastLoad >= REFRESH_MS) load();
    });
    window.addEventListener('online', () => {
        if (document.visibilityState === 'visible') load();
        else lastLoad = 0; // hidden tab: load when it is shown again
    });

    load();
})();
