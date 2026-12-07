import { selectionModes } from "@modules/selection.js";
import { registerCommand, defineCommandInfo } from "../register_commands.js";


const registerInformation = defineCommandInfo({
    name: "sel",
    description: "commands.wedit:sel.description",
    aliases: ["deselect", "desel"],
    usage: [{ flag: "d" }, { subName: "cuboid" }, { subName: "extend" }, { subName: "sphere" }, { subName: "ellipsoid" }, { subName: "cyl" }, { subName: "convex" }, { subName: "_nothing" }],
});

export const deselectCommand = registerCommand(registerInformation, function (session, args) {
    const builder = session.player;
    try {
        if (Object.prototype.hasOwnProperty.call(args, "cuboid")) {
            session.selection.mode = "cuboid";
            return "commands.wedit:sel.cuboid";
        } else if (Object.prototype.hasOwnProperty.call(args, "extend")) {
            session.selection.mode = "extend";
            return "commands.wedit:sel.extend";
        } else if (Object.prototype.hasOwnProperty.call(args, "sphere")) {
            session.selection.mode = "sphere";
            return "commands.wedit:sel.sphere";
        } else if (Object.prototype.hasOwnProperty.call(args, "ellipsoid")) {
            session.selection.mode = "ellipsoid";
            return "commands.wedit:sel.ellipsoid";
        } else if (Object.prototype.hasOwnProperty.call(args, "cyl")) {
            session.selection.mode = "cylinder";
            return "commands.wedit:sel.cyl";
        } else if (Object.prototype.hasOwnProperty.call(args, "convex")) {
            session.selection.mode = "convex";
            return "commands.wedit:sel.convex";
        } else {
            session.selection.clear();
            return "commands.wedit:sel.clear";
        }
    } finally {
        if (Object.prototype.hasOwnProperty.call(args, "d")) {
            for (const mode of selectionModes) builder.removeTag(`wedit:defaultTag_${mode}`);
            builder.addTag(`wedit:defaultTag_${session.selection.mode}`);
        }
    }
});
