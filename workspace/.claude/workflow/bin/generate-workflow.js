import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { buildRunShape } from '../src/generator/build-run-shape.js';
import { completedStepsOf } from '../src/generator/completed-steps-of.js';
import { deriveExecutionPlan } from '../src/generator/derive-execution-plan.js';
import { groupFileCap } from '../src/generator/group-file-cap.js';
import { readExecutionPlan } from '../src/generator/read-execution-plan.js';
import { readProgressLines } from '../src/generator/read-progress-lines.js';
import { streamsOf } from '../src/generator/streams-of.js';
import { validatePlan } from '../src/generator/validate-plan.js';
import { writeScript } from '../src/generator/write-script.js';
import { transientDir } from '../src/transient-dir.js';

const USAGE = 'generate-workflow: name the plan to convert, for example: node .claude/workflow/bin/generate-workflow.js plans/a-plan.md',
	MARKDOWN_SUFFIX = /\.md$/u,
	messageOf = (thrown) => thrown instanceof Error ? thrown.message : String(thrown),
	textOf = (planPath) => {
		try {
			return readFileSync(planPath, 'utf8');
		} catch (thrown) {
			throw new Error(`${planPath} cannot be read: ${messageOf(thrown)}`, { cause: thrown });
		}
	},
	lineOf = ({ planPath, step, fault }) => step === '' ? `${planPath}: ${fault}` : `${planPath} step ${step}: ${fault}`,
	sidecarPathOf = (planPath) => `${planPath.replace(MARKDOWN_SUFFIX, '')}.plan.json`,
	executionPlanOf = ({ planPath, planText, cap }) => {
		const path = sidecarPathOf(planPath);

		return existsSync(path)
			? { block: readExecutionPlan({ path, text: textOf(path) }), absentSidecar: '' }
			: { block: deriveExecutionPlan({ planText, groupFileCap: cap }), absentSidecar: path };
	},
	sidecarWrittenAt = ({ absentSidecar, block }) => {
		if (absentSidecar !== '') {
			writeFileSync(absentSidecar, `${JSON.stringify(block, null, '\t')}\n`);
		}
	},
	artefactPathOf = (planPath) => `${planPath.replace(MARKDOWN_SUFFIX, '')}.progress.jsonl`,
	recordOf = (planPath) => {
		const path = artefactPathOf(planPath);

		return existsSync(path) ? readProgressLines(textOf(path)) : [];
	},
	groupsOf = (shape) => shape.groups.map((group) => ({
		name: group.name,
		steps: group.stages.flat().map((one) => one.step)
	})),
	writtenAt = ({ planPath, planText, block }) => {
		const name = basename(planPath, '.md'),
			directory = dirname(planPath),
			path = join(directory, `${name}.workflow.mjs`),
			record = recordOf(planPath),
			shape = buildRunShape({
				planText,
				block,
				completed: completedStepsOf(record),
				ranBefore: record.length > 0
			});

		writeFileSync(path, writeScript({ shape, planPath }));
		writeFileSync(join(directory, `${name}.groups.json`), `${JSON.stringify(groupsOf(shape), null, 2)}\n`);
		return path;
	},
	generatedOf = (planPath) => {
		const cap = groupFileCap(process.env),
			planText = textOf(planPath),
			{ block, absentSidecar } = executionPlanOf({ planPath, planText, cap }),
			faults = validatePlan({ planPath, planText, block, groupFileCap: cap, pathExists: existsSync, transientDir: transientDir(process.env) });

		if (faults.length > 0) {
			return { out: '', error: faults.map(lineOf).join('\n'), status: 1 };
		}
		sidecarWrittenAt({ absentSidecar, block });
		return { out: writtenAt({ planPath, planText, block }), error: '', status: 0 };
	},
	answerOf = ([planPath]) => {
		if (planPath === undefined) {
			return { out: '', error: USAGE, status: 1 };
		}
		try {
			return generatedOf(planPath);
		} catch (thrown) {
			return { out: '', error: messageOf(thrown), status: 1 };
		}
	};

const main = () => {
	const { stdout, stderr, status } = streamsOf(answerOf(process.argv.slice(2)));

	process.stdout.write(stdout);
	process.stderr.write(stderr);
	process.exit(status);
};

if (import.meta.url === `file://${process.argv[1]}`) {
	main();
}

export { answerOf };
