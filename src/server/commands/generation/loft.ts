import { Jobs } from "@modules/jobs.js";
import { CommandPosition, RawText, Vector } from "@notbeer-api";
import { LoftShape } from "../../shapes/loft.js";
import { printLocation } from "../../util.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { getWorldHeightLimits } from "../../util.js";
import { Pattern } from "@modules/pattern.js";
import type { commandArgList } from "library/@types/classes/CommandBuilder.js";

const coordinateArgs = [
    {
        name: "coordinates",
        type: "xyz",
        default: new CommandPosition(),
    },
] as const satisfies commandArgList;

const setArgs = [
    { flag: "p" },
    { flag: "o" },
    { flag: "c" },
    { flag: "d" },
    { name: "pattern", type: Pattern },
    {
        name: "count",
        type: "int",
        default: 0,
        range: [0, null],
    },
] as const satisfies commandArgList;

const registerInformation = defineCommandInfo({
    name: "loft",
    permission: "worldedit.generation.shape",
    description: "commands.wedit:loft.description",
    usage: [
        {
            subName: "frame",
            description: "commands.wedit:loft.description.frame",
            args: coordinateArgs,
        },
        {
            subName: "f",
            args: coordinateArgs,
        },
        {
            subName: "point",
            description: "commands.wedit:loft.description.point",
            args: coordinateArgs,
        },
        {
            subName: "p",
            args: coordinateArgs,
        },
        {
            subName: "set",
            description: "commands.wedit:loft.description.set",
            args: setArgs,
        },
        {
            subName: "s",
            args: setArgs,
        },
        {
            subName: "remove",
            description: "commands.wedit:loft.description.remove",
            args: [{ flag: "c" }],
        },
        {
            subName: "r",
        },
        {
            subName: "clear",
            description: "commands.wedit:loft.description.clear",
        },
        {
            subName: "c",
        },
    ],
});

export const loftCommand = registerCommand(registerInformation, function* (session, args) {
    const player = session.player;
    const coordinates = args.coordinates ? Vector.from(args.coordinates.relativeTo(player)).floor() : undefined;

    if (args.frame || args.f) {
        if (!session.loft) {
            session.loft = new LoftShape([[coordinates!]]);
        } else {
            session.loft.newCurve(coordinates!);
        }

        return RawText.translate("commands.wedit:loft.frame").with(printLocation(coordinates));
    }

    if (args.remove || args.r) {
        if (!session.loft) {
            throw "commands.wedit:loft.notStarted";
        }

        const hasPoints = args.c ? session.loft.removeClosestPoint(player.location) : session.loft.removeLastPoint();

        if (!hasPoints) {
            session.loft = undefined;
        }

        return session.loft ? "commands.wedit:loft.removed" : "commands.wedit:loft.removed.last";
    }

    if (args.set || args.s) {
        if (!session.loft) {
            throw "commands.wedit:loft.notStarted";
        }

        const pattern = args.pattern;
        const countArg = args.count;

        const [minY] = getWorldHeightLimits(player.dimension);

        session.loft.setGenerationOptions({
            lowPoly: !!args.p,
            outlineOnly: !!args.o,
            close: !!args.c,
            drop: !!args.d,

            count: countArg > 0 ? countArg : undefined,

            dropMinY: minY,
        });

        try {
            const count = yield* Jobs.run(session, 2, session.loft.generate(Vector.ZERO, pattern, undefined, session));

            return RawText.translate("commands.wedit:blocks.created").with(`${count}`);
        } finally {
            session.loft.resetGenerationOptions();
        }
    }

    if (args.point || args.p) {
        if (!session.loft) {
            session.loft = new LoftShape([[coordinates!]]);
        } else {
            session.loft.addPoint(coordinates!);
        }

        return RawText.translate("commands.wedit:loft.point").with(printLocation(coordinates));
    }

    if (args.clear || args.c) {
        session.loft = undefined;
        return "commands.wedit:loft.cleared";
    }

    return "";
});
