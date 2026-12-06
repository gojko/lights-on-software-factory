import { describe, expect, test } from '@jest/globals';

import { readFileList } from '../../src/generator/read-file-list.js';

const bodyOf = (lines) => lines.join('\n'),
	usedOf = (lines) => readFileList({ stepBody: bodyOf(lines), heading: 'Files used' });

describe('one file list of a step body', () => {
	test('answers the paths of a numbered list below the heading', () => {
		expect(usedOf([
			'**Files to delete**: `none`',
			'',
			'**Files used**:',
			'',
			'1. `jest.config.js`',
			'2. `src/generator/read-plan-steps.js`',
			'',
			'**Verification**: `jest tests/a`'
		])).toEqual(['jest.config.js', 'src/generator/read-plan-steps.js']);
	});

	test('answers the one path beside the heading', () => {
		expect(usedOf([
			'**Files to delete**: `none`',
			'',
			'**Files used**: `jest.config.js`'
		])).toEqual(['jest.config.js']);
	});

	test('answers an empty array when the word none is beside the heading', () => {
		expect(usedOf([
			'**Files to delete**: `none`',
			'',
			'**Files used**: `none`'
		])).toEqual([]);
	});

	test('answers null when no line of the body starts with the heading', () => {
		expect(usedOf([
			'**Files to delete**: `none`',
			'',
			'The step uses `**Files used**` in a sentence.'
		])).toEqual(null);
	});

	test('answers the delete list alone when the used list starts on the line after its last item', () => {
		const lines = [
			'**Files to delete**:',
			'',
			'1. `src/a/old.js`',
			'**Files used**:',
			'',
			'1. `src/a/new.js`'
		];

		expect(readFileList({ stepBody: bodyOf(lines), heading: 'Files to delete' })).toEqual(['src/a/old.js']);
		expect(usedOf(lines)).toEqual(['src/a/new.js']);
	});
});
