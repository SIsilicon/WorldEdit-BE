import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { createDefaultBrush } from "./brush.js";

const registerInformation = defineCommandInfo({
    name: "range",
    permission: "worldedit.brush.options.range",
    description: "commands.wedit:range.description",
    usage: [{ name: "range", type: "int", range: [1, null], default: -1 }],
});

export const rangeCommand = registerCommand(registerInformation, function (session, args) {
    if (!session.hasToolProperty(null, "brush")) session.bindTool("brush", null, createDefaultBrush());
    session.setToolProperty(null, "range", args.range);
    return "commands.wedit:brush.range.set";
});
