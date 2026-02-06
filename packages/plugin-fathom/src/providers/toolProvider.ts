import { Provider, IAgentRuntime, Memory, State } from "@elizaos/core";

export const toolProvider: Provider = {
    name: "toolProvider",
    get: async (runtime: IAgentRuntime, message: Memory, state?: State) => {
        // Explicitly inject the tools we know we have
        const tools = [
            "SEARCH_CODEBASE: Search the codebase for a given query. Usage: SEARCH_CODEBASE query='PATTERN'",
            "READ_FILE: Read the contents of a file. Usage: READ_FILE path='ABSOLUTE_PATH'",
            "WRITE_FILE: Write content to a file. Usage: WRITE_FILE path='ABSOLUTE_PATH' content='CONTENT'",
            "NONE: Do nothing."
        ];

        return {
            text: `The following tools are available to you. You MUST use them to fulfill coding requests:
${tools.join("\n")}

If the user asks you to search, read, or write code, you MUST use one of these tools.`
        };
    },
};
