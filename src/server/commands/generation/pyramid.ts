import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { PyramidShape } from "../../shapes/pyramid.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Cardinal } from "@modules/directions.js";
import type { PlayerSession } from "server/sessions.js";
import type { commandArguments } from "library/@types/classes/CommandBuilder.js";

const registerInformation = defineCommandInfo({
    name: "pyramid",
    permission: "worldedit.generation.pyramid",
    description: "commands.wedit:pyramid.description",
    usage: [{ flag: "d", name: "direction", type: Cardinal }, { flag: "h" }, { name: "pattern", type: Pattern }, { name: "size", type: "int", range: [1, null] }],
});

export function* runPyramid(session: PlayerSession, args: commandArguments<typeof registerInformation.usage>) {
    const pattern: Pattern = args.pattern;
    const isHollow = args.h;
    const size: number = args.size;

    const loc = session.getPlacementPosition();
    const pyramidShape = new PyramidShape(size, args.d?.getDirection(session.player));
    const count = yield* Jobs.run(session, 2, pyramidShape.generate(loc, pattern, null, session, { hollow: isHollow }));
    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
}

export const pyramidCommand = registerCommand(registerInformation, runPyramid);
