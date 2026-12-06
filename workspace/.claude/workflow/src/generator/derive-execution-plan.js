import { deriveDependencies } from './derive-dependencies.js';
import { deriveGroups } from './derive-groups.js';
import { readFileList } from './read-file-list.js';
import { readPlanSteps } from './read-plan-steps.js';
import { readStepFiles } from './read-step-files.js';

const writesOf = (stepBody) => {
		const answer = readStepFiles(stepBody);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	filesOfStep = ({ step, body }) => ({
		step,
		writes: writesOf(body),
		uses: readFileList({ stepBody: body, heading: 'Files used' }) ?? []
	});

/**
 * The execution plan of a plan text, in the shape a sidecar states:
 * `{ groups, dependencies }`.
 *
 * A step writes the union of its three write lists, and nothing when it lacks a
 * heading of them; it uses its `Files used` list. `derive-dependencies.js` and
 * `derive-groups.js` state the rules.
 */
export const deriveExecutionPlan = ({ planText, groupFileCap }) => {
	const steps = readPlanSteps(planText).map(filesOfStep);

	return { groups: deriveGroups({ steps, groupFileCap }), dependencies: deriveDependencies(steps) };
};
