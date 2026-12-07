import { selectionModes } from "@modules/selection.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "sel",
    description: "commands.wedit:sel.description",
    aliases: ["deselect", "desel"],
    usage: [{ flag: "d" }, { subName: "cuboid" }, { subName: "extend" }, { subName: "sphere" }, { subName: "cyl" }, { subName: "convex" }, { subName: "_nothing" }],
});

export const deselectCommand = registerCommand(registerInformation, function (session, args) {
    try {
        if (args.cuboid) {
            session.selection.mode = "cuboid";
            return "commands.wedit:sel.cuboid";
        } else if (args.extend) {
            session.selection.mode = "extend";
            return "commands.wedit:sel.extend";
        } else if (args.sphere) {
            session.selection.mode = "sphere";
            return "commands.wedit:sel.sphere";
        } else if (args.cyl) {
            session.selection.mode = "cylinder";
            return "commands.wedit:sel.cyl";
        } else if (args.convex) {
            session.selection.mode = "convex";
            return "commands.wedit:sel.convex";
        } else {
            session.selection.clear();
            return "commands.wedit:sel.clear";
        }
    } finally {
        if (args.d) {
            const player = session.player;
            for (const mode of selectionModes) player.removeTag(`wedit:defaultTag_${mode}`);
            player.addTag(`wedit:defaultTag_${session.selection.mode}`);
        }
    }
});
