import { type Plugin } from "@elizaos/core";
import { noneAction } from "./actions/none";
import { searchCodebaseAction } from "./actions/searchCodebase";
import { readFileAction } from "./actions/readFile";
import { writeFileAction } from "./actions/writeFile";
import { toolProvider } from "./providers/toolProvider";

export const fathomPlugin: Plugin = {
    name: "fathom",
    description: "Fathom custom actions and logic",
    actions: [
        noneAction,
        searchCodebaseAction,
        readFileAction,
        writeFileAction
    ],
    evaluators: [],
    providers: [toolProvider],
};

export default fathomPlugin;
