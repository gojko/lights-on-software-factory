import { describe, expect, test } from '@jest/globals';

import { deriveGroups } from '../../src/generator/derive-groups.js';

const filesOf = ({ prefix, count }) => Array.from({ length: count }, (unused, index) => `src/${prefix}/file-${index}.js`),
	phaseStep = ({ phase, count }) => ({ step: `${phase}.1`, writes: filesOf({ prefix: `phase-${phase}`, count }) }),
	groupsOf = ({ steps, groupFileCap = 50 }) => deriveGroups({ steps, groupFileCap });

describe('the groups derived from the phases', () => {
	test('returns the first two phases in one group and the third in the next when the third would pass the cap', () => {
		expect(groupsOf({
			steps: [phaseStep({ phase: 1, count: 30 }), phaseStep({ phase: 2, count: 15 }), phaseStep({ phase: 3, count: 10 })]
		})).toEqual([{ name: 'A', steps: ['1.1', '2.1'] }, { name: 'B', steps: ['3.1'] }]);
	});

	test('returns one group when two phases that share five files write fifty files together', () => {
		const shared = filesOf({ prefix: 'shared', count: 5 });

		expect(groupsOf({
			steps: [
				{ step: '1.1', writes: [...filesOf({ prefix: 'one', count: 25 }), ...shared] },
				{ step: '2.1', writes: [...filesOf({ prefix: 'two', count: 20 }), ...shared] }
			]
		})).toEqual([{ name: 'A', steps: ['1.1', '2.1'] }]);
	});

	test('returns two groups when two phases write fifty-one distinct files', () => {
		expect(groupsOf({
			steps: [phaseStep({ phase: 1, count: 30 }), phaseStep({ phase: 2, count: 21 })]
		})).toEqual([{ name: 'A', steps: ['1.1'] }, { name: 'B', steps: ['2.1'] }]);
	});

	test('returns a phase larger than the cap alone in its group', () => {
		expect(groupsOf({
			steps: [phaseStep({ phase: 1, count: 60 }), phaseStep({ phase: 2, count: 5 })]
		})).toEqual([{ name: 'A', steps: ['1.1'] }, { name: 'B', steps: ['2.1'] }]);
	});

	test('returns phase 9 before phase 10, because phases compare as numbers', () => {
		expect(groupsOf({
			steps: [phaseStep({ phase: 10, count: 30 }), phaseStep({ phase: 9, count: 30 })]
		})).toEqual([{ name: 'A', steps: ['9.1'] }, { name: 'B', steps: ['10.1'] }]);
	});

	test('returns the names A to Z and then AA for twenty-seven groups', () => {
		const steps = Array.from({ length: 27 }, (unused, index) => phaseStep({ phase: index + 1, count: 50 }));

		expect(groupsOf({ steps }).map((group) => group.name))
			.toEqual([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'AA']);
	});

	test('returns the steps of a phase together when the cap is one and the phase writes one file', () => {
		expect(groupsOf({
			steps: [
				{ step: '1.1', writes: ['src/a.js'] },
				{ step: '1.2', writes: ['src/a.js'] },
				{ step: '2.1', writes: ['src/b.js'] }
			],
			groupFileCap: 1
		})).toEqual([{ name: 'A', steps: ['1.1', '1.2'] }, { name: 'B', steps: ['2.1'] }]);
	});

	test('returns the steps of a group in plan order', () => {
		expect(groupsOf({
			steps: [
				{ step: '1.2', writes: ['src/a.js'] },
				{ step: '1.1', writes: ['src/b.js'] },
				{ step: '2.1', writes: ['src/c.js'] }
			]
		})).toEqual([{ name: 'A', steps: ['1.2', '1.1', '2.1'] }]);
	});

	test('returns an empty array when the plan states no step', () => {
		expect(groupsOf({ steps: [] })).toEqual([]);
	});
});
