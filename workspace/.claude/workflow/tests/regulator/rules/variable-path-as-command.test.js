import { describe, test, expect } from '@jest/globals';
import { variablePathAsCommandRule } from '../../../src/regulator/rules/variable-path-as-command.js';

describe('variablePathAsCommandRule', () => {
	test.each([
		[['$VTT/app/tool.sh', 'x']],
		[['${VTT}/app/tool.sh']],
		[['$HOME/bin/tool']],
		[['$VTT/../x']]
	])('matches %j', (tokens) => {
		expect(variablePathAsCommandRule.matchSegment(tokens)).toBe(true);
	});

	test.each([
		[['$F', 'x']],
		[['${F}']],
		[['echo', '$VTT/app']],
		[['cat', '$HOME/x']],
		[['/usr/bin/tool']],
		[['./tool']],
		[[]]
	])('does not match %j', (tokens) => {
		expect(variablePathAsCommandRule.matchSegment(tokens)).toBe(false);
	});

	test('decision is deny', () => {
		expect(variablePathAsCommandRule.decision).toBe('deny');
	});

	test('reason asks for the whole path written out', () => {
		expect(variablePathAsCommandRule.reason).toMatch(/Write out the whole path/);
	});
});
