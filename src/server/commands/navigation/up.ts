import { PlayerUtil } from "@modules/player_util.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { getWorldHeightLimits } from "server/util.js";

const registerInformation = defineCommandInfo({
    name: "up",
    permission: "worldedit.navigation.up",
    description: "commands.wedit:up.description",
    usage: [
        {
            name: "height",
            type: "int",
            range: [0, null],
        },
    ],
});

export const upCommand = registerCommand(registerInformation, function (session, args) {
    const height = args.height;
    const player = session.player;
    const dimension = player.dimension;
    const limits = getWorldHeightLimits(dimension);
    const blockLoc = PlayerUtil.getBlockLocation(player).offset(0, 2, 0);

    for (let i = 0; i < height; i++, blockLoc.y++) {
        if (blockLoc.y >= limits[0] && blockLoc.y <= limits[1] && !dimension.getBlock(blockLoc).isAir) {
            break;
        }
    }

    blockLoc.y -= 3;
    if (blockLoc.y >= limits[0] && blockLoc.y <= limits[1]) {
        const block = dimension.getBlock(blockLoc);
        if (block.isAir) block.setType("minecraft:glass");
    }

    player.teleport(blockLoc.offset(0.5, 1, 0.5), { dimension });
    return RawText.translate("commands.wedit:up.explain");
});
