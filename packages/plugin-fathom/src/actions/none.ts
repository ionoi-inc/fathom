import { type Action, type IAgentRuntime, type Memory } from "@elizaos/core";

export const noneAction: Action = {
    name: "none",
    similes: ["WAIT", "IGNORE", "STOP", "SILENCE", "NO_RESPONSE"],
    validate: async (runtime: IAgentRuntime, message: Memory) => {
        return true;
    },
    handler: async (runtime: IAgentRuntime, message: Memory) => {
        return;
    },
    description: "Do nothing. Use this action when you want to ignore the user, wait for more input, or be silent.",
    examples: [
        [
            {
                name: "{{user1}}",
                content: {
                    text: "Shut up",
                },
            },
            {
                name: "{{user2}}",
                content: {
                    text: "",
                    action: "none",
                },
            },
        ],
    ],
};
