import { readFileList } from './read-file-list.js';
import { readStepFiles } from './read-step-files.js';

const writesOf = (body) => {
		const answer = readStepFiles(body);

		return 'absentHeadings' in answer ? [] : answer.files;
	},
	usesOf = (body) => [...new Set(readFileList({ stepBody: body, heading: 'Files used' }) ?? [])];

/**
 * Whether one path of a step list is a marker of a side effect: a path under
 * the transient directory. `transientDir` is the directory without a trailing
 * slash, as `transientDir` of `src/transient-dir.js` answers it, and the caller
 * gives it, so this rule reads no environment variable. The directory itself is
 * no marker, and with no directory, or an empty one, no path is a marker.
 */
export const isMarker = ({ path, transientDir }) =>
	typeof transientDir === 'string' && transientDir !== '' && path.startsWith(`${transientDir}/`);

/**
 * The faults of the steps that use a marker that no step of the plan writes.
 *
 * The steps come in plan order, each one `{ step, body }`. A marker is a path of
 * a `Files used` list that `isMarker` accepts for the given `transientDir`. A
 * step that writes the marker in its three write lists is its writer, also when
 * that step uses it.
 *
 * The check asks the tree nothing: a marker that an earlier run left on disk is
 * no proof of the side effect of this run. A marker that only a step of a later
 * phase writes gives no fault here, because the later-phase check answers it.
 */
export const markerUseFaults = ({ steps, transientDir }) => {
	const written = new Set(steps.flatMap(({ body }) => writesOf(body)));

	return steps.flatMap(({ step, body }) => usesOf(body)
		.filter((path) => isMarker({ path, transientDir }) && !written.has(path))
		.map((path) => ({ step, fault: `this step uses the marker "${path}", and no step of this phase or of an earlier phase writes it` })));
};
