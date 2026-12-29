import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
    getHomeControlInstructions,
    getViewportState,
    shouldShowRotateOverlay
} from '../src/responsive-layout.js';

const homeStyles = readFileSync(
    new URL('../src/style.css', import.meta.url),
    'utf8'
);

test('provides all four touch flight instructions', () => {
    assert.deepEqual(getHomeControlInstructions(true), [
        'LANDSCAPE FLIGHT',
        'LEFT STICK: STEER',
        'BOOST: HOLD',
        'PAUSE: MENU'
    ]);
});

test('provides all four keyboard flight instructions', () => {
    assert.deepEqual(getHomeControlInstructions(false), [
        'STEER: W A S D',
        'STEER: ARROW KEYS',
        'BOOST: SHIFT',
        'PAUSE: MENU BUTTON'
    ]);
});

test('uses visual viewport dimensions and media-query orientation when available', () => {
    const state = getViewportState({
        visualViewport: { width: 952, height: 427 },
        matchMedia: () => ({ matches: false }),
        innerWidth: 764,
        innerHeight: 875
    }, {
        documentElement: { clientWidth: 764, clientHeight: 875 }
    });

    assert.deepEqual(state, {
        width: 952,
        height: 427,
        orientation: 'landscape'
    });
});

test('uses the screen orientation API when media queries are unavailable', () => {
    const state = getViewportState({
        visualViewport: { width: 1024, height: 768 },
        screen: { orientation: { type: 'portrait-primary' } },
        innerWidth: 1024,
        innerHeight: 768
    }, {
        documentElement: { clientWidth: 1024, clientHeight: 768 }
    });

    assert.equal(state.orientation, 'portrait');
});

test('falls back to document and window dimensions without orientation APIs', () => {
    const state = getViewportState({
        innerWidth: 339,
        innerHeight: 852
    }, {
        documentElement: { clientWidth: 339, clientHeight: 852 }
    });

    assert.deepEqual(state, {
        width: 339,
        height: 852,
        orientation: 'portrait'
    });
});

test('shows rotation guidance only for an active touch flight in portrait', () => {
    const state = {
        isTouchDevice: true,
        isFlightActive: true,
        orientation: 'portrait'
    };

    assert.equal(shouldShowRotateOverlay(state), true);
    assert.equal(
        shouldShowRotateOverlay({ ...state, orientation: 'landscape' }),
        false
    );
    assert.equal(
        shouldShowRotateOverlay({ ...state, isFlightActive: false }),
        false
    );
    assert.equal(
        shouldShowRotateOverlay({ ...state, isTouchDevice: false }),
        false
    );
});

test('keeps portrait guidance enabled on wide touch viewports', () => {
    const viewport = getViewportState({
        visualViewport: { width: 1024, height: 1366 },
        matchMedia: () => ({ matches: true })
    }, {
        documentElement: { clientWidth: 1024, clientHeight: 1366 }
    });

    assert.equal(viewport.orientation, 'portrait');
    assert.equal(shouldShowRotateOverlay({
        isTouchDevice: true,
        isFlightActive: true,
        orientation: viewport.orientation
    }), true);
});

test('rotation transitions hide the prompt in landscape and restore it in portrait', () => {
    const state = {
        isTouchDevice: true,
        isFlightActive: true,
        orientation: 'landscape'
    };

    assert.equal(shouldShowRotateOverlay(state), false);
    assert.equal(
        shouldShowRotateOverlay({ ...state, orientation: 'portrait' }),
        true
    );
    assert.equal(
        shouldShowRotateOverlay({ ...state, orientation: 'landscape' }),
        false
    );
});

test('home cards keep natural heights and align independently at the top', () => {
    const columnsRule = homeStyles.match(/\.home-columns\s*\{([^}]+)\}/);

    assert.ok(columnsRule, 'home columns rule exists');
    assert.match(columnsRule[1], /align-items:\s*start\s*;/);
});

test('home start and reset actions stay together in a left-right bottom row', () => {
    const actionRowRules = Array.from(
        homeStyles.matchAll(/\.home-action-row\s*\{([^}]+)\}/g),
        match => match[1]
    );

    assert.ok(actionRowRules.length > 0, 'home action row rule exists');
    assert.match(actionRowRules[0], /display:\s*grid\s*;/);
    assert.match(
        actionRowRules[0],
        /grid-template-columns:\s*1\.4fr\s+1fr\s*;/
    );
    assert.ok(actionRowRules.every(rule =>
        !/grid-template-columns:\s*1fr\s*;/.test(rule)
    ), 'responsive rules must not stack the two actions');
});