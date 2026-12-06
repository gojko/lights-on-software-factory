const phaseOf = (step) => Number(step.split('.')[0]),
	writerEdgesOf = (steps) => steps.flatMap(({ step, writes }, index) => writes.flatMap((file) => {
		const before = steps.slice(0, index).findLast((one) => one.writes.includes(file));

		return before === undefined ? [] : [{ step, waitsFor: before.step }];
	})),
	usedEdgesOf = (steps) => steps.flatMap(({ step, writes, uses }) => uses
		.filter((file) => !writes.includes(file))
		.flatMap((file) => steps
			.filter((one) => one.step !== step && phaseOf(one.step) <= phaseOf(step) && one.writes.includes(file))
			.map((one) => ({ step, waitsFor: one.step }))));

/**
 * The dependencies of a plan, keyed by the step that waits, from the files its
 * steps write and use. `steps` is an array, in plan order, of
 * `{ step, writes, uses }`.
 *
 * Where two or more steps write one file, each writer waits for the writer
 * before it in plan order. A step waits for each other step of its own phase or
 * of an earlier phase that writes a file it uses. The phase of a step is the
 * first part of its number, compared as a number. A used file that the step
 * writes itself gives no edge of its own, because the writer chain already
 * orders it. A used file that only a later phase writes gives no edge here; the
 * validator reports it.
 *
 * Each value lists the steps in plan order, with no repeat, and a step that
 * waits for nothing has no key.
 */
export const deriveDependencies = (steps) => {
	const edges = [...writerEdgesOf(steps), ...usedEdgesOf(steps)],
		order = steps.map((one) => one.step);

	return Object.fromEntries(order.flatMap((step) => {
		const waitsFor = order.filter((one) => edges.some((edge) => edge.step === step && edge.waitsFor === one));

		return waitsFor.length === 0 ? [] : [[step, waitsFor]];
	}));
};
