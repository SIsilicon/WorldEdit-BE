import { Server } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "blockid",
    aliases: ["id"],
    permission: "worldedit.blockid",
    description: "commands.wedit:blockid.description",
    usage: [{ flag: "d" }],
});

export const blockidCommand = registerCommand(registerInformation, function (session, args) {
    const block = session.player.getBlockFromViewDirection({ includePassableBlocks: true })?.block;
    if (block) {
        let id = block.typeId;
        if (id.startsWith("minecraft:")) id = id.slice("minecraft:".length);
        if (args.d) return `${id}:${Server.block.statesToDataValue(block.permutation.getAllStates())}`;
        const states = Object.entries(block.permutation.getAllStates());
        if (states.length) id += `[${states.map(([key, value]) => `${key}=${value}`).join(",")}]`;
        return id;
    } else {
        return "commands.wedit:blockid.noBlock";
    }
});
