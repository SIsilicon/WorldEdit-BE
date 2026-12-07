import { axis, RawText, regionSize } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { assertCuboidSelection } from "@modules/assert.js";
import { Pattern } from "@modules/pattern.js";

const registerInformation = defineCommandInfo({
    name: "gradient",
    aliases: ["grad"],
    permission: "worldedit.generation.gradient",
    description: "commands.wedit:gradient.description",
    usage: [
        {
            subName: "create",
            aliases: ["c"],
            args: [
                { flag: "s" },
                { flag: "f", name: "fade", type: "float", range: [0, 1] },
                { name: "id", type: "string" },
                { name: "patterns", type: Pattern, variadic: true, default: [new Pattern("stone")] },
            ],
        },
        {
            subName: "delete",
            aliases: ["d", "remove", "del"],
            args: [{ name: "id", type: "string" }],
        },
        { subName: "list", aliases: ["help"] },
    ],
});

function truncateStringFromMiddle(str: string, length: number) {
    if (str.length <= length) return str;
    const halfLength = Math.floor((length - 3) / 2);
    const start = str.slice(0, halfLength);
    const end = str.slice(str.length - halfLength);
    return start + "..." + end;
}

export const gradientCommand = registerCommand(registerInformation, function (session, args) {
    if (args.create) {
        const patterns = [];
        if (args.s) {
            assertCuboidSelection(session);
            const [min, max] = session.selection.getRange();
            const size = regionSize(min, max);
            const dim = session.player.dimension;
            let s: axis, t: axis, u: axis;
            if (size.x > size.y && size.x > size.z) ((s = "y"), (t = "z"), (u = "x"));
            else if (size.z > size.x && size.z > size.y) ((s = "x"), (t = "y"), (u = "z"));
            else ((s = "x"), (t = "z"), (u = "y"));

            for (let i = min[u]; i <= max[u]; i++) {
                const pattern = new Pattern();
                for (let j = min[s]; j <= max[s]; j++) {
                    for (let k = min[t]; k <= max[t]; k++) {
                        pattern.addBlock(dim.getBlock(<any>{ [s]: j, [t]: k, [u]: i }).permutation);
                    }
                }
                patterns.push(pattern);
            }
        } else {
            patterns.push(...args.patterns);
        }

        session.createGradient(args.id, args.f ?? 1.0, patterns);
        return RawText.translate("commands.wedit:gradient.create").with(args.id);
    } else if (args.delete) {
        if (session.getGradientNames().includes(args.id)) {
            session.deleteGradient(args.id);
            return RawText.translate("commands.wedit:gradient.delete").with(args.id);
        } else {
            throw RawText.translate("commands.wedit:gradient.noExist").with(args.id);
        }
    } else if (args.list) {
        const gradients = session.getGradientNames();
        if (gradients.length)
            return gradients
                .map((id) => {
                    const patterns = session.getGradient(id).patterns;
                    const patternStr = patterns.map((p) => `"${p.toString()}"`).join(", ");
                    return `- ${id} (${truncateStringFromMiddle(patternStr, 100)})`;
                })
                .join("\n");
        else "commands.wedit:gradient.none";
    }
});
