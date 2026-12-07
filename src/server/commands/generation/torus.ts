import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Cardinal } from "@modules/directions.js";
import { TorusShape } from "server/shapes/torus.js";
import type { PlayerSession } from "server/sessions.js";
import type { commandArguments } from "library/@types/classes/CommandBuilder.js";

const registerInformation = defineCommandInfo({
    name: "torus",
    permission: "worldedit.generation.torus",
    description: "commands.wedit:torus.description",
    usage: [
        { flag: "h" },
        { name: "pattern", type: Pattern },
        { name: "outerRadius", type: "float", range: [0.01, null] },
        { name: "innerRadius", type: "float", range: [0.01, null] },
        { flag: "d", name: "direction", type: Cardinal },
    ],
});

export function* runTorus(session: PlayerSession, args: commandArguments<typeof registerInformation.usage>) {
    const pattern: Pattern = args.pattern;
    const outerRadius = args.outerRadius;
    const innerRadius = args.innerRadius;
    const isHollow = args.h;

    const loc = session.getPlacementPosition();

    const cylShape = new TorusShape(outerRadius, innerRadius, args.d?.getDirection(session.player));
    const count = yield* Jobs.run(session, 2, cylShape.generate(loc, pattern, null, session, { hollow: isHollow }));
    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
}

export const torusCommand = registerCommand(registerInformation, runTorus);
