import { Mask } from "@modules/mask.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { createDefaultBrush } from "./brush.js";

const registerInformation = defineCommandInfo({
    name: "mask",
    permission: "worldedit.brush.options.mask",
    description: "commands.wedit:mask.description",
    usage: [{ name: "mask", type: Mask, default: new Mask() }],
});

export const maskCommand = registerCommand(registerInformation, function (session, args) {
    if (!session.hasToolProperty(null, "brush")) session.bindTool("brush", null, createDefaultBrush());
    session.setToolProperty(null, "mask", args.mask);
    return "commands.wedit:brush.mask." + (args.mask.empty() ? "disabled" : "set");
});
