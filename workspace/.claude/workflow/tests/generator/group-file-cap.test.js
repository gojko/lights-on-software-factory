import { describe, expect, test } from '@jest/globals';

import { groupFileCap } from '../../src/generator/group-file-cap.js';

describe('the cap of files for each group', () => {
	test('returns 50 when the variable is absent', () => {
		expect(groupFileCap({})).toEqual(50);
	});

	test('returns 50 when the variable is empty', () => {
		expect(groupFileCap({ CLAUDE_WORKFLOW_GROUP_FILES: '' })).toEqual(50);
	});

	test('returns the number the variable states', () => {
		expect(groupFileCap({ CLAUDE_WORKFLOW_GROUP_FILES: '60' })).toEqual(60);
	});

	test.each(['abc', '0', '-5', '12.5'])('throws an error that names the variable and the value when the value is %s', (value) => {
		expect(() => groupFileCap({ CLAUDE_WORKFLOW_GROUP_FILES: value }))
			.toThrow(`CLAUDE_WORKFLOW_GROUP_FILES is "${value}", and the cap of files for each group is a positive whole number`);
	});
});
