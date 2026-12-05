import { Server } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import config from "config.js";

const registerInformation = defineCommandInfo({
    name: "kit",
    permission: "worldedit.kit",
    description: "commands.wedit:kit.description",
});

export const kitCommand = registerCommand(registerInformation, function (session) {
    const player = session.player;
    const items = [
        // HOTBAR ITEMS
        config.wandItem,
        "wedit:selection_fill",
        "wedit:pattern_picker",
        "wedit:copy_button",
        "wedit:cut_button",
        "wedit:paste_button",
        "wedit:undo_button",
        "wedit:redo_button",
        "wedit:config_button",
        // INVENTORY ITEMS
        "wedit:flip_button",
        "wedit:rotate_cw_button",
        "wedit:rotate_ccw_button",
        "wedit:mask_picker",
        "wedit:draw_line",
        "wedit:spawn_glass",
    ];

    for (const item of items) {
        if (Server.player.getItemCount(player, item).length == 0) {
            Server.runCommand(`give @s ${item}`, player);
        }
    }
    session.bindTool("selection_wand", config.wandItem);

    return "commands.wedit:kit.explain";
});
