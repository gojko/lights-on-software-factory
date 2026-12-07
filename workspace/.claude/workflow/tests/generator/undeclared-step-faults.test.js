import { describe, expect, test } from '@jest/globals';

import { undeclaredStepFaults } from '../../src/generator/undeclared-step-faults.js';

const numberedOf = (files) => files.map((file, index) => `${index + 1}. \`${file}\``),
	stepOf = ({ step, files = [`src/step-${step}.js`], note = '', used }) => ({
		step,
		body: [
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
		].join('\n')
	}),
	faultsOfSteps = (steps) => undeclaredStepFaults({ steps: steps.map(stepOf) }),
	faultOf = ({ step, named }) => ({ step, fault: `this step names the step ${named}, which comes earlier, and it neither writes nor uses a file of that step` });

describe('a step number of an earlier step', () => {
	test('answers a fault that names the step when a step names an earlier step and uses none of its files', () => {
		expect(faultsOfSteps([
			{ step: '12.5', files: ['ci-build/buildspec-deploy.yml'] },
			{ step: '12.9', files: ['ci-build/cloudformation/app.yml'], note: 'The deploy action runs with its buildspec of Step 12.5 and `ENVIRONMENT`.\n' }
		])).toEqual([faultOf({ step: '12.9', named: '12.5' })]);
	});

	test('answers a fault for the number that directly follows the word Steps', () => {
		expect(faultsOfSteps([
			{ step: '1.1' },
			{ step: '1.2' },
			{ step: '1.3', note: 'It takes the readers of Steps 1.1 and 1.2.\n' }
		])).toEqual([faultOf({ step: '1.3', named: '1.1' })]);
	});

	test('answers a fault when a line break is between the word and the number', () => {
		expect(faultsOfSteps([
			{ step: '1.1' },
			{ step: '1.2', note: 'It reads the variables of Step\n  1.1 with `RECIPIENT`.\n' }
		])).toEqual([faultOf({ step: '1.2', named: '1.1' })]);
	});

	test('answers one fault for a step when the body names it two times', () => {
		expect(faultsOfSteps([
			{ step: '1.1' },
			{ step: '1.2', note: 'It reads the variables of Step 1.1. The bundle of Step 1.1 is the input.\n' }
		])).toEqual([faultOf({ step: '1.2', named: '1.1' })]);
	});

	test('answers no fault when the step uses a file of the earlier step', () => {
		expect(faultsOfSteps([
			{ step: '12.5', files: ['ci-build/buildspec-deploy.yml', 'ci-build/buildspec-test.yml'] },
			{ step: '12.9', note: 'The deploy action runs with its buildspec of Step 12.5.\n', used: ['ci-build/buildspec-test.yml'] }
		])).toEqual([]);
	});

	test('answers no fault when the two steps write one file', () => {
		expect(faultsOfSteps([
			{ step: '12.5', files: ['ci-build/cloudformation/app.yml'] },
			{ step: '12.9', files: ['ci-build/cloudformation/app.yml'], note: 'It adds an action beside the one of Step 12.5.\n' }
		])).toEqual([]);
	});

	test('answers no fault when the step names a later step', () => {
		expect(faultsOfSteps([
			{ step: '1.1', note: 'Step 1.2 reads this module.\n' },
			{ step: '1.2' }
		])).toEqual([]);
	});

	test('answers no fault when the step names itself', () => {
		expect(faultsOfSteps([{ step: '1.1', note: 'The tests of Step 1.1 come first.\n' }])).toEqual([]);
	});

	test('answers no fault when the number is not a step of the plan', () => {
		expect(faultsOfSteps([
			{ step: '1.1' },
			{ step: '1.2', note: 'In "its buildspec of Step 12.5", the number is `12.5`.\n' }
		])).toEqual([]);
	});

	test('answers no fault when the number of a step is only the start of a longer number', () => {
		expect(faultsOfSteps([
			{ step: '1.1' },
			{ step: '1.2', note: 'The form of Step 1.10 of another plan.\n' }
		])).toEqual([]);
	});

	test('answers no fault when the word is not Step with a capital letter', () => {
		expect(faultsOfSteps([
			{ step: '1.1' },
			{ step: '1.2', note: 'The step 1.1 of the plan and the Stepper 1.1 of the tool.\n' }
		])).toEqual([]);
	});
});
