import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Server } from "@notbeer-api";
import { RawText } from "@notbeer-api";
import config from "config.js";

const registerInformation = defineCommandInfo({
    name: "limit",
    permission: "worldedit.limit",
    description: "commands.wedit:limit.description",
    usage: [{ name: "limit", type: "int", range: [1, null], default: -1 }],
});

export const limitCommand = registerCommand(registerInformation, function (session, args) {
    let changeLimit = args.limit == -1 ? config.defaultChangeLimit : args.limit;
    if (changeLimit == -1) {
        changeLimit = Infinity;
    }
    if (!Server.player.hasPermission(session.player, "worldedit.limit.unrestricted") && config.maxChangeLimit != -1 && changeLimit > config.maxChangeLimit) {
        throw RawText.translate("commands.wedit:limit.tooHigh").with(config.maxChangeLimit);
    }
    session.changeLimit = changeLimit;
    return RawText.translate("commands.wedit:limit.set").with(changeLimit);
});
