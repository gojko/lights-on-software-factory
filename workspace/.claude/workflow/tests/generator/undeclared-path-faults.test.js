import { describe, expect, test } from '@jest/globals';

import { undeclaredPathFaults } from '../../src/generator/undeclared-path-faults.js';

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
	faultsOfSteps = (steps) => undeclaredPathFaults({ steps: steps.map(stepOf) }),
	salutation = 'src/format-salutation.js',
	formatter = 'ci-build/pipeline-notification-formatter/src/lambda.js';

describe('a path that an earlier step writes', () => {
	test('answers a fault that names the file and the writer when a step names a path that an earlier step writes', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [salutation] },
			{ step: '1.2', note: `The greeting calls \`${salutation}\`.\n` }
		])).toEqual([{
			step: '1.2',
			fault: 'this step names the file "src/format-salutation.js", which the earlier step 1.1 writes, and its "Files used" list does not name "src/format-salutation.js"'
		}]);
	});

	test('answers a fault when a step names the path relative to its own directory', () => {
		expect(faultsOfSteps([
			{ step: '13.3', files: [formatter] },
			{ step: '13.4', files: ['ci-build/cloudformation/app.yml'], note: 'It bundles `../pipeline-notification-formatter/src/lambda.js` with esbuild.\n' }
		])).toEqual([{
			step: '13.4',
			fault: 'this step names the file "../pipeline-notification-formatter/src/lambda.js", which the earlier step 13.3 writes, and its "Files used" list does not name "ci-build/pipeline-notification-formatter/src/lambda.js"'
		}]);
	});

	test('answers a fault when a step names the path from a directory below the project root without dot segments', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [formatter] },
			{ step: '1.2', note: 'It bundles `pipeline-notification-formatter/src/lambda.js`.\n' }
		])).toEqual([{
			step: '1.2',
			fault: 'this step names the file "pipeline-notification-formatter/src/lambda.js", which the earlier step 1.1 writes, and its "Files used" list does not name "ci-build/pipeline-notification-formatter/src/lambda.js"'
		}]);
	});

	test('answers a fault when a step names a file of the project root that an earlier step writes', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: ['makefile'] },
			{ step: '1.2', note: 'The goal of the `makefile` runs the tests.\n' }
		])).toEqual([{
			step: '1.2',
			fault: 'this step names the file "makefile", which the earlier step 1.1 writes, and its "Files used" list does not name "makefile"'
		}]);
	});

	test('answers a fault that names the nearest earlier writer when two earlier steps write the file', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [salutation] },
			{ step: '1.2', files: [salutation] },
			{ step: '1.3', note: `The greeting calls \`${salutation}\`.\n` }
		])).toEqual([{
			step: '1.3',
			fault: 'this step names the file "src/format-salutation.js", which the earlier step 1.2 writes, and its "Files used" list does not name "src/format-salutation.js"'
		}]);
	});

	test('answers one fault for a file, with the first token, when the body names it two times', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [formatter] },
			{ step: '1.2', note: `It reads \`${formatter}\` and bundles \`../pipeline-notification-formatter/src/lambda.js\`.\n` }
		])).toEqual([{
			step: '1.2',
			fault: 'this step names the file "ci-build/pipeline-notification-formatter/src/lambda.js", which the earlier step 1.1 writes, and its "Files used" list does not name "ci-build/pipeline-notification-formatter/src/lambda.js"'
		}]);
	});

	test('answers no fault when the step lists the path under Files used', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [salutation] },
			{ step: '1.2', note: `The greeting calls \`${salutation}\`.\n`, used: [salutation] }
		])).toEqual([]);
	});

	test('answers no fault when the step writes the path itself', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [salutation] },
			{ step: '1.2', files: [salutation], note: `The step changes \`${salutation}\` again.\n` }
		])).toEqual([]);
	});

	test('answers no fault when only a later step writes the path', () => {
		expect(faultsOfSteps([
			{ step: '1.1', note: `The greeting will call \`${salutation}\`.\n` },
			{ step: '1.2', files: [salutation] }
		])).toEqual([]);
	});

	test('answers no fault when the token names a line of the file', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [salutation] },
			{ step: '1.2', note: `The case at \`${salutation}:12\` states the words.\n` }
		])).toEqual([]);
	});

	test('answers no fault when a token with no slash is only the base name of the path', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: [salutation] },
			{ step: '1.2', note: 'Follow the form of `format-salutation.js`.\n' }
		])).toEqual([]);
	});

	test('answers no fault when the path ends with the token in the middle of a directory name', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: ['ci-build/my-formatter/src/lambda.js'] },
			{ step: '1.2', note: 'It bundles `../formatter/src/lambda.js`.\n' }
		])).toEqual([]);
	});

	test('answers no fault when no step writes the path the token names', () => {
		expect(faultsOfSteps([
			{ step: '1.1' },
			{ step: '1.2', note: 'The rule of `src/read-only.js` states the key.\n' }
		])).toEqual([]);
	});

	test('answers no fault when the token is a whole command that holds the path', () => {
		expect(faultsOfSteps([
			{ step: '1.1', files: ['tests/format-salutation.test.js'] },
			{ step: '1.2', note: '**Verification**: `jest tests/format-salutation.test.js`\n' }
		])).toEqual([]);
	});
});
