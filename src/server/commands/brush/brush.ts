import { PlayerSession } from "../../sessions.js";
import { SphereBrush } from "../../brushes/sphere_brush.js";
import { CylinderBrush } from "../../brushes/cylinder_brush.js";
import { SmoothBrush } from "../../brushes/smooth_brush.js";
import { assertClipboard, assertPermission } from "@modules/assert.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { RawText } from "@notbeer-api";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { StructureBrush } from "server/brushes/structure_brush.js";
import { ErosionBrush, ErosionType } from "server/brushes/erosion_brush.js";
import { OverlayBrush } from "server/brushes/overlay_brush.js";
import { BlobBrush } from "server/brushes/blob_brush.js";
import { commandArguments } from "library/@types/classes/CommandBuilder.js";
import { RaiseBrush } from "server/brushes/raise_brush.js";
import { Easing } from "@modules/easing.js";
import { TerrainBrush } from "server/brushes/terrain_brush.js";
import { getTerrainHeightmapCategoryNames, getTerrainHeightmapNames, hasTerrainHeightmap } from "server/brushes/terrain_heightmaps.js";

const registerInformation = defineCommandInfo({
    name: "brush",
    description: "commands.wedit:brush.description",
    aliases: ["br"],
    usage: [
        { subName: "none" },
        {
            subName: "sphere",
            permission: "worldedit.brush.sphere",
            description: "commands.wedit:brush.description.sphere",
            args: [{ flag: "h" }, { name: "pattern", type: Pattern }, { name: "radius", type: "float", default: 3 }],
        },
        {
            subName: "cyl",
            permission: "worldedit.brush.cylinder",
            description: "commands.wedit:brush.description.cyl",
            args: [{ flag: "h" }, { name: "pattern", type: Pattern }, { name: "radius", type: "float", default: 3 }, { name: "height", type: "int", default: 3 }],
        },
        {
            subName: "smooth",
            permission: "worldedit.brush.smooth",
            description: "commands.wedit:brush.description.smooth",
            args: [
                { name: "radius", type: "float", default: 2 },
                { name: "iterations", type: "int", default: 4 },
                { name: "mask", type: Mask, default: new Mask() },
            ],
        },
        {
            subName: "raise",
            permission: "worldedit.brush.raise",
            description: "commands.wedit:brush.description.raise",
            args: [
                { name: "radius", type: "float", default: 3 },
                { name: "height", type: "int", default: 1 },
                {
                    subName: "falloff",
                    args: [
                        { name: "falloffAmount", type: "float", range: [0, 1] },
                        { name: "falloffType", type: Easing, default: new Easing() },
                    ],
                },
                {
                    subName: "_",
                    args: [],
                },
                { flag: "m", name: "mask", type: Mask },
            ],
        },
        {
            subName: "struct",
            permission: "worldedit.brush.struct",
            description: "commands.wedit:brush.description.struct",
            args: [
                { flag: "r" },
                {
                    subName: "clipboard",
                    args: [{ name: "mask", type: Mask, default: new Mask() }],
                },
                {
                    subName: "_",
                    args: [{ name: "structureName", type: "string..." }],
                },
            ],
        },
        {
            subName: "erode",
            permission: "worldedit.brush.erosion",
            description: "commands.wedit:brush.description.erosion",
            args: [
                {
                    subName: "_",
                    args: [{ name: "radius", type: "float", default: 3 }],
                },
                {
                    subName: "lift",
                    args: [{ name: "radius", type: "float", default: 3 }],
                },
                {
                    subName: "fill",
                    args: [{ name: "radius", type: "float", default: 3 }],
                },
                {
                    subName: "melt",
                    args: [{ name: "radius", type: "float", default: 3 }],
                },
                {
                    subName: "smooth",
                    args: [{ name: "radius", type: "float", default: 3 }],
                },
            ],
        },
        {
            subName: "overlay",
            permission: "worldedit.brush.overlay",
            description: "commands.wedit:brush.description.overlay",
            args: [
                { name: "pattern", type: Pattern },
                { name: "radius", type: "float", default: 3 },
                { name: "depth", type: "int", default: 1 },
                { name: "mask", type: Mask, default: new Mask() },
            ],
        },
        {
            subName: "blob",
            permission: "worldedit.brush.blob",
            description: "commands.wedit:brush.description.blob",
            args: [
                { name: "pattern", type: Pattern },
                { name: "radius", type: "float", default: 3 },
                { name: "growPercent", type: "int", default: 50, range: [1, 99] },
                { name: "smoothness", type: "int", default: 0, range: [0, 6] },
            ],
        },
        {
            subName: "terrain",
            permission: "worldedit.brush.terrain",
            description: "commands.wedit:brush.description.terrain",
            args: [
                {
                    subName: "list",
                    args: [],
                },
                {
                    subName: "_",
                    args: [
                        {
                            name: "radius",
                            type: "int",
                            range: [1, null],
                        },
                        {
                            name: "intensity",
                            type: "int",
                            range: [1, 10],
                            default: 1,
                        },
                        {
                            subName: "pull",
                            args: [
                                {
                                    name: "heightmap",
                                    type: "string",
                                    default: "mountain1",
                                },
                                {
                                    subName: "flat",
                                    args: [],
                                },
                                {
                                    subName: "_",
                                    args: [],
                                },
                            ],
                        },
                        {
                            subName: "push",
                            args: [
                                {
                                    name: "heightmap",
                                    type: "string",
                                    default: "mountain1",
                                },
                                {
                                    subName: "flat",
                                    args: [],
                                },
                                {
                                    subName: "_",
                                    args: [],
                                },
                            ],
                        },
                        {
                            subName: "_",
                            args: [],
                        },
                    ],
                },
            ],
        },
    ],
});

export function createDefaultBrush() {
    return new SphereBrush(1, new Pattern("cobblestone"), false);
}

type BrushArgs = commandArguments<typeof registerInformation.usage>;

const sphereSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[1].permission);
    session.bindTool("brush", null, new SphereBrush(args.radius, args.pattern, args.h));
    return RawText.translate("commands.wedit:brush.bind.sphere").with(args.radius);
};

const cylinderSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[2].permission);
    session.bindTool("brush", null, new CylinderBrush(args.radius, args.height, args.pattern, args.h));
    return RawText.translate("commands.wedit:brush.bind.cylinder").with(args.radius).with(args.height);
};

const smoothSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[3].permission);
    session.bindTool("brush", null, new SmoothBrush(args.radius, args.iterations, args.mask));

    const msg = "commands.wedit:brush.bind.smooth." + (args.mask.empty() ? "noFilter" : "filter");
    return RawText.translate(msg).with(args.radius).with(args.iterations);
};

const raiseSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[4].permission);
    const heightMask = args.m ?? new Mask();
    const falloffType = args.falloffType ?? new Easing();
    const falloffAmount = args.falloffAmount ?? 0;
    session.bindTool("brush", null, new RaiseBrush(args.radius, args.height, heightMask, falloffType, falloffAmount));

    const msg = "commands.wedit:brush.bind.raise." + (heightMask.empty() ? "noFilter" : "filter");
    return RawText.translate(msg).with(args.radius);
};

const structSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[5].permission);
    const clipboard = args.clipboard;
    if (clipboard) assertClipboard(session);

    session.bindTool("brush", null, new StructureBrush(clipboard ? session.clipboard : args.structureName, args.mask, !args.r));
    const msg = "commands.wedit:brush.bind." + (clipboard ? "clipboard" : "struct");
    return RawText.translate(msg).with(args.structureName.join(" "));
};

const erodeSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[6].permission);

    let type = ErosionType.DEFAULT;
    if (args.lift) type = ErosionType.LIFT;
    else if (args.fill) type = ErosionType.FILL;
    else if (args.melt) type = ErosionType.MELT;
    else if (args.smooth) type = ErosionType.SMOOTH;

    session.bindTool("brush", null, new ErosionBrush(args.radius, type));
    session.setToolProperty(null, "traceMask", new Mask("!water,air,lava"));
    return RawText.translate("commands.wedit:brush.bind.erosion").with(args.radius);
};

const overlaySubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[7].permission);
    session.bindTool("brush", null, new OverlayBrush(args.radius, args.depth, args.pattern, args.mask));
    session.setToolProperty(null, "traceMask", new Mask("!water,air,lava"));
    return RawText.translate("commands.wedit:brush.bind.overlay").with(args.radius);
};

const blobSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[8].permission);
    session.bindTool("brush", null, new BlobBrush(args.radius, args.pattern, args.growPercent, args.smoothness));
    session.setToolProperty(null, "traceMask", new Mask("!water,air,lava"));
    return RawText.translate("commands.wedit:brush.bind.blob").with(args.radius);
};

const terrainSubCommand = (session: PlayerSession, args: BrushArgs) => {
    assertPermission(session.player, registerInformation.usage[9].permission);

    let heightmap = args.heightmap ?? "mountain1";

    let flat = args.flat === true;

    // Allows:
    // ;br terrain 50 10 pull flat
    //
    // "flat" would otherwise be parsed as
    // the optional heightmap string.
    if (heightmap === "flat") {
        heightmap = "mountain1";
        flat = true;
    }

    if (!hasTerrainHeightmap(heightmap)) {
        throw RawText.translate("commands.wedit:brush.terrain.invalidHeightmap").with(heightmap);
    }

    const mode = args.push ? "push" : "pull";

    session.bindTool("brush", null, new TerrainBrush(args.radius, args.intensity, mode, heightmap, flat));

    session.setToolProperty(null, "traceMask", new Mask("!water,air,lava"));

    return RawText.translate("commands.wedit:brush.bind.terrain").with(args.radius).with(args.intensity).with(mode).with(heightmap).with(flat ? "flat" : "normal");
};

const terrainListSubCommand = (session: PlayerSession) => {
    assertPermission(session.player, registerInformation.usage[9].permission);

    const categories = getTerrainHeightmapCategoryNames().map((name) => `${name} (random)`);
    const names = getTerrainHeightmapNames();

    return RawText.translate("commands.wedit:brush.terrain.list").with([...categories, ...names].join(", "));
};

export const brushCommand = registerCommand(registerInformation, function (session, args) {
    let msg: RawText;
    if (args.erode) {
        msg = erodeSubCommand(session, args);
    } else if (args.sphere) {
        msg = sphereSubCommand(session, args);
    } else if (args.cyl) {
        msg = cylinderSubCommand(session, args);
    } else if (args.smooth) {
        msg = smoothSubCommand(session, args);
    } else if (args.raise) {
        msg = raiseSubCommand(session, args);
    } else if (args.struct) {
        msg = structSubCommand(session, args);
    } else if (args.overlay) {
        msg = overlaySubCommand(session, args);
    } else if (args.blob) {
        msg = blobSubCommand(session, args);
    } else if (args.terrain) {
        if (args.list) {
            return terrainListSubCommand(session);
        }

        msg = terrainSubCommand(session, args);
    } else {
        session.unbindTool(null);
        return "commands.wedit:brush.unbind";
    }
    return msg.append("text", "\n").append("translate", "commands.generic.wedit:unbindInfo").with(";brush none");
});
