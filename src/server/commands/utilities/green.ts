import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runReplaceNear } from "./replacenear.js";

const registerInformation = defineCommandInfo({
    name: "green",
    permission: "worldedit.utility.green",
    description: "commands.wedit:green.description",
    usage: [{ flag: "f" }, { name: "radius", type: "int" }],
});

export const greenCommand = registerCommand(registerInformation, function* (session, args) {
    const replaceNearArgs = {
        size: args.radius,
        mask: new Mask(`dirt${!args.f ? "[dirt_type=normal]" : ""} <air`),
        pattern: new Pattern("grass"),
    };
    return yield* runReplaceNear(session, replaceNearArgs);
});
