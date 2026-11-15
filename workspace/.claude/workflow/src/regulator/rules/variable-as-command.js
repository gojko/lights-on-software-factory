const VARIABLE_REFERENCE_RE = /^\$(\{[A-Za-z_][A-Za-z0-9_]*\}|[A-Za-z_][A-Za-z0-9_]*|[0-9@*])$/,

	variableAsCommandRule = {
		id: 'variable-as-command',
		decision: 'deny',
		reason:
			'A variable that holds the command to run hides that command from every rule. If the variable is used only once, write the command inline. If the variable is used more than once, define a function and call it: `name() { <command> "$@"; }; name <args>`. The function body is judged as a command of its own.',
		matchSegment: (tokens) => tokens.length > 0 && VARIABLE_REFERENCE_RE.test(tokens[0])
	};

export { variableAsCommandRule };
