import { Vector3, Player } from "@minecraft/server";
import { PlayerSession } from "../sessions.js";
import { Tool } from "./base_tool.js";
import { Tools } from "./tool_manager.js";
import { CommandPosition, Server } from "@notbeer-api";
import { pos1Command } from "server/commands/selection/pos1.js";
import { pos2Command } from "server/commands/selection/pos2.js";
import { hpos1Command } from "server/commands/selection/hpos1.js";
import { hpos2Command } from "server/commands/selection/hpos2.js";
import { deselectCommand } from "server/commands/selection/desel.js";

class SelectionTool extends Tool {
    permission = "worldedit.selection.pos";

    useOn(player: Player, session: PlayerSession, loc: Vector3) {
        pos2Command(player, { coordinates: CommandPosition.fromAbsolute(loc) }, { toActionBar: true });
    }

    break(player: Player, session: PlayerSession, loc: Vector3) {
        pos1Command(player, { coordinates: CommandPosition.fromAbsolute(loc) }, { toActionBar: true });
    }

    drop(player: Player) {
        deselectCommand(player, {}, { toActionBar: true });
    }
}
Tools.register(SelectionTool, "selection_wand");

class FarSelectionTool extends Tool {
    permission = "worldedit.selection.hpos";

    use(player: Player) {
        (Server.player.isSneaking(player) ? hpos1Command : hpos2Command)(player, {}, { toActionBar: true });
    }

    break(player: Player) {
        hpos1Command(player, {}, { toActionBar: true });
    }

    drop(player: Player) {
        deselectCommand(player, {}, { toActionBar: true });
    }
}
Tools.register(FarSelectionTool, "far_selection_wand");
