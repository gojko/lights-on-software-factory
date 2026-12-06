const ITEM = /^\d+\.\s+(.*)$/u,
	CONTINUATION = /^\s+\S/u,
	NONE = /^[\s:`]*none[\s`.]*$/iu,
	QUOTED = /`([^`]+)`/gu,
	markedNameOf = (heading) => `**${heading}**`,
	quotedTokensOf = (text) =>
		[...text.matchAll(QUOTED)].flatMap((match) => match[1] === undefined ? [] : [match[1]]),
	listEndOf = ({ lines, at }) => {
		const after = lines.findIndex((line, index) =>
			index > at && line.trim() !== '' && !CONTINUATION.test(line) && !ITEM.test(line));

		return after === -1 ? lines.length : after;
	},
	listPathsOf = ({ lines, at }) =>
		lines.slice(at + 1, listEndOf({ lines, at })).flatMap((line) => {
			const item = ITEM.exec(line);

			return item === null ? [] : quotedTokensOf(item[1] ?? '').slice(0, 1);
		}),
	headingPathsOf = ({ lines, at, heading }) => {
		const beside = (lines[at] ?? '').slice(markedNameOf(heading).length);

		if (NONE.test(beside)) {
			return [];
		}
		const stated = quotedTokensOf(beside);

		return stated.length > 0 ? stated : listPathsOf({ lines, at });
	};

/**
 * The paths that one file-list heading of a step body states.
 *
 * A heading states its paths as a numbered list of backquoted paths below it, or
 * as one backquoted path beside itself, and the word `none` states an empty
 * list. A line states a heading only where it starts with one, so a sentence
 * that names a heading in the middle states no list. The list ends at the
 * first line that is not empty, not an item and not an indented continuation.
 *
 * A body with no line that starts with the heading answers `null`, so an empty
 * list and an absent heading are two different answers.
 */
export const readFileList = ({ stepBody, heading }) => {
	const lines = stepBody.split('\n'),
		at = lines.findIndex((line) => line.startsWith(markedNameOf(heading)));

	return at === -1 ? null : headingPathsOf({ lines, at, heading });
};
