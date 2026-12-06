import { readFileList } from './read-file-list.js';

const HEADING_NAMES = ['Files to create', 'Files to modify', 'Files to delete'];

/**
 * The file boundary of one step: the union of what its three file lists name.
 *
 * `read-file-list.js` states the forms of one list. A `Files used` list names
 * the files the step reads, and is no part of the boundary.
 *
 * A body that states fewer than three headings answers the name of each absent
 * heading and no file list. An empty union and an unstated boundary are two
 * different answers, and the caller decides what to do with the fault.
 */
export const readStepFiles = (stepBody) => {
	const lists = HEADING_NAMES.map((heading) => ({ heading, files: readFileList({ stepBody, heading }) })),
		absentHeadings = lists.flatMap((list) => list.files === null ? [list.heading] : []);

	if (absentHeadings.length > 0) {
		return { absentHeadings };
	}
	return { files: [...new Set(lists.flatMap((list) => list.files ?? []))] };
};
