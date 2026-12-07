import { Player } from "@minecraft/server";
import { Tool } from "./base_tool.js";
import { Tools } from "./tool_manager.js";
import { PlayerUtil } from "@modules/player_util.js";
import { Server } from "@notbeer-api";
import { getWorldHeightLimits } from "server/util.js";
import { unstuckCommand } from "server/commands/navigation/unstuck.js";
import { thruCommand } from "server/commands/navigation/thru.js";
import { jumptoCommand } from "server/commands/navigation/jumpto.js";

class NavigationTool extends Tool {
    permission = "worldedit.navigation";

    use(player: Player) {
        const dimension = player.dimension;
        const limits = getWorldHeightLimits(dimension);
        const blockLoc = PlayerUtil.getBlockLocation(player).offset(0, 1, 0);
        if (blockLoc.y >= limits[0] && blockLoc.y <= limits[1] && !dimension.getBlock(blockLoc).isAir) {
            unstuckCommand(player, {}, { toActionBar: true });
        } else if (Server.player.isSneaking(player)) {
            thruCommand(player, {}, { toActionBar: true });
        } else {
            jumptoCommand(player, {}, { toActionBar: true });
        }
    }
}
Tools.register(NavigationTool, "navigation_wand");
