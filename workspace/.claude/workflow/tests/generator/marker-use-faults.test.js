import { describe, expect, test } from '@jest/globals';

import { isMarker, markerUseFaults } from '../../src/generator/marker-use-faults.js';

const numberedOf = (files) => files.map((file, index) => `${index + 1}. \`${file}\``),
	stepOf = ({ step, files = [`src/step-${step}.js`], used }) => ({
		step,
		body: [
			'**Files to create**: `none`',
			'',
			'**Files to modify**:',
			'',
			...numberedOf(files),
			'',
			'**Files to delete**: `none`',
			'',
			...used === undefined ? [] : ['**Files used**:', '', ...numberedOf(used), '']
		].join('\n')
	}),
	defaultDir = '/tmp/claude-transient',
	faultsOfSteps = (steps, transientDir = defaultDir) => markerUseFaults({ steps: steps.map(stepOf), transientDir }),
	marker = '/tmp/claude-transient/plan-mail-domain/ses-domain.json',
	movedMarker = '/var/tmp/ct/plan-mail-domain/ses-domain.json';

describe('a marker that a step uses', () => {
	test('answers a fault that names the marker when a step uses a marker that no step writes', () => {
		expect(faultsOfSteps([
			{ step: '4.2', files: ['support/src/configure-ses-domain.js'] },
			{ step: '4.4', used: [marker] }
		])).toEqual([{
			step: '4.4',
			fault: 'this step uses the marker "/tmp/claude-transient/plan-mail-domain/ses-domain.json", and no step of this phase or of an earlier phase writes it'
		}]);
	});

	test('answers a fault for each step that uses a marker that no step writes', () => {
		expect(faultsOfSteps([
			{ step: '4.3', used: [marker] },
			{ step: '4.4', used: [marker] }
		]).map((one) => one.step)).toEqual(['4.3', '4.4']);
	});

	test('answers no fault when a step of the same phase writes the marker', () => {
		expect(faultsOfSteps([
			{ step: '4.2', files: ['support/src/configure-ses-domain.js', marker] },
			{ step: '4.4', used: [marker] }
		])).toEqual([]);
	});

	test('answers no fault when a step of an earlier phase writes the marker', () => {
		expect(faultsOfSteps([
			{ step: '3.1', files: [marker] },
			{ step: '4.4', used: [marker] }
		])).toEqual([]);
	});

	test('answers no fault when only a step of a later phase writes the marker', () => {
		expect(faultsOfSteps([
			{ step: '3.2', used: [marker] },
			{ step: '4.2', files: [marker] }
		])).toEqual([]);
	});

	test('answers no fault when the step writes the marker it uses', () => {
		expect(faultsOfSteps([{ step: '4.2', files: [marker], used: [marker] }])).toEqual([]);
	});

	test('answers no fault for a used path outside the transient directory', () => {
		expect(faultsOfSteps([{ step: '1.1', used: ['package.json', '/tmp/other/ses-domain.json', '/tmp/claude-transient-old/ses-domain.json'] }])).toEqual([]);
	});

	test('answers no fault for a step with no Files used list', () => {
		expect(faultsOfSteps([{ step: '1.1' }])).toEqual([]);
	});

	test('answers the fault of a marker under a moved transient directory', () => {
		expect(faultsOfSteps([{ step: '4.4', used: [movedMarker] }], '/var/tmp/ct')).toEqual([{
			step: '4.4',
			fault: 'this step uses the marker "/var/tmp/ct/plan-mail-domain/ses-domain.json", and no step of this phase or of an earlier phase writes it'
		}]);
	});

	test('answers no fault for a path under the default directory when the transient directory is moved', () => {
		expect(faultsOfSteps([{ step: '4.4', used: [marker] }], '/var/tmp/ct')).toEqual([]);
	});

	test('answers no fault when no transient directory is given', () => {
		expect(markerUseFaults({ steps: [stepOf({ step: '4.4', used: [marker] })] })).toEqual([]);
	});
});

describe('the rule of a marker', () => {
	test('says that a path under the transient directory is a marker', () => {
		expect(isMarker({ path: marker, transientDir: defaultDir })).toBe(true);
	});

	test('says that the transient directory itself is no marker', () => {
		expect(isMarker({ path: defaultDir, transientDir: defaultDir })).toBe(false);
	});

	test('says that no path is a marker when no transient directory is given', () => {
		expect(isMarker({ path: marker })).toBe(false);
	});

	test('says that no path is a marker when the transient directory is empty', () => {
		expect(isMarker({ path: marker, transientDir: '' })).toBe(false);
	});
});
