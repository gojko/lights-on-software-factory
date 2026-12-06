const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
	phaseOf = (step) => Number(step.split('.')[0]),
	nameOf = (index) => index < LETTERS.length
		? LETTERS[index] ?? ''
		: `${nameOf(Math.floor(index / LETTERS.length) - 1)}${LETTERS[index % LETTERS.length] ?? ''}`,
	phasesOf = (steps) => [...new Set(steps.map((one) => phaseOf(one.step)))].toSorted((first, second) => first - second),
	filesOfPhase = ({ steps, phase }) => steps.filter((one) => phaseOf(one.step) === phase).flatMap((one) => one.writes),
	packedOf = ({ steps, groupFileCap }) => phasesOf(steps).reduce((packed, phase) => {
		const current = packed.at(-1),
			joined = new Set([...current?.files ?? [], ...filesOfPhase({ steps, phase })]);

		return current !== undefined && joined.size <= groupFileCap
			? [...packed.slice(0, -1), { phases: [...current.phases, phase], files: joined }]
			: [...packed, { phases: [phase], files: new Set(filesOfPhase({ steps, phase })) }];
	}, []);

/**
 * The groups of a plan, made of whole phases. `steps` is an array, in plan
 * order, of `{ step, writes }`.
 *
 * The phase of a step is the first part of its number, compared as a number,
 * and the phases are packed in ascending number. The next phase joins the
 * current group only where the distinct files that the group then writes are at
 * most `groupFileCap`; otherwise it starts the next group. A phase that alone
 * writes more than the cap is therefore alone in its group.
 *
 * The groups are named `A` to `Z`, then `AA`, `AB` and so on, in run order, and
 * the steps of a group keep plan order.
 */
export const deriveGroups = ({ steps, groupFileCap }) => packedOf({ steps, groupFileCap }).map(({ phases }, index) => ({
	name: nameOf(index),
	steps: steps.filter((one) => phases.includes(phaseOf(one.step))).map((one) => one.step)
}));
