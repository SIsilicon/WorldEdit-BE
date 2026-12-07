import { printLocation } from "../../util.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { RawText, CommandPosition, Vector } from "@notbeer-api";
import { Vector3 } from "@minecraft/server";
import { PlayerSession } from "server/sessions.js";

const registerInformation = defineCommandInfo({
    name: "pos1",
    permission: "worldedit.selection.pos",
    description: "commands.wedit:pos1.description",
    usage: [{ name: "coordinates", type: "xyz", default: new CommandPosition() }],
    aliases: ["1"],
});

export function setPos1(session: PlayerSession, loc: Vector3) {
    const selection = session.selection;
    const prevPoints = selection.points;
    selection.set(0, Vector.from(loc));

    if (selection.points.some((loc, idx) => !loc || !prevPoints[idx] || !loc.equals(prevPoints[idx]))) {
        const blockCount = selection.getBlockCount();
        const translate = !blockCount || !selection.isCuboid ? `worldedit.selection.${selection.mode}.primary` : `worldedit.selection.${selection.mode}.primaryArea`;
        const sub = selection.mode == "sphere" ? `${Math.round(Vector.sub(selection.points[1], selection.points[0]).length)}` : printLocation(selection.points[0]);
        return RawText.translate(translate).with(sub).with(`${blockCount}`);
    }
    return "";
}

export const pos1Command = registerCommand(registerInformation, function (session, args) {
    return setPos1(session, args.coordinates.relativeTo(session.player, true));
});
