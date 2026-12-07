import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runPyramid } from "./pyramid.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "hpyramid",
    permission: "worldedit.generation.pyramid",
    description: "commands.wedit:hpyramid.description",
    usage: [
        { name: "pattern", type: Pattern },
        { name: "size", type: "int", range: [1, null] },
    ],
});

export const hpyramidCommand = registerCommand(registerInformation, function* (session, args) {
    const commandArgs = Object.assign(args, { h: true as const });
    return yield* runPyramid(session, commandArgs);
});
