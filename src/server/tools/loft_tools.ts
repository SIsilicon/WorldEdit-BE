import { Player } from "@minecraft/server";
import { CommandPosition, Vector } from "@notbeer-api";
import { PlayerSession } from "../sessions.js";
import { Tool } from "./base_tool.js";
import { Tools } from "./tool_manager.js";
import { loftCommand } from "../commands/generation/loft.js";

class LoftWandTool extends Tool {
    permission = "worldedit.generation.shape";

    break(player: Player, session: PlayerSession, location: Vector) {
        loftCommand(player, { frame: true, coordinates: CommandPosition.fromAbsolute(location) }, { toActionBar: true });
    }

    useOn(player: Player, session: PlayerSession, location: Vector) {
        loftCommand(player, { point: true, coordinates: CommandPosition.fromAbsolute(location) }, { toActionBar: true });
    }
}

Tools.register(LoftWandTool, "loft_wand");
