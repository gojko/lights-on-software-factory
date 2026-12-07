import { readFileList } from './read-file-list.js';
import { readStepFiles } from './read-step-files.js';

const STEP_REFERENCE = /\bSteps?\s+(\d+(?:\.\d+)*)/gu,
	writesOf = (body) => {
		const answer = readStepFiles(body);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	declaredOf = (body) => new Set([...writesOf(body), ...readFileList({ stepBody: body, heading: 'Files used' }) ?? []]),
	namedNumbersOf = (body) => [...new Set([...body.matchAll(STEP_REFERENCE)]
		.flatMap((match) => match[1] === undefined ? [] : [match[1]]))],
	faultOf = ({ step, named }) => ({
		step,
		fault: `this step names the step ${named}, which comes earlier, and it neither writes nor uses a file of that step`
	});

/**
 * The faults of the steps whose body names the number of an earlier step, and
 * that share no file with it.
 *
 * The steps come in plan order, each one `{ step, body }`. The body of a step
 * names the step R with each number that directly follows the word `Step` or
 * `Steps`, as a whole word with that capital letter, after white space that can
 * hold a line break, when R is a step of the plan that comes earlier: "its
 * buildspec of Step 12.5" names the step 12.5. The number is all its digits and
 * dots, so `1.10` never names the step 1.1. In "Steps 1.1 and 1.2", only the
 * number 1.1 directly follows the word.
 *
 * The step answers one fault for each R when its three write lists and its
 * `Files used` list name no file that the write lists of R name. A number of
 * the step itself, of a later step, or of no step of the plan gives no fault.
 */
export const undeclaredStepFaults = ({ steps }) => {
	const writers = steps.map(({ step, body }) => ({ step, files: writesOf(body) }));

	return steps.flatMap(({ step, body }, at) => {
		const earlier = new Map(writers.slice(0, at).map((one) => [one.step, one.files])),
			declared = declaredOf(body);

		return namedNumbersOf(body)
			.filter((named) => earlier.has(named) && !(earlier.get(named) ?? []).some((file) => declared.has(file)))
			.map((named) => faultOf({ step, named }));
	});
};
