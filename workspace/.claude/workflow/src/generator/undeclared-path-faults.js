import { readFileList } from './read-file-list.js';
import { readStepFiles } from './read-step-files.js';

const QUOTED = /`([^`]+)`/gu,
	LINE_PART = /:\d/u,
	DOT_SEGMENTS = /^(?:\.\.?\/)+/u,
	tokensOf = (body) => [...body.matchAll(QUOTED)]
		.flatMap((match) => match[1] === undefined || LINE_PART.test(match[1]) ? [] : [match[1]]),
	writesOf = (body) => {
		const answer = readStepFiles(body);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	declaredOf = (body) => new Set([...writesOf(body), ...readFileList({ stepBody: body, heading: 'Files used' }) ?? []]),
	namesFile = ({ token, file }) => token === file
		|| (token.includes('/') && file.endsWith(`/${token.replace(DOT_SEGMENTS, '')}`)),
	namedFilesOf = ({ body, earlier }) => {
		const written = [...new Set(earlier.flatMap((one) => one.files))],
			named = new Map();

		tokensOf(body).forEach((token) => written
			.filter((file) => namesFile({ token, file }))
			.forEach((file) => named.has(file) || named.set(file, token)));
		return named;
	},
	nearestWriterOf = ({ file, earlier }) => earlier.findLast((one) => one.files.includes(file))?.step ?? '',
	faultOf = ({ step, token, file, earlier }) => ({
		step,
		fault: `this step names the file "${token}", which the earlier step ${nearestWriterOf({ file, earlier })} writes, and its "Files used" list does not name "${file}"`
	});

/**
 * The faults of the steps whose body names a file of an earlier step, and that
 * neither write that file nor list it under `Files used`.
 *
 * The steps come in plan order, each one `{ step, body }`. A token is the text
 * between two backquotes of a body. A token names a file that an earlier step
 * writes in its three write lists when the token is that path, or when the
 * token holds a `/` and the path ends with a `/` and the token without its
 * leading `./` and `../` segments: `../formatter/src/lambda.js` names
 * `ci-build/formatter/src/lambda.js`. A token without a `/` names no path by its
 * base name. A token with a `:` and a digit names no file here, because the
 * drifted-line check answers it. A token that is a whole command names no file,
 * because the path is not its end alone.
 *
 * One file gives one fault, which states the first token that names it and the
 * nearest earlier step that writes it. A file that only a later step writes is
 * a reference forward and no fault. The check reads no stage and no group: the
 * order that other files give the steps changes when the plan changes.
 */
export const undeclaredPathFaults = ({ steps }) => {
	const writers = steps.map(({ step, body }) => ({ step, files: writesOf(body) }));

	return steps.flatMap(({ step, body }, at) => {
		const earlier = writers.slice(0, at),
			declared = declaredOf(body);

		return [...namedFilesOf({ body, earlier })]
			.filter(([file]) => !declared.has(file))
			.map(([file, token]) => faultOf({ step, token, file, earlier }));
	});
};
