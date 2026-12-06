import { describe, expect, test } from '@jest/globals';

import { deriveDependencies } from '../../src/generator/derive-dependencies.js';

const writer = ({ step, writes, uses = [] }) => ({ step, writes, uses });

describe('the dependencies derived from the files of the steps', () => {
	test('returns a wait of the later writer for the earlier one when two steps write one file', () => {
		expect(deriveDependencies([
			writer({ step: '1.3', writes: ['src/register.js'] }),
			writer({ step: '2.1', writes: ['src/other.js'] }),
			writer({ step: '2.2', writes: ['src/register.js'] })
		])).toEqual({ '2.2': ['1.3'] });
	});

	test('returns a chain in plan order when four steps write one file', () => {
		expect(deriveDependencies(['2.1', '2.2', '2.3', '3.1']
			.map((step) => writer({ step, writes: ['src/app.js'] }))))
			.toEqual({ '2.2': ['2.1'], '2.3': ['2.2'], '3.1': ['2.3'] });
	});

	test('returns a wait for the step that writes a used file of the same phase', () => {
		expect(deriveDependencies([
			writer({ step: '1.1', writes: ['jest.config.js'] }),
			writer({ step: '1.2', writes: ['src/format.js'], uses: ['jest.config.js'] })
		])).toEqual({ '1.2': ['1.1'] });
	});

	test('returns a wait for each writer of a used file, in plan order and with no repeat', () => {
		expect(deriveDependencies([
			writer({ step: '1.1', writes: ['src/a.js', 'src/b.js'] }),
			writer({ step: '1.2', writes: ['src/c.js'] }),
			writer({ step: '2.1', writes: ['src/d.js'], uses: ['src/c.js', 'src/b.js', 'src/a.js'] })
		])).toEqual({ '2.1': ['1.1', '1.2'] });
	});

	test('returns no dependency when no step writes the used file', () => {
		expect(deriveDependencies([
			writer({ step: '1.1', writes: ['src/a.js'], uses: ['package.json'] })
		])).toEqual({});
	});

	test('returns no dependency when only a step of a later phase writes the used file', () => {
		expect(deriveDependencies([
			writer({ step: '1.2', writes: ['src/a.js'], uses: ['src/format-salutation.js'] }),
			writer({ step: '2.1', writes: ['src/format-salutation.js'] })
		])).toEqual({});
	});

	test('returns no wait of a step for itself when it uses a file it writes', () => {
		expect(deriveDependencies([
			writer({ step: '1.1', writes: ['src/a.js'], uses: ['src/a.js'] })
		])).toEqual({});
	});

	test('returns the writer chain alone when a step uses a file that it and two other steps of its phase write', () => {
		expect(deriveDependencies([
			writer({ step: '1.1', writes: ['src/a.js'] }),
			writer({ step: '1.2', writes: ['src/a.js'], uses: ['src/a.js'] }),
			writer({ step: '1.3', writes: ['src/a.js'] })
		])).toEqual({ '1.2': ['1.1'], '1.3': ['1.2'] });
	});

	test('returns a wait of the step of phase 10 for the step of phase 9 when both write one file', () => {
		expect(deriveDependencies([
			writer({ step: '9.1', writes: ['src/a.js'] }),
			writer({ step: '10.1', writes: ['src/a.js'] })
		])).toEqual({ '10.1': ['9.1'] });
	});

	test('returns a wait of the step of phase 10 for the step of phase 9 that writes its used file, because phases compare as numbers', () => {
		expect(deriveDependencies([
			writer({ step: '9.1', writes: ['src/a.js'] }),
			writer({ step: '10.1', writes: ['src/b.js'], uses: ['src/a.js'] })
		])).toEqual({ '10.1': ['9.1'] });
	});

	test('returns no dependency for steps that share no file', () => {
		expect(deriveDependencies([
			writer({ step: '1.1', writes: ['src/a.js'] }),
			writer({ step: '1.2', writes: ['src/b.js'] })
		])).toEqual({});
	});
});
