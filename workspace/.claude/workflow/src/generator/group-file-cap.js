export const DEFAULT_GROUP_FILE_CAP = 50;

const WHOLE_NUMBER = /^\d+$/u,
	isPositiveWholeNumber = (value) => WHOLE_NUMBER.test(value) && Number(value) > 0;

/**
 * The cap of distinct files that a group of two or more phases writes, from
 * the variable `CLAUDE_WORKFLOW_GROUP_FILES` of the environment it is given,
 * and `DEFAULT_GROUP_FILE_CAP` where the variable is absent or empty. A value
 * that is not a positive whole number throws an error that names it.
 */
export const groupFileCap = function (env) {
	const value = env.CLAUDE_WORKFLOW_GROUP_FILES || '';

	if (value === '') {
		return DEFAULT_GROUP_FILE_CAP;
	}
	if (!isPositiveWholeNumber(value)) {
		throw new Error(`CLAUDE_WORKFLOW_GROUP_FILES is "${value}", and the cap of files for each group is a positive whole number`);
	}
	return Number(value);
};
