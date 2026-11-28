// Shared helpers: load a page fragment in jsdom and run BookHive's scripts on it.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';

const STATIC = new URL('../../main/resources/static/', import.meta.url);

/** Source of a file under src/main/resources/static, e.g. "js/app.js". */
export const staticFile = (path) => readFileSync(new URL(path, STATIC), 'utf8');

/**
 * Builds a page from HTML, runs the given scripts and waits for DOMContentLoaded.
 * `before(window)` can replace browser APIs (fetch, confirm, Chart...) before the scripts run.
 * Call `close()` at the end of a test to stop the page's timers.
 */
export async function loadPage(html, { url = 'http://localhost:8080/', scripts = ['js/app.js'], before } = {}) {
    const consoleErrors = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('error', (...args) => consoleErrors.push(args.map(String).join(' ')));
    virtualConsole.on('jsdomError', (error) => {
        if (!/Not implemented/.test(error.message)) consoleErrors.push(error.message);
    });
    const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
    const { window } = dom;
    if (before) before(window);
    scripts.forEach((path) => window.eval(staticFile(path)));
    if (window.document.readyState === 'loading') {
        await new Promise((resolve) => window.document.addEventListener('DOMContentLoaded', resolve));
    }
    return { window, document: window.document, consoleErrors, close: () => window.close() };
}

export const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/** Dispatches a cancelable submit event, like pressing the form's button. */
export function submit(window, form) {
    const event = new window.Event('submit', { bubbles: true, cancelable: true });
    form.dispatchEvent(event);
    return event;
}

/** Sets a field's value the way typing does (fires "input"). */
export function type(window, field, value) {
    field.value = value;
    field.dispatchEvent(new window.Event('input', { bubbles: true }));
}

/** A fetch() replacement that answers with JSON. */
export const jsonResponse = (body, init = {}) => new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
});
