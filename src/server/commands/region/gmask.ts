import { Mask } from "@modules/mask.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "gmask",
    aliases: ["gm"],
    permission: "worldedit.global-mask",
    description: "commands.wedit:gmask.description",
    usage: [{ name: "mask", type: Mask, default: new Mask() }],
});

export const gmaskCommand = registerCommand(registerInformation, function (session, args) {
    session.globalMask = args.mask;
    if (!args.mask.empty()) {
        return RawText.translate("commands.wedit:gmask.set");
    } else {
        return RawText.translate("commands.wedit:gmask.disabled");
    }
});
