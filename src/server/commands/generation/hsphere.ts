import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runSphere } from "./sphere.js";
import { Cardinal } from "@modules/directions.js";

import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "hsphere",
    aliases: ["hsph"],
    permission: "worldedit.generation.sphere",
    description: "commands.wedit:hsphere.description",
    usage: [
        { name: "pattern", type: Pattern },
        { flag: "r" },
        { flag: "d", name: "dome", type: Cardinal },
        {
            subName: "_",
            args: [{ name: "radii", type: "float", range: [0.01, null] }],
        },
        {
            subName: "_xy",
            args: [
                { name: "radiiXZ", type: "float", range: [0.01, null] },
                { name: "radiiY", type: "float", range: [0.01, null] },
            ],
        },
        {
            subName: "_xyz",
            args: [
                { name: "radiiX", type: "float", range: [0.01, null] },
                { name: "radiiY", type: "float", range: [0.01, null] },
                { name: "radiiZ", type: "float", range: [0.01, null] },
            ],
        },
    ],
});

export const hsphereCommand = registerCommand(registerInformation, function* (session, args) {
    const commandArgs = Object.assign(args, { h: true as const });
    return yield* runSphere(session, commandArgs);
});
