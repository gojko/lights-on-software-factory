import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, test } from '@jest/globals';

const ENTRY = join(import.meta.dirname, '..', '..', 'bin', 'write-sidecar.js'),
	DIRECTORY = mkdtempSync(join(tmpdir(), 'write-sidecar-bin-')),
	WITHOUT_CAP = Object.fromEntries(Object.entries(process.env).filter(([name]) => name !== 'CLAUDE_WORKFLOW_GROUP_FILES')),
	runOf = ({ given, env = WITHOUT_CAP }) => spawnSync(process.execPath, [ENTRY, ...given], { encoding: 'utf8', env }),
	planAt = (name) => {
		const path = join(DIRECTORY, `${name}.md`);

		writeFileSync(path, [
			'## Implementation Plan',
			'',
			'#### Step 1.1: a step of the plan',
			'',
			'**Files to create**: `none`',
			'',
			'**Files to modify**: `src/step-1.1.js`',
			'',
			'**Files to delete**: `none`',
			''
		].join('\n'));
		return path;
	};

afterAll(() => {
	rmSync(DIRECTORY, { recursive: true, force: true });
});

describe('node .claude/workflow/bin/write-sidecar.js, run as a process', () => {
	test('writes the sidecar beside the plan, prints its path and exits zero', () => {
		const plan = planAt('written'),
			sidecar = join(DIRECTORY, 'written.plan.json');

		expect(runOf({ given: [plan] })).toEqual(expect.objectContaining({ status: 0, stdout: `${sidecar}\n`, stderr: '' }));
		expect(JSON.parse(readFileSync(sidecar, 'utf8'))).toEqual({ groups: [{ name: 'A', steps: ['1.1'] }], dependencies: {} });
	});

	test('writes the usage line to the error stream and exits one when it is given no plan', () => {
		const answer = runOf({ given: [] });

		expect(answer.status).toEqual(1);
		expect(answer.stdout).toEqual('');
		expect(answer.stderr).toContain('node .claude/workflow/bin/write-sidecar.js plans/');
	});

	test('exits one, names the variable and writes no sidecar when CLAUDE_WORKFLOW_GROUP_FILES is abc', () => {
		const plan = planAt('capped');

		expect(runOf({ given: [plan], env: { ...WITHOUT_CAP, CLAUDE_WORKFLOW_GROUP_FILES: 'abc' } })).toEqual(expect.objectContaining({
			status: 1,
			stdout: '',
			stderr: 'CLAUDE_WORKFLOW_GROUP_FILES is "abc", and the cap of files for each group is a positive whole number\n'
		}));
		expect(existsSync(join(DIRECTORY, 'capped.plan.json'))).toEqual(false);
	});
});
