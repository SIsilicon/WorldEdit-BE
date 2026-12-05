import { CommandInfo, RawText } from "@notbeer-api";
import { registerCommand } from "../register_commands.js";

const registerInformation: CommandInfo = {
    name: "drawsel",
    permission: "worldedit.drawsel",
    description: "commands.wedit:drawsel.description",
    usage: [
        { subName: "info", args: [{ flag: "d" }, { subName: "on" }, { subName: "off" }, { subName: "_toggleInfo", args: [] }] },
        { subName: "_toggle", args: [] },
    ],
};

registerCommand(registerInformation, function (session, builder, args) {
    if (args.has("info")) {
        session.selectionInfo = args.has("on") || (!args.has("off") && !session.selectionInfo);
        if (args.has("d")) session.setSelectionInfoDefault(session.selectionInfo);
        return RawText.text(`Selection info ${session.selectionInfo ? "enabled" : "disabled"}.${args.has("d") ? " Saved as default." : ""}`);
    }

    session.drawOutlines = !session.drawOutlines;
    return RawText.translate(session.drawOutlines ? "commands.wedit:drawsel.enabled" : "commands.wedit:drawsel.disabled");
});
