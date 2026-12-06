import { describe, expect, test } from '@jest/globals';

import { deriveExecutionPlan } from '../../src/generator/derive-execution-plan.js';

const stepTextOf = ({ step, create = 'none', modify = 'none', used }) => [
		`#### Step ${step}: a step of the plan`,
		'',
		`**Files to create**: \`${create}\``,
		'',
		`**Files to modify**: \`${modify}\``,
		'',
		'**Files to delete**: `none`',
		'',
		...used === undefined ? [] : [`**Files used**: \`${used}\``, ''],
		'---',
		''
	].join('\n'),
	planTextOf = (steps) => ['# A plan', '', '## Implementation Plan', '', ...steps].join('\n'),
	THREE_STEPS = planTextOf([
		stepTextOf({ step: '1.1', modify: 'src/a.js' }),
		stepTextOf({ step: '1.2', modify: 'src/a.js' }),
		stepTextOf({ step: '2.1', create: 'src/b.js', used: 'src/a.js' })
	]),
	DEPENDENCIES = { '1.2': ['1.1'], '2.1': ['1.1', '1.2'] };

describe('the execution plan derived from a plan text', () => {
	test('returns one group and the dependencies of the shared and the used file when the cap holds every file', () => {
		expect(deriveExecutionPlan({ planText: THREE_STEPS, groupFileCap: 50 })).toEqual({
			groups: [{ name: 'A', steps: ['1.1', '1.2', '2.1'] }],
			dependencies: DEPENDENCIES
		});
	});

	test('returns one group for each phase and the same dependencies when the cap is one file', () => {
		expect(deriveExecutionPlan({ planText: THREE_STEPS, groupFileCap: 1 })).toEqual({
			groups: [{ name: 'A', steps: ['1.1', '1.2'] }, { name: 'B', steps: ['2.1'] }],
			dependencies: DEPENDENCIES
		});
	});

	test('returns no dependency key for a step that states no file heading', () => {
		expect(deriveExecutionPlan({
			planText: planTextOf([
				stepTextOf({ step: '1.1', modify: 'src/a.js' }),
				'#### Step 1.2: a step with no file heading\n\n**Goal**: something.\n'
			]),
			groupFileCap: 50
		})).toEqual({ groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: {} });
	});

	test('returns no group and no dependency for a plan text with no Implementation Plan section', () => {
		expect(deriveExecutionPlan({ planText: '# A plan\n\n## Problem\n\nSomething.\n', groupFileCap: 50 }))
			.toEqual({ groups: [], dependencies: {} });
	});
});
