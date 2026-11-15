const VARIABLE_PATH_RE = /^\$(\{[A-Za-z_][A-Za-z0-9_]*\}|[A-Za-z_][A-Za-z0-9_]*)\//,

	variablePathAsCommandRule = {
		id: 'variable-path-as-command',
		decision: 'deny',
		reason: 'A command that starts with a variable hides its program path from every rule. Write out the whole path of the command, with no variable in it.',
		matchSegment: (tokens) => tokens.length > 0 && VARIABLE_PATH_RE.test(tokens[0])
	};

export { variablePathAsCommandRule };
