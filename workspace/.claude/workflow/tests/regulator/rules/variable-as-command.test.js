import { describe, test, expect } from '@jest/globals';
import { variableAsCommandRule } from '../../../src/regulator/rules/variable-as-command.js';

describe('variableAsCommandRule', () => {
	test.each([
		[['$F', 'hsu-2015', 'text']],
		[['${F}', 'arg']],
		[['$cmd']],
		[['$@']],
		[['$*']],
		[['$1', 'x']],
		[['$_run', 'x']]
	])('matches %j', (tokens) => {
		expect(variableAsCommandRule.matchSegment(tokens)).toBe(true);
	});

	test.each([
		[['echo', '$F']],
		[['node', '$F']],
		[['$HOME/bin/tool', 'x']],
		[['${HOME}/bin/tool']],
		[['F=1']],
		[['$']],
		[['ls']],
		[[]]
	])('does not match %j', (tokens) => {
		expect(variableAsCommandRule.matchSegment(tokens)).toBe(false);
	});

	test('decision is deny', () => {
		expect(variableAsCommandRule.decision).toBe('deny');
	});

	test('reason names both rewrites: inline for one use, function for several', () => {
		expect(variableAsCommandRule.reason).toMatch(/only once, write the command inline/);
		expect(variableAsCommandRule.reason).toMatch(/more than once, define a function/);
	});
});
