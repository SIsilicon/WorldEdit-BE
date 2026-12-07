import { Player } from "@minecraft/server";
import { Server } from "@notbeer-api";
import { PlayerSession } from "../../sessions.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { assertPermission } from "@modules/assert.js";
import { Mask } from "@modules/mask.js";
import { RawText } from "@notbeer-api";
import { Cardinal, CardinalDirection } from "@modules/directions.js";
import { commandArguments } from "library/@types/classes/CommandBuilder.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "tool",
    description: "commands.wedit:tool.description",
    usage: [
        { subName: "none" },
        {
            subName: "stacker",
            permission: "worldedit.tool.stack",
            description: "commands.wedit:tool.description.stacker",
            args: [
                { name: "range", type: "int", range: [1, null], default: 1 },
                { name: "mask", type: Mask, default: new Mask() },
            ],
        },
        {
            subName: "extruder",
            permission: "worldedit.tool.extruder",
            description: "commands.wedit:tool.description.extruder",
            args: [{ flag: "d" }, { name: "range", type: "int", range: [1, null], default: 1 }],
        },
        {
            subName: "selwand",
            permission: "worldedit.setwand",
            description: "commands.wedit:tool.description.selwand",
        },
        {
            subName: "navwand",
            permission: "worldedit.setwand",
            description: "commands.wedit:tool.description.navwand",
        },
        {
            subName: "farwand",
            permission: "worldedit.farwand",
            description: "commands.wedit:tool.description.farwand",
        },
        {
            subName: "cmd",
            permission: "worldedit.tool.cmd",
            description: "commands.wedit:tool.description.cmd",
            args: [{ name: "command", type: "string..." }],
        },
        {
            subName: "fill",
            permission: "worldedit.utility.fill",
            description: "commands.wedit:tool.description.fill",
            args: [
                { name: "pattern", type: Pattern },
                { name: "radius", type: "float" },
                { name: "depth", type: "int", range: [1, null], default: -1 },
                { name: "direction", type: Cardinal, default: new Cardinal(CardinalDirection.Down) },
            ],
        },
        {
            subName: "repl",
            permission: "worldedit.repl",
            description: "commands.wedit:tool.description.repl",
            args: [{ name: "pattern", type: Pattern }],
        },
        {
            subName: "cycler",
            permission: "worldedit.cycler",
            description: "commands.wedit:tool.description.cycler",
        },
        {
            subName: "loftwand",
            permission: "worldedit.generation.shape",
            description: "commands.wedit:tool.description.loftwand",
        },
    ],
});

function heldItemName(player: Player) {
    const name = Server.player.getHeldItem(player).typeId;
    return name.replace("minecraft:", "");
}

type ToolArgs = commandArguments<typeof registerInformation.usage>;

const stack_command = (session: PlayerSession, args: ToolArgs) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[1].permission);
    session.bindTool("stacker_wand", null, args.range, args.mask);
    return RawText.translate("commands.wedit:tool.bind.stacker").with(heldItemName(player));
};

const extruder_command = (session: PlayerSession, args: ToolArgs) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[1].permission);
    session.bindTool("extruder_wand", null, args.range, args.d);
    return RawText.translate("commands.wedit:tool.bind.extruder").with(heldItemName(player));
};

const selwand_command = (session: PlayerSession) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[2].permission);
    session.bindTool("selection_wand", null);
    return RawText.translate("commands.wedit:tool.bind.selwand").with(heldItemName(player));
};

const navwand_command = (session: PlayerSession) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[3].permission);
    session.bindTool("navigation_wand", null);
    return RawText.translate("commands.wedit:tool.bind.navwand").with(heldItemName(player));
};

const farwand_command = (session: PlayerSession) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[4].permission);
    session.bindTool("far_selection_wand", null);
    return RawText.translate("commands.wedit:tool.bind.farwand").with(heldItemName(player));
};

const cmd_command = (session: PlayerSession, args: ToolArgs) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[5].permission);
    session.bindTool("command_wand", null, args.command.join(" "));
    return RawText.translate("commands.wedit:tool.bind.cmd").with(heldItemName(player));
};

const fill_command = (session: PlayerSession, args: ToolArgs) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[6].permission);
    session.bindTool("fill_wand", null, args.pattern, args.radius, args.depth, args.direction);
    return RawText.translate("commands.wedit:tool.bind.fill").with(heldItemName(player));
};

const repl_command = (session: PlayerSession, args: ToolArgs) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[7].permission);
    session.bindTool("replacer_wand", null, args.pattern);
    return RawText.translate("commands.wedit:tool.bind.repl").with(heldItemName(player));
};

const cycler_command = (session: PlayerSession) => {
    const player = session.player;
    assertPermission(player, registerInformation.usage[8].permission);
    session.bindTool("cycler_wand", null);
    return RawText.translate("commands.wedit:tool.bind.cycler").with(heldItemName(player));
};

const loftwand_command = (session: PlayerSession) => {
    assertPermission(session.player, "worldedit.generation.shape");

    session.bindTool("loft_wand", "minecraft:paper");

    return RawText.translate("commands.wedit:tool.bind.loftwand").with("paper");
};

export const toolCommand = registerCommand(registerInformation, function (session, args) {
    let msg: RawText;
    if (args.stacker) {
        msg = stack_command(session, args);
    } else if (args.extruder) {
        msg = extruder_command(session, args);
    } else if (args.selwand) {
        msg = selwand_command(session);
    } else if (args.navwand) {
        msg = navwand_command(session);
    } else if (args.farwand) {
        msg = farwand_command(session);
    } else if (args.cmd) {
        msg = cmd_command(session, args);
    } else if (args.fill) {
        msg = fill_command(session, args);
    } else if (args.repl) {
        msg = repl_command(session, args);
    } else if (args.cycler) {
        msg = cycler_command(session);
    } else if (args.loftwand) {
        msg = loftwand_command(session);
    } else {
        session.unbindTool(null);
        return "commands.wedit:tool.unbind";
    }
    return msg.append("text", "\n").append("translate", "commands.generic.wedit:unbindInfo").with(";tool none");
});
