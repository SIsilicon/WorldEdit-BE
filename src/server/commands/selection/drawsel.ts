import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "drawsel",
    permission: "worldedit.drawsel",
    description: "commands.wedit:drawsel.description",
    usage: [
        { subName: "info", args: [{ flag: "d" }, { subName: "on" }, { subName: "off" }, { subName: "_toggleInfo", args: [] }] },
        { subName: "_toggle", args: [] },
    ],
});

export const drawselCommand = registerCommand(registerInformation, function (session, args) {
    if (Object.prototype.hasOwnProperty.call(args, "info")) {
        session.selectionInfo = Object.prototype.hasOwnProperty.call(args, "on") || (!Object.prototype.hasOwnProperty.call(args, "off") && !session.selectionInfo);
        if (Object.prototype.hasOwnProperty.call(args, "d")) session.setSelectionInfoDefault(session.selectionInfo);
        return RawText.text(`Selection info ${session.selectionInfo ? "enabled" : "disabled"}.${Object.prototype.hasOwnProperty.call(args, "d") ? " Saved as default." : ""}`);
    }

    session.drawOutlines = !session.drawOutlines;
    return RawText.translate(session.drawOutlines ? "commands.wedit:drawsel.enabled" : "commands.wedit:drawsel.disabled");
});
