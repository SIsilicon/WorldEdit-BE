import { Server } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { RawText } from "@notbeer-api";
import config from "config.js";

const registerInformation = defineCommandInfo({
    name: "wand",
    permission: "worldedit.wand",
    description: "commands.wedit:wand.description",
});

export const wandCommand = registerCommand(registerInformation, function (session) {
    let item = config.wandItem;
    const boundItems = session.getTools("selection_wand");
    if (boundItems.length && !boundItems.includes(item)) item = boundItems[0];
    Server.runCommand(`give @s ${item}`, session.player);
    session.bindTool("selection_wand", item);
    return RawText.translate("commands.wedit:wand.explain");
});
