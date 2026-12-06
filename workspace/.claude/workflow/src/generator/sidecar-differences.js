const groupTextOf = (group) => `"${group.name}" with ${group.steps.join(', ')}`,
	isSameGroup = ({ first, second }) =>
		first.name === second.name && first.steps.length === second.steps.length
		&& first.steps.every((step, index) => second.steps[index] === step),
	groupLineOf = ({ position, stated, derived }) => {
		if (stated === undefined) {
			return `group ${position}: the sidecar states no group ${position}, and the plan derives ${groupTextOf(derived)}`;
		}
		if (derived === undefined) {
			return `group ${position}: the sidecar states ${groupTextOf(stated)}, and the plan derives no group ${position}`;
		}
		return `group ${position}: the sidecar states ${groupTextOf(stated)}, and the plan derives ${groupTextOf(derived)}`;
	},
	groupLinesOf = ({ stated, derived }) => Array.from({ length: Math.max(stated.length, derived.length) }, (unused, index) => ({
		position: index + 1,
		stated: stated[index],
		derived: derived[index]
	}))
		.filter((one) => one.stated === undefined || one.derived === undefined || !isSameGroup({ first: one.stated, second: one.derived }))
		.map(groupLineOf),
	isSameSet = ({ first, second }) =>
		new Set(first).size === new Set(second).size && first.every((step) => second.includes(step)),
	waitsTextOf = (waits) => waits.length === 0 ? 'nothing' : waits.join(', '),
	stepLinesOf = ({ stated, derived }) => [...new Set([...Object.keys(stated), ...Object.keys(derived)])].flatMap((step) => {
		const statedWaits = stated[step] ?? [],
			derivedWaits = derived[step] ?? [];

		return isSameSet({ first: statedWaits, second: derivedWaits })
			? []
			: [`step ${step}: the sidecar waits for ${waitsTextOf(statedWaits)}, and the plan derives ${waitsTextOf(derivedWaits)}`];
	});

/**
 * How a sidecar differs from the derived plan, as text lines; an empty array
 * where the two are equal. Both take the shape `{ groups, dependencies }`.
 *
 * The groups are equal where each position holds the same name and the same
 * steps in the same order. The dependencies are equal where each step waits
 * for the same set of steps; the order inside a value does not count, and an
 * absent key equals an empty list. The group lines come before the step lines.
 */
export const sidecarDifferences = ({ stated, derived }) => [
	...groupLinesOf({ stated: stated.groups, derived: derived.groups }),
	...stepLinesOf({ stated: stated.dependencies, derived: derived.dependencies })
];
