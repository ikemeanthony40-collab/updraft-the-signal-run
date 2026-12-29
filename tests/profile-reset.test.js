import assert from 'node:assert/strict';
import test from 'node:test';
import { resetProfileRecords } from '../src/profile-reset.js';

test('storage removal failure reports failure and preserves records and screen', () => {
    const existingProfiles = { 'ace pilot': { name: 'Ace Pilot' } };
    const state = {
        profiles: existingProfiles,
        screen: 'records'
    };
    const failureMessages = [];
    const successMessages = [];

    const reset = resetProfileRecords(
        () => {
            throw new Error('Storage is unavailable');
        },
        message => failureMessages.push(message),
        message => {
            state.profiles = {};
            state.screen = 'setup';
            successMessages.push(message);
        }
    );

    assert.equal(reset, false);
    assert.equal(state.profiles, existingProfiles);
    assert.equal(state.screen, 'records');
    assert.equal(failureMessages.length, 1);
    assert.match(failureMessages[0], /could not be removed/i);
    assert.match(failureMessages[0], /have not been reset/i);
    assert.deepEqual(successMessages, []);
});

test('successful storage removal runs the reset and success callbacks', () => {
    const calls = [];

    const reset = resetProfileRecords(
        () => calls.push('remove'),
        () => calls.push('failure'),
        message => calls.push(message)
    );

    assert.equal(reset, true);
    assert.deepEqual(calls, ['remove', 'All saved records have been reset.']);
});