import { Player } from "@minecraft/server";
import { Tool } from "./base_tool";
import { Tools } from "./tool_manager";
import { CommandPosition, Vector } from "@notbeer-api";
import { PlayerSession } from "server/sessions";
import { loftCommand } from "server/commands/generation/loft.js";

class AddLoftPointTool extends Tool {
    permission = "worldedit.generation.shape";

    use(player: Player) {
        loftCommand(player, { add_point: true, coordinates: CommandPosition.fromAbsolute(Vector.from(player.location).floor()) }, { toActionBar: true });
    }

    useOn(player: Player, session: PlayerSession, location: Vector) {
        loftCommand(player, { add_point: true, coordinates: CommandPosition.fromAbsolute(location) }, { toActionBar: true });
    }
}
Tools.register(AddLoftPointTool, "add_loft_point", "wedit:add_loft_point");

class StartLoftCurveTool extends Tool {
    permission = "worldedit.generation.shape";

    use(player: Player) {
        loftCommand(player, { start_curve: true, coordinates: CommandPosition.fromAbsolute(Vector.from(player.location).floor()) }, { toActionBar: true });
    }

    useOn(player: Player, session: PlayerSession, location: Vector) {
        loftCommand(player, { start_curve: true, coordinates: CommandPosition.fromAbsolute(location) }, { toActionBar: true });
    }
}
Tools.register(StartLoftCurveTool, "start_loft_curve", "wedit:start_loft_curve");

class RemoveLoftPointTool extends Tool {
    permission = "worldedit.generation.shape";

    use(player: Player) {
        loftCommand(player, { remove: true }, { toActionBar: true });
    }
}
Tools.register(RemoveLoftPointTool, "remove_loft_point", "wedit:remove_loft_point");

class ClearLoftPointsTool extends Tool {
    permission = "worldedit.generation.shape";

    use(player: Player) {
        loftCommand(player, { clear: true }, { toActionBar: true });
    }
}
Tools.register(ClearLoftPointsTool, "clear_loft_point", "wedit:clear_loft_points");

class FillLoftTool extends Tool {
    permission = "worldedit.generation.shape";

    use(player: Player, session: PlayerSession) {
        loftCommand(player, { set: true, pattern: session.nonEmptyGlobalPattern }, { toActionBar: true });
    }
}
Tools.register(FillLoftTool, "fill_loft", "wedit:fill_loft");
