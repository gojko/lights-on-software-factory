import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { deriveExecutionPlan } from '../src/generator/derive-execution-plan.js';
import { groupFileCap } from '../src/generator/group-file-cap.js';
import { readExecutionPlan } from '../src/generator/read-execution-plan.js';
import { sidecarDifferences } from '../src/generator/sidecar-differences.js';
import { streamsOf } from '../src/generator/streams-of.js';
import { validatePlan } from '../src/generator/validate-plan.js';
import { transientDir } from '../src/transient-dir.js';

const USAGE = 'write-sidecar: name the plan, for example: node .claude/workflow/bin/write-sidecar.js plans/a-plan.md [--replace]',
	REPLACE = '--replace',
	MARKDOWN_SUFFIX = /\.md$/u,
	messageOf = (thrown) => thrown instanceof Error ? thrown.message : String(thrown),
	textOf = (path) => {
		try {
			return readFileSync(path, 'utf8');
		} catch (thrown) {
			throw new Error(`${path} cannot be read: ${messageOf(thrown)}`, { cause: thrown });
		}
	},
	lineOf = ({ planPath, step, fault }) => step === '' ? `${planPath}: ${fault}` : `${planPath} step ${step}: ${fault}`,
	sidecarPathOf = (planPath) => `${planPath.replace(MARKDOWN_SUFFIX, '')}.plan.json`,
	writtenAt = ({ path, derived }) => {
		writeFileSync(path, `${JSON.stringify(derived, null, '\t')}\n`);
		return { out: path, error: '', status: 0 };
	},
	comparedAt = ({ planPath, path, derived }) => {
		const lines = sidecarDifferences({ stated: readExecutionPlan({ path, text: textOf(path) }), derived });

		return lines.length === 0
			? { out: `${path} agrees with ${planPath}`, error: '', status: 0 }
			: {
				out: '',
				error: [
					...lines.map((line) => `${path}: ${line}`),
					`${path} differs from the derived plan; run again with ${REPLACE} to write the derived plan`
				].join('\n'),
				status: 1
			};
	},
	answerOfPlan = ({ planPath, replace }) => {
		const cap = groupFileCap(process.env),
			planText = textOf(planPath),
			derived = deriveExecutionPlan({ planText, groupFileCap: cap }),
			faults = validatePlan({ planPath, planText, block: derived, groupFileCap: cap, pathExists: existsSync, transientDir: transientDir(process.env) }),
			path = sidecarPathOf(planPath);

		if (faults.length > 0) {
			return { out: '', error: faults.map(lineOf).join('\n'), status: 1 };
		}
		return replace || !existsSync(path) ? writtenAt({ path, derived }) : comparedAt({ planPath, path, derived });
	},
	answerOf = (given) => {
		const [planPath] = given.filter((one) => one !== REPLACE);

		if (planPath === undefined) {
			return { out: '', error: USAGE, status: 1 };
		}
		try {
			return answerOfPlan({ planPath, replace: given.includes(REPLACE) });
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
