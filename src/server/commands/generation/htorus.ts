import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runTorus } from "./torus.js";
import { Cardinal } from "@modules/directions.js";

import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "htorus",
    permission: "worldedit.generation.torus",
    description: "commands.wedit:htorus.description",
    usage: [
        { name: "pattern", type: Pattern },
        { name: "outerRadius", type: "float", range: [0.01, null] },
        { name: "innerRadius", type: "float", range: [0.01, null] },
        { flag: "d", name: "direction", type: Cardinal },
    ],
});

export const htorusCommand = registerCommand(registerInformation, function* (session, args) {
    const commandArgs = Object.assign(args, { h: true as const });
    return yield* runTorus(session, commandArgs);
});
