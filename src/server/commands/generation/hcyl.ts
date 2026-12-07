import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runCyl } from "./cyl.js";
import { Cardinal } from "@modules/directions.js";

import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "hcyl",
    permission: "worldedit.generation.cylinder",
    description: "commands.wedit:hcyl.description",
    usage: [
        { name: "pattern", type: Pattern },
        { flag: "r" },
        { flag: "d", name: "direction", type: Cardinal },
        {
            subName: "_",
            args: [
                { name: "radii", type: "float", range: [0.01, null] },
                { name: "height", type: "int", default: 1, range: [1, null] },
            ],
        },
        {
            subName: "_xz",
            args: [
                { name: "radiiX", type: "float", range: [0.01, null] },
                { name: "radiiZ", type: "float", range: [0.01, null] },
                { name: "height", type: "int", default: 1, range: [1, null] },
            ],
        },
    ],
});

export const hcylCommand = registerCommand(registerInformation, function* (session, args) {
    const commandArgs = Object.assign(args, { h: true as const });
    return yield* runCyl(session, commandArgs);
});
