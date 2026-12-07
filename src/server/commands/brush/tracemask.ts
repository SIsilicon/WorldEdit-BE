import { Mask } from "@modules/mask.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { createDefaultBrush } from "./brush.js";

const registerInformation = defineCommandInfo({
    name: "tracemask",
    permission: "worldedit.brush.options.tracemask",
    description: "commands.wedit:tracemask.description",
    usage: [{ name: "mask", type: Mask, default: new Mask() }],
});

export const tracemaskCommand = registerCommand(registerInformation, function (session, args) {
    if (!session.hasToolProperty(null, "brush")) session.bindTool("brush", null, createDefaultBrush());
    const mask: Mask = args.mask;
    session.setToolProperty(null, "traceMask", mask.empty() ? null : mask);
    return "commands.wedit:brush.tracemask." + (mask.empty() ? "disabled" : "set");
});
