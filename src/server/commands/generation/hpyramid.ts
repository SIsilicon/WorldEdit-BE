import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runPyramid } from "./pyramid.js";
import { Pattern } from "@modules/pattern.js";
import { Cardinal } from "@modules/directions.js";

const registerInformation = defineCommandInfo({
    name: "hpyramid",
    permission: "worldedit.generation.pyramid",
    description: "commands.wedit:hpyramid.description",
    usage: [
        { flag: "d", name: "direction", type: Cardinal },
        { name: "pattern", type: Pattern },
        { name: "size", type: "int", range: [1, null] },
    ],
});

export const hpyramidCommand = registerCommand(registerInformation, function* (session, args) {
    return yield* runPyramid(session, { ...args, h: true });
});
