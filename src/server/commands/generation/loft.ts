import { Jobs } from "@modules/jobs.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { CommandPosition, RawText, Vector } from "@notbeer-api";
import { LoftShape } from "server/shapes/loft.js";
import { printLocation } from "server/util.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "loft",
    permission: "worldedit.generation.shape",
    description: "commands.wedit:loft.description",
    usage: [
        { subName: "start_curve", args: [{ name: "coordinates", type: "xyz", default: new CommandPosition() }] },
        { subName: "add_point", args: [{ name: "coordinates", type: "xyz", default: new CommandPosition() }] },
        { subName: "set", args: [{ name: "pattern", type: Pattern }] },
        { subName: "remove" },
        { subName: "clear" },
    ],
});

export const loftCommand = registerCommand(registerInformation, function* (session, args) {
    const coordinates = args.coordinates ? Vector.from(args.coordinates.relativeTo(session.player)).floor() : undefined;
    if (args.start_curve) {
        if (!session.loft) session.loft = new LoftShape([[coordinates!]]);
        else session.loft.newCurve(coordinates);
        return RawText.translate("commands.wedit:loft.started").with(printLocation(coordinates));
    } else if (args.add_point) {
        if (!session.loft) session.loft = new LoftShape([[coordinates!]]);
        else session.loft.addPoint(coordinates);
        return RawText.translate("commands.wedit:loft.added").with(printLocation(coordinates));
    } else if (args.clear) {
        session.loft = undefined;
        return "commands.wedit:loft.cleared";
    } else if (args.remove) {
        if (!session.loft.removeLastPoint()) session.loft = undefined;
        return session.loft ? "commands.wedit:loft.removed" : "commands.wedit:loft.removed.last";
    } else if (args.set) {
        if (!session.loft) throw "commands.wedit:loft.notStarted";
        const count = yield* Jobs.run(session, 2, session.loft.generate(Vector.ZERO, args.pattern, undefined, session));
        return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
    }

    return "";
});
