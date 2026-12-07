import { Mask } from "@modules/mask.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { runRemoveNear } from "./removenear.js";

const registerInformation = defineCommandInfo({
    name: "extinguish",
    permission: "worldedit.utility.extinguish",
    description: "commands.wedit:extinguish.description",
    usage: [{ name: "radius", type: "int" }],
    aliases: ["ext", "ex"],
});

export const extinguishCommand = registerCommand(registerInformation, function* (session, { radius }) {
    const removeNearArgs = { mask: new Mask("fire"), size: radius };
    return yield* runRemoveNear(session, removeNearArgs);
});
