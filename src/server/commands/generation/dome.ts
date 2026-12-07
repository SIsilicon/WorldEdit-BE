import { Jobs } from "@modules/jobs.js";
import { Pattern } from "@modules/pattern.js";
import { Cardinal } from "@modules/directions.js";
import { RawText, Vector } from "@notbeer-api";
import { SphereShape } from "../../shapes/sphere.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "dome",
    permission: "worldedit.generation.sphere",
    description: "commands.wedit:dome.description",
    usage: [
        { name: "pattern", type: Pattern },
        { flag: "d", name: "direction", type: Cardinal },
        { name: "radius", type: "float", range: [0.01, null] },
        { name: "thickness", type: "float", default: 0, range: [0, null] },
    ],
});

export const domeCommand = registerCommand(registerInformation, function* (session, args) {
    const builder = session.player;
    const pattern: Pattern = args.pattern;
    const radius: number = args.radius;
    const thickness: number = args.thickness;

    const direction = (<Cardinal>args.d)?.getDirection(builder) ?? new Vector(0, 1, 0);
    const loc = session.getPlacementPosition();

    const domeShape = new SphereShape(radius, radius, radius, direction);

    const count = yield* Jobs.run(
        session,
        2,
        domeShape.generate(loc, pattern, null, session, {
            hollow: thickness > 0,
            hollowThickness: thickness || 1,
        })
    );

    return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
});
