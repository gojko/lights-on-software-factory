import { describe, expect, jest, test } from '@jest/globals';

import { validatePlan } from '../../src/generator/validate-plan.js';

const planPath = 'plans/a-plan.md',
	numberedOf = (files) => files.map((file, index) => `${index + 1}. \`${file}\``),
	stepTextOf = ({ step, files = [`src/step-${step}.js`], note = '', used }) => [
		`#### Step ${step}: a step of the plan`,
		'',
		note,
		'**Files to create**: `none`',
		'',
		'**Files to modify**:',
		'',
		...numberedOf(files),
		'',
		'**Files to delete**: `none`',
		'',
		...used === undefined ? [] : ['**Files used**:', '', ...numberedOf(used), '']
	].join('\n'),
	inTheTree = () => true,
	defaultTransientDir = '/tmp/claude-transient',
	planTextOf = ({ steps, tail = '' }) => ['## Implementation Plan', '', ...steps, tail].join('\n'),
	faultsOfPlanText = ({ planText, block, pathExists = inTheTree, transientDir = defaultTransientDir }) =>
		validatePlan({ planPath, planText, block, groupFileCap: 50, pathExists, transientDir }),
	faultsOfPlan = ({ steps, block, tail = '', pathExists = inTheTree, transientDir }) =>
		faultsOfPlanText({ planText: planTextOf({ steps: steps.map(stepTextOf), tail }), block, pathExists, transientDir }),
	oneGroupOf = (steps) => ({ groups: [{ name: 'A', steps: steps.map((one) => one.step) }], dependencies: {} }),
	faultsOfSteps = ({ steps, tail = '', pathExists = inTheTree, transientDir }) =>
		faultsOfPlan({ steps, tail, pathExists, transientDir, block: oneGroupOf(steps) }),
	faultsOf = (block) => faultsOfPlan({
		steps: [...new Set(block.groups.flatMap((group) => group.steps))].map((step) => ({ step })),
		block
	});

describe('the faults of an execution block', () => {
	test('answers no fault when one group holds each step and each dependency points at an earlier group', () => {
		expect(faultsOf({
			groups: [
				{ name: 'A', steps: ['1.1', '1.2'] },
				{ name: 'B', steps: ['2.1'] }
			],
			dependencies: { '2.1': ['1.1', '1.2'] }
		})).toEqual([]);
	});

	test('answers no fault when the block states no group and no dependency', () => {
		expect(faultsOf({ groups: [], dependencies: {} })).toEqual([]);
	});

	test('answers a fault that names each group when two groups hold one step', () => {
		expect(faultsOf({
			groups: [
				{ name: 'A', steps: ['1.1'] },
				{ name: 'B', steps: ['1.1'] }
			],
			dependencies: {}
		})).toEqual([{ planPath, step: '1.1', fault: 'the groups "A" and "B" hold this step, and one group holds a step' }]);
	});

	test('answers one fault when three groups hold one step', () => {
		expect(faultsOf({
			groups: [
				{ name: 'A', steps: ['1.1'] },
				{ name: 'B', steps: ['1.1'] },
				{ name: 'C', steps: ['1.1'] }
			],
			dependencies: {}
		})).toEqual([{ planPath, step: '1.1', fault: 'the groups "A", "B" and "C" hold this step, and one group holds a step' }]);
	});

	test('answers a fault that names the plan file when a dependency names a step no group holds', () => {
		expect(faultsOf({
			groups: [{ name: 'A', steps: ['1.1'] }],
			dependencies: { '1.1': ['0.9'] }
		})).toEqual([{ planPath, step: '1.1', fault: 'this step waits for the step 0.9, and no group holds that step' }]);
	});

	test('answers a fault for the waiting step when no group holds it', () => {
		expect(faultsOf({
			groups: [{ name: 'A', steps: ['1.1'] }],
			dependencies: { '3.4': ['1.1'] }
		})).toEqual([{ planPath, step: '3.4', fault: 'this step states a dependency, and no group holds it' }]);
	});

	test('answers a fault that names the later group when a step waits for a step of a later group', () => {
		expect(faultsOf({
			groups: [
				{ name: 'A', steps: ['1.1'] },
				{ name: 'B', steps: ['2.1'] }
			],
			dependencies: { '1.1': ['2.1'] }
		})).toEqual([{ planPath, step: '1.1', fault: 'this step waits for the step 2.1 of the later group "B"' }]);
	});

	test('answers no fault when a step waits for a step of its own group', () => {
		expect(faultsOf({
			groups: [{ name: 'A', steps: ['1.1', '1.2'] }],
			dependencies: { '1.2': ['1.1'] }
		})).toEqual([]);
	});

	test('answers a fault that names the path when two steps wait for each other', () => {
		expect(faultsOf({
			groups: [{ name: 'A', steps: ['1.1', '1.2'] }],
			dependencies: { '1.1': ['1.2'], '1.2': ['1.1'] }
		})).toEqual([{ planPath, step: '1.1', fault: 'the dependencies make a cycle: 1.1 waits for 1.2 waits for 1.1' }]);
	});

	test('answers one fault for a cycle of three steps', () => {
		expect(faultsOf({
			groups: [{ name: 'A', steps: ['1.1', '1.2', '1.3'] }],
			dependencies: { '1.1': ['1.3'], '1.2': ['1.1'], '1.3': ['1.2'] }
		})).toEqual([{ planPath, step: '1.1', fault: 'the dependencies make a cycle: 1.1 waits for 1.3 waits for 1.2 waits for 1.1' }]);
	});

	test('answers a fault when a step waits for itself', () => {
		expect(faultsOf({
			groups: [{ name: 'A', steps: ['1.1'] }],
			dependencies: { '1.1': ['1.1'] }
		})).toEqual([{ planPath, step: '1.1', fault: 'the dependencies make a cycle: 1.1 waits for 1.1' }]);
	});

	test('answers a fault of each kind when the block holds more than one fault', () => {
		expect(faultsOf({
			groups: [
				{ name: 'A', steps: ['1.1', '1.2'] },
				{ name: 'B', steps: ['1.2', '2.1'] }
			],
			dependencies: { '1.1': ['2.1'], '2.1': ['9.9'] }
		})).toEqual([
			{ planPath, step: '1.2', fault: 'the groups "A" and "B" hold this step, and one group holds a step' },
			{ planPath, step: '2.1', fault: 'this step waits for the step 9.9, and no group holds that step' },
			{ planPath, step: '1.1', fault: 'this step waits for the step 2.1 of the later group "B"' },
			{ planPath, step: '', fault: 'the group "B" holds part of phase 1, and not the step "1.1"' }
		]);
	});
});

describe('the faults the block and the prose share', () => {
	test('answers a fault when the prose states a step and no group holds it', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1' }, { step: '1.2' }],
			block: { groups: [{ name: 'A', steps: ['1.1'] }], dependencies: {} }
		})).toEqual([{ planPath, step: '1.2', fault: 'the prose states this step, and no group of the execution block holds it' }]);
	});

	test('answers a fault when a group holds a step and the prose states no heading for it', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1' }],
			block: { groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: {} }
		})).toEqual([{ planPath, step: '1.2', fault: 'a group of the execution block holds this step, and the prose states no step heading for it' }]);
	});
});

describe('the stated step count', () => {
	test('answers no fault when the stated count is the count of the step headings', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1' }, { step: '1.2' }], tail: '**Total**: 1 phase, 2 steps.' })).toEqual([]);
	});

	test('answers a fault when the stated count is not the count of the step headings', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1' }, { step: '1.2' }], tail: '**Total**: 1 phase, 3 steps.' }))
			.toEqual([{ planPath, step: '', fault: 'the plan states 3 steps, and the count of the step headings is 2' }]);
	});

	test('answers a fault when the plan marks the whole total line and the count disagrees', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1' }], tail: '**Total: 2 phases, 4 steps.**' }))
			.toEqual([{ planPath, step: '', fault: 'the plan states 4 steps, and the count of the step headings is 1' }]);
	});

	test('answers no fault when the plan states no total', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1' }] })).toEqual([]);
	});
});

describe('the commands a step body names', () => {
	test('answers a fault that names the command when a step body names a make goal', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1', note: 'The step proves with `make e2e-test`.\n' }] }))
			.toEqual([{ planPath, step: '1.1', fault: 'this step names the command "make e2e-test", and a step of a plan runs no build tool' }]);
	});

	test('answers a fault for each command when a step body names two make goals', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1', note: 'It runs `make test` and then `make lint`.\n' }] })).toEqual([
			{ planPath, step: '1.1', fault: 'this step names the command "make test", and a step of a plan runs no build tool' },
			{ planPath, step: '1.1', fault: 'this step names the command "make lint", and a step of a plan runs no build tool' }
		]);
	});

	test('answers no fault when a step body uses the word make in a sentence', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1', note: 'The worker must make a decision about `resolve-depth.js` here.\n' }] })).toEqual([]);
	});
});

describe('the files two steps of one stage write', () => {
	const sharedFile = 'src/shared.js',
		twoWriters = [{ step: '1.1', files: [sharedFile] }, { step: '1.2', files: [sharedFile] }];

	test('answers a fault that names the file when two steps of one stage write it', () => {
		expect(faultsOfPlan({
			steps: twoWriters,
			block: { groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: {} }
		})).toEqual([{ planPath, step: '1.1', fault: 'the steps "1.1" and "1.2" of one stage of the group "A" write the file "src/shared.js"' }]);
	});

	test('answers no fault when a dependency puts the two writers in different stages', () => {
		expect(faultsOfPlan({
			steps: twoWriters,
			block: { groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: { '1.2': ['1.1'] } }
		})).toEqual([]);
	});

	test('answers no fault when the two writers sit in different groups', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1', files: [sharedFile] }, { step: '2.1', files: [sharedFile] }],
			block: { groups: [{ name: 'A', steps: ['1.1'] }, { name: 'B', steps: ['2.1'] }], dependencies: {} }
		})).toEqual([]);
	});

	test('answers the cycle fault alone when the group of the two writers holds a cycle', () => {
		expect(faultsOfPlan({
			steps: twoWriters,
			block: { groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: { '1.1': ['1.2'], '1.2': ['1.1'] } }
		})).toEqual([{ planPath, step: '1.1', fault: 'the dependencies make a cycle: 1.1 waits for 1.2 waits for 1.1' }]);
	});
});

describe('the file boundary of a step', () => {
	test('answers a fault when a step names no file in its three lists', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1', files: [] }] }))
			.toEqual([{ planPath, step: '1.1', fault: 'this step names no file in its three file lists' }]);
	});

	test('answers a fault that names the absent heading when a step states fewer than three file headings', () => {
		expect(faultsOfPlanText({
			planText: planTextOf({ steps: ['#### Step 1.1: a step of the plan\n\n**Files to create**: `none`\n\n**Files to modify**: `src/one.js`\n'] }),
			block: { groups: [{ name: 'A', steps: ['1.1'] }], dependencies: {} }
		})).toEqual([{ planPath, step: '1.1', fault: 'this step states no "Files to delete" heading' }]);
	});
});

describe('a line number a step names in a file an earlier step writes', () => {
	const reader = (note) => ({ step: '2.1', files: ['src/other.js'], note }),
		twoGroups = { groups: [{ name: 'A', steps: ['1.1'] }, { name: 'B', steps: ['2.1'] }], dependencies: { '2.1': ['1.1'] } };

	test('answers a fault when a later step names a line of a file an earlier group writes', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1', files: ['tests/page.test.js'] }, reader('The case at `tests/page.test.js:1439` states the new words.\n')],
			block: twoGroups
		})).toEqual([{
			planPath,
			step: '2.1',
			fault: 'this step names the line "tests/page.test.js:1439", and the earlier step 1.1 writes that file, so the line drifts before this step reads it'
		}]);
	});

	test('answers a fault when the step names the file by its base name alone', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1', files: ['web/tests/page.test.js'] }, reader('The case at `page.test.js:1439` states the new words.\n')],
			block: twoGroups
		})).toEqual([{
			planPath,
			step: '2.1',
			fault: 'this step names the line "page.test.js:1439", and the earlier step 1.1 writes that file, so the line drifts before this step reads it'
		}]);
	});

	test('answers one fault for a file, whatever the count of the lines the step names of it', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1', files: ['tests/page.test.js'] }, reader('The cases at `tests/page.test.js:1439`, `tests/page.test.js:1592` and `tests/page.test.js:1700`.\n')],
			block: twoGroups
		})).toHaveLength(1);
	});

	test('answers a fault when the writer is an earlier STAGE of the same group', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1', files: ['tests/page.test.js'] }, { step: '1.2', files: ['src/other.js'], note: 'The case at `tests/page.test.js:12`.\n' }],
			block: { groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies: { '1.2': ['1.1'] } }
		})).toEqual([{
			planPath,
			step: '1.2',
			fault: 'this step names the line "tests/page.test.js:12", and the earlier step 1.1 writes that file, so the line drifts before this step reads it'
		}]);
	});

	test('answers no fault when the step names a line of a file it writes itself', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1', files: ['tests/page.test.js'], note: 'The case at `tests/page.test.js:12` is kept.\n' }] })).toEqual([]);
	});

	test('answers no fault when no step writes the file the line is in', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1', note: 'The rule at `src/read-only.js:12` states the key.\n' }] })).toEqual([]);
	});

	test('answers no fault when the writer runs in a LATER group, because the line is still true when this step reads it', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1', files: ['src/other.js'], note: 'The case at `tests/page.test.js:12`.\n' }, { step: '2.1', files: ['tests/page.test.js'] }],
			block: { groups: [{ name: 'A', steps: ['1.1'] }, { name: 'B', steps: ['2.1'] }], dependencies: { '2.1': ['1.1'] } }
		})).toEqual([]);
	});

	test('answers no fault for a step body that names a file and no line of it', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1', files: ['tests/page.test.js'] }, { ...reader('`tests/page.test.js` states the new words.\n'), used: ['tests/page.test.js'] }],
			block: twoGroups
		})).toEqual([]);
	});
});

describe('a path that a step body names', () => {
	test('answers a fault that names the plan file when a step names a path that an earlier step writes and does not list it', () => {
		expect(faultsOfSteps({
			steps: [
				{ step: '1.1', files: ['src/format-salutation.js'] },
				{ step: '1.2', note: 'The greeting calls `src/format-salutation.js`.\n' }
			]
		})).toEqual([{
			planPath,
			step: '1.2',
			fault: 'this step names the file "src/format-salutation.js", which the earlier step 1.1 writes, and its "Files used" list does not name "src/format-salutation.js"'
		}]);
	});
});

describe('a step number that is not digits and dots', () => {
	const faultsOfNumber = (step) => faultsOfPlan({
			steps: [{ step }],
			block: { groups: [{ name: 'A', steps: [step] }], dependencies: {} }
		}),
		proseFaultOf = (step) => ({ planPath, step, fault: 'the prose states this step number, and a step number holds digits and dots alone' }),
		groupFaultOf = (step) => ({ planPath, step, fault: 'the group "A" holds this step number, and a step number holds digits and dots alone' }),
		dependencyFaultOf = (step) => ({ planPath, step, fault: 'the dependencies name this step number, and a step number holds digits and dots alone' }),
		dependencyFaultsOf = (dependencies) => faultsOfPlan({
			steps: [{ step: '1.1' }, { step: '1.2' }],
			block: { groups: [{ name: 'A', steps: ['1.1', '1.2'] }], dependencies }
		}).filter(({ fault }) => fault.startsWith('the dependencies name'));

	test('answers a fault of the prose when a step heading states such a number', () => {
		expect(faultsOfNumber('2a.1')).toContainEqual(proseFaultOf('2a.1'));
	});

	test('answers a fault that names the group when a group holds such a number', () => {
		expect(faultsOfNumber('2a.1')).toContainEqual(groupFaultOf('2a.1'));
	});

	test('answers one fault for each place that states the number and never two for one place', () => {
		expect(faultsOfNumber('2a.1')).toEqual([groupFaultOf('2a.1'), proseFaultOf('2a.1')]);
	});

	test('answers a fault of the dependencies when a key states such a number', () => {
		expect(dependencyFaultsOf({ '2a.1': ['1.1'] })).toEqual([dependencyFaultOf('2a.1')]);
	});

	test('answers a fault of the dependencies when a value names such a number', () => {
		expect(dependencyFaultsOf({ '1.2': ['2a.1'] })).toEqual([dependencyFaultOf('2a.1')]);
	});

	test('answers one fault of the dependencies when a key and a value state one such number', () => {
		expect(dependencyFaultsOf({ '1.2': ['2a.1'], '2a.1': ['1.1'] })).toEqual([dependencyFaultOf('2a.1')]);
	});

	test('answers no fault when a block of the Progress section records such a number as done, because no program reads that section', () => {
		expect(faultsOfPlan({
			steps: [{ step: '1.1' }],
			block: { groups: [{ name: 'A', steps: ['1.1'] }], dependencies: {} },
			tail: ['## Progress', '', '### Step 2a.1: a step of the plan', '', '**Done**', ''].join('\n')
		})).toEqual([]);
	});

	test('answers no fault for a number whose second part is two digits', () => {
		expect(faultsOfNumber('1.10')).toEqual([]);
	});

	test('answers no fault for a number of one part', () => {
		expect(faultsOfNumber('2')).toEqual([]);
	});

	test('answers a fault when the number ends with a dot', () => {
		expect(faultsOfNumber('1.1.')).toContainEqual(groupFaultOf('1.1.'));
	});

	test('answers a fault when the number holds a dash', () => {
		expect(faultsOfNumber('1-1')).toContainEqual(groupFaultOf('1-1'));
	});
});

describe('a group that holds part of a phase', () => {
	test('answers a fault that names the group, the phase and the steps it leaves out when a group holds part of a phase', () => {
		expect(faultsOf({
			groups: [
				{ name: 'A', steps: ['1.1'] },
				{ name: 'B', steps: ['2.1', '2.2'] },
				{ name: 'C', steps: ['2.3', '2.4'] }
			],
			dependencies: {}
		})).toEqual([
			{ planPath, step: '', fault: 'the group "B" holds part of phase 2, and not the steps "2.3" and "2.4"' },
			{ planPath, step: '', fault: 'the group "C" holds part of phase 2, and not the steps "2.1" and "2.2"' }
		]);
	});

	test('answers no fault when each group holds whole phases', () => {
		expect(faultsOf({
			groups: [
				{ name: 'A', steps: ['1.1', '1.2'] },
				{ name: 'B', steps: ['2.1', '2.2', '3.1'] }
			],
			dependencies: {}
		})).toEqual([]);
	});

	test('answers the fault of the stated step alone when no group holds a step of the phase', () => {
		expect(faultsOfPlan({
			steps: [{ step: '2.1' }, { step: '2.2' }, { step: '2.3' }],
			block: { groups: [{ name: 'A', steps: ['2.1', '2.2'] }], dependencies: {} }
		})).toEqual([{ planPath, step: '2.3', fault: 'the prose states this step, and no group of the execution block holds it' }]);
	});
});

describe('a step under the heading of a phase', () => {
	const faultsUnder = (lines) => faultsOfPlanText({
		planText: planTextOf({ steps: lines }),
		block: { groups: [{ name: 'A', steps: ['1.1', '2.1', '2.2', '2.3'].filter((step) => lines.some((line) => line.includes(`Step ${step}:`))) }], dependencies: {} }
	});

	test('answers a fault when a step is under the heading of another phase', () => {
		expect(faultsUnder(['### Phase 3: the third phase\n', stepTextOf({ step: '2.3' })]))
			.toEqual([{ planPath, step: '2.3', fault: 'this step is under the heading of phase 3, and its number states phase 2' }]);
	});

	test('answers no fault when a step is under no phase heading', () => {
		expect(faultsUnder([stepTextOf({ step: '2.3' })])).toEqual([]);
	});

	test('answers no fault when each step is under the nearest heading of its own phase', () => {
		expect(faultsUnder([
			'### Phase 1: the first phase\n',
			stepTextOf({ step: '1.1' }),
			'#### Phase 1 Outcome\n',
			'### Phase 2: the second phase\n',
			stepTextOf({ step: '2.1' })
		])).toEqual([]);
	});

	test('answers no fault when a phase heading of another number sits inside a code fence', () => {
		expect(faultsUnder([
			'### Phase 2: the second phase\n',
			stepTextOf({ step: '2.1', note: '```markdown\n### Phase 3: an example\n```\n' }),
			stepTextOf({ step: '2.2' })
		])).toEqual([]);
	});
});

describe('a group of two or more phases that writes more files than the cap', () => {
	const filesOf = ({ prefix, count }) => Array.from({ length: count }, (unused, index) => `src/${prefix}/file-${index}.js`),
		faultsOfGroup = (steps) => faultsOfSteps({ steps });

	test('answers a fault that names the group, its phases, its file count and the cap when two phases write 55 files', () => {
		expect(faultsOfGroup([
			{ step: '1.1', files: filesOf({ prefix: 'one', count: 30 }) },
			{ step: '2.1', files: filesOf({ prefix: 'two', count: 25 }) }
		])).toEqual([{
			planPath,
			step: '',
			fault: 'the group "A" holds the phases 1 and 2, which write 55 files, more than the cap of 50 files (CLAUDE_WORKFLOW_GROUP_FILES)'
		}]);
	});

	test('answers a fault that lists three phases in ascending number', () => {
		expect(faultsOfGroup([
			{ step: '4.1', files: filesOf({ prefix: 'four', count: 30 }) },
			{ step: '5.1', files: filesOf({ prefix: 'five', count: 20 }) },
			{ step: '8.1', files: filesOf({ prefix: 'eight', count: 18 }) }
		])).toEqual([{
			planPath,
			step: '',
			fault: 'the group "A" holds the phases 4, 5 and 8, which write 68 files, more than the cap of 50 files (CLAUDE_WORKFLOW_GROUP_FILES)'
		}]);
	});

	test('answers no fault when one phase alone writes 60 files', () => {
		expect(faultsOfGroup([
			{ step: '1.1', files: filesOf({ prefix: 'one', count: 30 }) },
			{ step: '1.2', files: filesOf({ prefix: 'two', count: 30 }) }
		])).toEqual([]);
	});

	test('answers no fault when two phases write 50 distinct files, the cap itself', () => {
		expect(faultsOfGroup([
			{ step: '1.1', files: filesOf({ prefix: 'one', count: 25 }) },
			{ step: '2.1', files: filesOf({ prefix: 'two', count: 25 }) }
		])).toEqual([]);
	});

	test('answers no fault when two phases share one file and write 50 distinct files, because the shared file counts once', () => {
		expect(faultsOfPlan({
			steps: [
				{ step: '1.1', files: [...filesOf({ prefix: 'one', count: 29 }), 'src/shared.js'] },
				{ step: '2.1', files: [...filesOf({ prefix: 'two', count: 20 }), 'src/shared.js'] }
			],
			block: { groups: [{ name: 'A', steps: ['1.1', '2.1'] }], dependencies: { '2.1': ['1.1'] } }
		})).toEqual([]);
	});
});

describe('the files a step uses', () => {
	const notInTheTree = () => false;

	test('answers a fault that names the file and the writer when a step uses a file that a step of a later phase writes', () => {
		expect(faultsOfSteps({
			steps: [
				{ step: '1.2', used: ['src/format-salutation.js'] },
				{ step: '2.1', files: ['src/format-salutation.js'] }
			]
		})).toEqual([{ planPath, step: '1.2', fault: 'this step uses the file "src/format-salutation.js", and the step 2.1 of the later phase 2 writes it' }]);
	});

	test('answers a fault when a step uses a path that is not in the tree and that no step writes', () => {
		expect(faultsOfSteps({
			steps: [{ step: '2.1' }, { step: '3.1', used: ['src/fromat-greeting.js'] }],
			pathExists: notInTheTree
		})).toEqual([{
			planPath,
			step: '3.1',
			fault: 'this step uses the file "src/fromat-greeting.js", which is not in the tree, and no step of this phase or of an earlier phase writes it'
		}]);
	});

	test('answers no fault when a step uses a path that a step of an earlier phase creates', () => {
		expect(faultsOfSteps({
			steps: [{ step: '2.1', files: ['src/format-salutation.js'] }, { step: '3.1', used: ['src/format-salutation.js'] }],
			pathExists: notInTheTree
		})).toEqual([]);
	});

	test('answers no fault when a step uses a path that is in the tree and that no step writes', () => {
		expect(faultsOfSteps({ steps: [{ step: '1.1', used: ['package.json'] }] })).toEqual([]);
	});

	test('answers the later-phase fault alone when only a later phase writes a path that is not in the tree', () => {
		expect(faultsOfSteps({
			steps: [{ step: '1.2', used: ['src/format-salutation.js'] }, { step: '2.1', files: ['src/format-salutation.js'] }],
			pathExists: notInTheTree
		})).toEqual([{ planPath, step: '1.2', fault: 'this step uses the file "src/format-salutation.js", and the step 2.1 of the later phase 2 writes it' }]);
	});

	test('asks the tree about the used path through the port it is given', () => {
		const pathExists = jest.fn(() => true);

		faultsOfSteps({ steps: [{ step: '1.1', used: ['package.json'] }], pathExists });

		expect(pathExists).toHaveBeenCalledWith('package.json');
	});

	describe('a marker in the transient directory', () => {
		const marker = '/tmp/claude-transient/plan-mail-domain/ses-domain.json',
			readerOfMarker = [{ step: '4.2' }, { step: '4.4', used: [marker] }],
			markerFault = {
				planPath,
				step: '4.4',
				fault: 'this step uses the marker "/tmp/claude-transient/plan-mail-domain/ses-domain.json", and no step of this phase or of an earlier phase writes it'
			},
			absentFault = {
				planPath,
				step: '4.4',
				fault: 'this step uses the file "/tmp/claude-transient/plan-mail-domain/ses-domain.json", which is not in the tree, and no step of this phase or of an earlier phase writes it'
			};

		test('answers the fault of the marker alone when a step uses a marker that no step writes and that is not on disk', () => {
			expect(faultsOfSteps({ steps: readerOfMarker, pathExists: notInTheTree })).toEqual([markerFault]);
		});

		test('answers the fault of the marker when an earlier run left the marker on disk', () => {
			expect(faultsOfSteps({ steps: readerOfMarker, pathExists: inTheTree })).toEqual([markerFault]);
		});

		test('does not ask the tree about a used marker', () => {
			const pathExists = jest.fn(() => true);

			faultsOfSteps({ steps: readerOfMarker, pathExists });

			expect(pathExists).not.toHaveBeenCalledWith(marker);
		});

		test('answers the fault of an absent used path for a path under the default directory when the transient directory is moved', () => {
			expect(faultsOfSteps({ steps: readerOfMarker, pathExists: notInTheTree, transientDir: '/var/tmp/ct' })).toEqual([absentFault]);
		});

		test('answers the fault of an absent used path for a marker when no transient directory is given', () => {
			expect(validatePlan({
				planPath,
				planText: planTextOf({ steps: readerOfMarker.map(stepTextOf) }),
				block: oneGroupOf(readerOfMarker),
				groupFileCap: 50,
				pathExists: notInTheTree
			})).toEqual([absentFault]);
		});
	});
});

describe('the plan that passes every check', () => {
	const planText = [
		'# A plan of the readers',
		'',
		'## Implementation Plan',
		'',
		'#### Step 1.1: The first reader',
		'',
		'**Goal**: the reader answers the steps of a plan.',
		'',
		'**Files to create**:',
		'',
		'1. `src/generator/read-one.js`',
		'2. `tests/generator/read-one.test.js`',
		'',
		'**Files to modify**: `none`',
		'',
		'**Files to delete**: `none`',
		'',
		'---',
		'',
		'#### Step 1.2: The second reader',
		'',
		'**Goal**: the reader answers the groups of a plan.',
		'',
		'**Files to create**:',
		'',
		'1. `src/generator/read-two.js`',
		'2. `tests/generator/read-two.test.js`',
		'',
		'**Files to modify**: `none`',
		'',
		'**Files to delete**: `none`',
		'',
		'---',
		'',
		'#### Step 2.1: The writer',
		'',
		'**Goal**: the writer answers the whole text of the script.',
		'',
		'**Files to create**:',
		'',
		'1. `src/generator/write-one.js`',
		'',
		'**Files to modify**: `none`',
		'',
		'**Files to delete**: `none`',
		'',
		'---',
		'',
		'**Total**: 1 phase, 3 steps.',
		'',
		'## Progress',
		'',
		'### Step 1.1: The first reader',
		'',
		'**Done**',
		''
	].join('\n');

	const block = {
		groups: [
			{ name: 'The readers', steps: ['1.1', '1.2'] },
			{ name: 'The writer', steps: ['2.1'] }
		],
		dependencies: { '1.2': ['1.1'], '2.1': ['1.1', '1.2'] }
	};

	test('answers no fault for a plan whose sidecar, prose and count all agree', () => {
		expect(validatePlan({ planPath, planText, block, groupFileCap: 50, pathExists: inTheTree })).toEqual([]);
	});
});
