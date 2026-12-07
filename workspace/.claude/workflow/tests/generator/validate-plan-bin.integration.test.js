import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, test } from '@jest/globals';

const ENTRY = join(import.meta.dirname, '..', '..', 'bin', 'validate-plan.js'),
	DIRECTORY = mkdtempSync(join(tmpdir(), 'validate-plan-bin-')),
	GREEN = join(DIRECTORY, 'green.md'),
	TWO_PHASES = join(DIRECTORY, 'two-phases.md'),
	MARKER_READER = join(DIRECTORY, 'marker-reader.md'),
	TRANSIENT = join(DIRECTORY, 'transient'),
	MARKER = join(TRANSIENT, 'marker-reader', 'domain.json'),
	WITHOUT_CAP = Object.fromEntries(Object.entries(process.env).filter(([name]) => name !== 'CLAUDE_WORKFLOW_GROUP_FILES')),
	runOf = ({ given, env = WITHOUT_CAP }) => spawnSync(process.execPath, [ENTRY, ...given], { encoding: 'utf8', env }),
	stepLinesOf = ({ step, files }) => [
		`#### Step ${step}: a step of the plan`,
		'',
		'**Files to create**: `none`',
		'',
		'**Files to modify**:',
		'',
		...files.map((file, index) => `${index + 1}. \`${file}\``),
		'',
		'**Files to delete**: `none`',
		''
	];

writeFileSync(GREEN, ['## Implementation Plan', '', ...stepLinesOf({ step: '1.1', files: ['src/step-1.1.js'] })].join('\n'));
writeFileSync(join(DIRECTORY, 'green.plan.json'), JSON.stringify({ groups: [{ name: 'A', steps: ['1.1'] }], dependencies: {} }));
writeFileSync(TWO_PHASES, [
	'## Implementation Plan',
	'',
	...stepLinesOf({ step: '1.1', files: ['src/a.js', 'src/b.js'] }),
	...stepLinesOf({ step: '2.1', files: ['src/c.js', 'src/d.js'] })
].join('\n'));
writeFileSync(join(DIRECTORY, 'two-phases.plan.json'), JSON.stringify({ groups: [{ name: 'A', steps: ['1.1', '2.1'] }], dependencies: {} }));
writeFileSync(MARKER_READER, [
	'## Implementation Plan',
	'',
	...stepLinesOf({ step: '1.1', files: ['src/a.js'] }),
	...stepLinesOf({ step: '1.2', files: ['src/b.js'] }),
	'**Files used**:',
	'',
	`1. \`${MARKER}\``,
	''
].join('\n'));

describe('node .claude/workflow/bin/validate-plan.js, run as a process', () => {
	test('writes the answer to the output stream and exits zero for a plan that states no fault', () => {
		const answer = runOf({ given: [GREEN] });

		expect(answer).toEqual(expect.objectContaining({ status: 0, stdout: `${GREEN}: no fault\n`, stderr: '' }));
	});

	test('writes the usage line to the error stream and exits one when it is given no plan', () => {
		const answer = runOf({ given: [] });

		expect(answer.status).toEqual(1);
		expect(answer.stdout).toEqual('');
		expect(answer.stderr).toContain('node .claude/workflow/bin/validate-plan.js plans/');
	});

	test('exits one and names the variable when CLAUDE_WORKFLOW_GROUP_FILES is not a positive whole number', () => {
		const answer = runOf({ given: [GREEN], env: { ...WITHOUT_CAP, CLAUDE_WORKFLOW_GROUP_FILES: 'abc' } });

		expect(answer).toEqual(expect.objectContaining({
			status: 1,
			stdout: '',
			stderr: 'CLAUDE_WORKFLOW_GROUP_FILES is "abc", and the cap of files for each group is a positive whole number\n'
		}));
	});

	test('writes the cap fault and exits one when a group of two phases writes more files than CLAUDE_WORKFLOW_GROUP_FILES states', () => {
		const answer = runOf({ given: [TWO_PHASES], env: { ...WITHOUT_CAP, CLAUDE_WORKFLOW_GROUP_FILES: '3' } });

		expect(answer).toEqual(expect.objectContaining({
			status: 1,
			stdout: '',
			stderr: `${TWO_PHASES}: the group "A" holds the phases 1 and 2, which write 4 files, more than the cap of 3 files (CLAUDE_WORKFLOW_GROUP_FILES)\n`
		}));
	});

	test('writes no fault for the same plan when CLAUDE_WORKFLOW_GROUP_FILES is absent', () => {
		expect(runOf({ given: [TWO_PHASES] })).toEqual(expect.objectContaining({ status: 0, stdout: `${TWO_PHASES}: no fault\n`, stderr: '' }));
	});

	test('writes the fault of the marker and exits one when a step uses a marker under CLAUDE_TRANSIENT_DIR that no step writes', () => {
		expect(runOf({ given: [MARKER_READER], env: { ...WITHOUT_CAP, CLAUDE_TRANSIENT_DIR: TRANSIENT } })).toEqual(expect.objectContaining({
			status: 1,
			stdout: '',
			stderr: `${MARKER_READER} step 1.2: this step uses the marker "${MARKER}", and no step of this phase or of an earlier phase writes it\n`
		}));
	});

	test('reads CLAUDE_TRANSIENT_DIR without its trailing slash', () => {
		expect(runOf({ given: [MARKER_READER], env: { ...WITHOUT_CAP, CLAUDE_TRANSIENT_DIR: `${TRANSIENT}/` } }).stderr)
			.toEqual(`${MARKER_READER} step 1.2: this step uses the marker "${MARKER}", and no step of this phase or of an earlier phase writes it\n`);
	});

	test('writes the fault of an absent used path when CLAUDE_TRANSIENT_DIR names another directory', () => {
		expect(runOf({ given: [MARKER_READER], env: { ...WITHOUT_CAP, CLAUDE_TRANSIENT_DIR: join(DIRECTORY, 'other') } }).stderr)
			.toEqual(`${MARKER_READER} step 1.2: this step uses the file "${MARKER}", which is not in the tree, and no step of this phase or of an earlier phase writes it\n`);
	});
});
