import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, test } from '@jest/globals';

import { answerOf } from '../../bin/write-sidecar.js';
import { streamsOf } from '../../src/generator/streams-of.js';

const DIRECTORY = mkdtempSync(join(tmpdir(), 'write-sidecar-bin-')),
	stepTextOf = ({ step, create = 'none', modify = 'none', used }) => [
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
	PLAN_TEXT = ['## Implementation Plan', '', ...[
		stepTextOf({ step: '1.1', modify: 'src/a.js' }),
		stepTextOf({ step: '1.2', modify: 'src/a.js' }),
		stepTextOf({ step: '2.1', create: 'src/b.js', used: 'src/a.js' })
	]].join('\n'),
	DEPENDENCIES = { '1.2': ['1.1'], '2.1': ['1.1', '1.2'] },
	DERIVED = { groups: [{ name: 'A', steps: ['1.1', '1.2', '2.1'] }], dependencies: DEPENDENCIES },
	SPLIT_BY_HAND = { groups: [{ name: 'A', steps: ['1.1', '1.2'] }, { name: 'B', steps: ['2.1'] }], dependencies: DEPENDENCIES },
	sidecarPathOf = (planPath) => `${planPath.slice(0, -'.md'.length)}.plan.json`,
	tabbedTextOf = (plan) => `${JSON.stringify(plan, null, '\t')}\n`,
	planAt = ({ text = PLAN_TEXT, sidecar } = {}) => {
		const path = join(DIRECTORY, `plan-${randomUUID()}.md`);

		writeFileSync(path, text);
		if (sidecar !== undefined) {
			writeFileSync(sidecarPathOf(path), sidecar);
		}
		return path;
	},
	sidecarTextOf = (planPath) => readFileSync(sidecarPathOf(planPath), 'utf8'),
	runOf = (given) => streamsOf(answerOf(given));

afterAll(() => {
	rmSync(DIRECTORY, { recursive: true, force: true });
});

describe('bin/write-sidecar.js, given the plan path', () => {
	describe('a plan with no sidecar', () => {
		test('writes the derived plan as JSON indented with tabs and a last newline', () => {
			const plan = planAt();

			runOf([plan]);

			expect(sidecarTextOf(plan)).toEqual(tabbedTextOf(DERIVED));
		});

		test('prints the sidecar path and exits zero', () => {
			const plan = planAt();

			expect(runOf([plan])).toEqual({ stdout: `${sidecarPathOf(plan)}\n`, stderr: '', status: 0 });
		});
	});

	describe('a plan whose sidecar holds the derived plan in other text', () => {
		const compact = JSON.stringify({ dependencies: { '2.1': ['1.2', '1.1'], '1.2': ['1.1'] }, groups: DERIVED.groups });

		test('says that the sidecar agrees with the plan and exits zero', () => {
			const plan = planAt({ sidecar: compact });

			expect(runOf([plan])).toEqual({ stdout: `${sidecarPathOf(plan)} agrees with ${plan}\n`, stderr: '', status: 0 });
		});

		test('keeps the text of the sidecar', () => {
			const plan = planAt({ sidecar: compact });

			runOf([plan]);

			expect(sidecarTextOf(plan)).toEqual(compact);
		});
	});

	describe('a plan whose sidecar a person split into two groups of whole phases', () => {
		const handText = JSON.stringify(SPLIT_BY_HAND, null, 2);

		test('writes each difference and the way to replace the sidecar to the error stream, and exits one', () => {
			const plan = planAt({ sidecar: handText }),
				sidecar = sidecarPathOf(plan);

			expect(runOf([plan])).toEqual({
				stdout: '',
				stderr: [
					`${sidecar}: group 1: the sidecar states "A" with 1.1, 1.2, and the plan derives "A" with 1.1, 1.2, 2.1`,
					`${sidecar}: group 2: the sidecar states "B" with 2.1, and the plan derives no group 2`,
					`${sidecar} differs from the derived plan; run again with --replace to write the derived plan`,
					''
				].join('\n'),
				status: 1
			});
		});

		test('keeps the text of the sidecar', () => {
			const plan = planAt({ sidecar: handText });

			runOf([plan]);

			expect(sidecarTextOf(plan)).toEqual(handText);
		});

		test('writes the derived plan over the sidecar, prints its path and exits zero when it is given --replace', () => {
			const plan = planAt({ sidecar: handText });

			expect(runOf([plan, '--replace'])).toEqual({ stdout: `${sidecarPathOf(plan)}\n`, stderr: '', status: 0 });
			expect(sidecarTextOf(plan)).toEqual(tabbedTextOf(DERIVED));
		});
	});

	describe('a plan whose derived plan has a fault', () => {
		const faultText = ['## Implementation Plan', '', ...[
			stepTextOf({ step: '1.1', modify: 'src/a.js' }),
			stepTextOf({ step: '1.2', modify: 'src/c.js', used: 'src/format-salutation.js' }),
			stepTextOf({ step: '2.1', create: 'src/format-salutation.js' })
		]].join('\n');

		test('writes the fault in the form of validate-plan.js and exits one', () => {
			const plan = planAt({ text: faultText });

			expect(runOf([plan])).toEqual({
				stdout: '',
				stderr: `${plan} step 1.2: this step uses the file "src/format-salutation.js", and the step 2.1 of the later phase 2 writes it\n`,
				status: 1
			});
		});

		test('writes no sidecar', () => {
			const plan = planAt({ text: faultText });

			runOf([plan]);

			expect(existsSync(sidecarPathOf(plan))).toEqual(false);
		});

		test('writes nothing over the sidecar when it is given --replace', () => {
			const plan = planAt({ text: faultText, sidecar: '{}' });

			expect(runOf([plan, '--replace']).status).toEqual(1);
			expect(sidecarTextOf(plan)).toEqual('{}');
		});
	});

	describe('a plan the reader refuses', () => {
		test('names the plan path as text and no stack trace, and exits one, when the file is absent', () => {
			const absent = join(DIRECTORY, 'absent.md'),
				answer = runOf([absent]);

			expect(answer.stderr).toContain(`${absent} cannot be read`);
			expect(answer.stderr).not.toContain('at ');
			expect(answer.status).toEqual(1);
		});
	});

	describe('a run that names no plan', () => {
		test('writes the usage line to the error stream and exits one', () => {
			expect(runOf([])).toEqual({
				stdout: '',
				stderr: 'write-sidecar: name the plan, for example: node .claude/workflow/bin/write-sidecar.js plans/a-plan.md [--replace]\n',
				status: 1
			});
		});

		test('writes the usage line when it is given --replace alone', () => {
			expect(runOf(['--replace']).stderr).toContain('write-sidecar: name the plan');
		});
	});
});
