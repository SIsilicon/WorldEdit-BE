import { Server } from "@notbeer-api";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import config from "config.js";

const registerInformation = defineCommandInfo({
    name: "navwand",
    permission: "worldedit.setwand",
    description: "commands.wedit:navwand.description",
});

export const navwandCommand = registerCommand(registerInformation, function (session) {
    let item = config.navWandItem;
    const boundItems = session.getTools("navigation_wand");
    if (boundItems.length && !boundItems.includes(item)) {
        item = boundItems[0];
    }
    Server.runCommand(`give @s ${item}`, session.player);
    session.bindTool("navigation_wand", item);
    return RawText.translate("commands.wedit:navwand.explain");
});
