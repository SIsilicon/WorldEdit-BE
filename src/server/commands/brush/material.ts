import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { createDefaultBrush } from "./brush.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "material",
    permission: "worldedit.brush.options.material",
    description: "commands.wedit:material.description",
    usage: [{ name: "pattern", type: Pattern }],
});

export const materialCommand = registerCommand(registerInformation, function (session, args) {
    if (!session.hasToolProperty(null, "brush")) session.bindTool("brush", null, createDefaultBrush());
    session.setToolProperty(null, "material", args.pattern);
    return "commands.wedit:brush.material.set";
});
