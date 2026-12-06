import { describe, expect, test } from '@jest/globals';

import { sidecarDifferences } from '../../src/generator/sidecar-differences.js';

const DERIVED = {
	groups: [
		{ name: 'A', steps: ['1.1', '1.2'] },
		{ name: 'B', steps: ['2.1', '2.2', '3.1'] }
	],
	dependencies: { '1.2': ['1.1'], '2.2': ['1.1', '2.1'] }
};

describe('the differences between a sidecar and the derived plan', () => {
	test('returns no line when the two plans are equal', () => {
		expect(sidecarDifferences({ stated: DERIVED, derived: DERIVED })).toEqual([]);
	});

	test('returns no line when a value lists the same steps in another order', () => {
		expect(sidecarDifferences({
			stated: { ...DERIVED, dependencies: { '1.2': ['1.1'], '2.2': ['2.1', '1.1'] } },
			derived: DERIVED
		})).toEqual([]);
	});

	test('returns no line when one plan states an empty list and the other no key', () => {
		expect(sidecarDifferences({
			stated: { ...DERIVED, dependencies: { ...DERIVED.dependencies, '3.1': [] } },
			derived: DERIVED
		})).toEqual([]);
	});

	test('returns a line for a group position where the two groups hold different steps', () => {
		expect(sidecarDifferences({
			stated: { ...DERIVED, groups: [{ name: 'A', steps: ['1.1', '1.2'] }, { name: 'B', steps: ['2.1', '2.2'] }, { name: 'C', steps: ['3.1'] }] },
			derived: DERIVED
		})).toEqual([
			'group 2: the sidecar states "B" with 2.1, 2.2, and the plan derives "B" with 2.1, 2.2, 3.1',
			'group 3: the sidecar states "C" with 3.1, and the plan derives no group 3'
		]);
	});

	test('returns a line for a group position that only the derived plan has', () => {
		expect(sidecarDifferences({
			stated: { ...DERIVED, groups: [{ name: 'A', steps: ['1.1', '1.2', '2.1', '2.2'] }] },
			derived: { ...DERIVED, groups: [{ name: 'A', steps: ['1.1', '1.2', '2.1', '2.2'] }, { name: 'C', steps: ['3.1'] }] }
		})).toEqual(['group 2: the sidecar states no group 2, and the plan derives "C" with 3.1']);
	});

	test('returns a line for a group position where only the names differ', () => {
		expect(sidecarDifferences({
			stated: { ...DERIVED, groups: [{ name: 'The readers', steps: ['1.1', '1.2'] }, DERIVED.groups[1]] },
			derived: DERIVED
		})).toEqual(['group 1: the sidecar states "The readers" with 1.1, 1.2, and the plan derives "A" with 1.1, 1.2']);
	});

	test('returns a line for a step whose waits differ', () => {
		expect(sidecarDifferences({
			stated: { ...DERIVED, dependencies: { '1.2': ['1.1'], '2.2': ['2.1'] } },
			derived: DERIVED
		})).toEqual(['step 2.2: the sidecar waits for 2.1, and the plan derives 1.1, 2.1']);
	});

	test('returns the word nothing for the side that states no wait of the step', () => {
		expect(sidecarDifferences({
			stated: { ...DERIVED, dependencies: { '1.2': ['1.1'], '2.2': ['1.1', '2.1'], '3.1': ['2.2'] } },
			derived: { ...DERIVED, dependencies: { '2.2': ['1.1', '2.1'] } }
		})).toEqual([
			'step 1.2: the sidecar waits for 1.1, and the plan derives nothing',
			'step 3.1: the sidecar waits for 2.2, and the plan derives nothing'
		]);
	});

	test('returns the group lines before the step lines', () => {
		expect(sidecarDifferences({
			stated: { groups: [{ name: 'A', steps: ['1.1'] }], dependencies: {} },
			derived: { groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: { '1.2': ['1.1'] } }
		})).toEqual([
			'group 1: the sidecar states "A" with 1.1, and the plan derives "A" with 1.1, 1.2',
			'step 1.2: the sidecar waits for nothing, and the plan derives 1.1'
		]);
	});
});
