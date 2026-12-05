import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { CylinderShape } from "../../shapes/cylinder.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Cardinal } from "@modules/directions.js";
import type { PlayerSession } from "server/sessions.js";
import type { commandArguments } from "library/@types/classes/CommandBuilder.js";

const registerInformation = defineCommandInfo({
    name: "cyl",
    permission: "worldedit.generation.cylinder",
    description: "commands.wedit:cyl.description",
    usage: [
        { name: "pattern", type: Pattern },
        { flag: "h" },
        { flag: "r" },
        { flag: "d", name: "direction", type: Cardinal },
        {
            subName: "_",
            args: [
                { name: "radii", type: "float", range: [0.01, null] },
                { name: "height", type: "int", default: 1, range: [1, null] },
            ],
        },
        {
            subName: "_xz",
            args: [
                { name: "radiiX", type: "float", range: [0.01, null] },
                { name: "radiiZ", type: "float", range: [0.01, null] },
                { name: "height", type: "int", default: 1, range: [1, null] },
            ],
        },
    ],
});

export function* runCyl(session: PlayerSession, args: commandArguments<typeof registerInformation.usage>) {
    const pattern: Pattern = args.pattern;
    let radii: [number, number];
    const height: number = args.height;
    const isHollow = args.h;
    const isRaised = args.r;

    if (args._xz) radii = [args.radiiX, args.radiiZ];
    else radii = [args.radii, args.radii];

    const loc = session.getPlacementPosition().offset(0, isRaised ? height / 2 : 0, 0);

    const cylShape = new CylinderShape(height, ...(<[number, number]>radii), args.d?.getDirection(session.player));
    const count = yield* Jobs.run(session, 2, cylShape.generate(loc, pattern, null, session, { hollow: isHollow }));
    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
}

export const cylCommand = registerCommand(registerInformation, runCyl);
