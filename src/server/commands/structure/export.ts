import { assertCuboidSelection } from "@modules/assert.js";
import { PlayerUtil } from "@modules/player_util.js";
import { RawText, regionSize, Server, Vector } from "@notbeer-api";
import { Player, StructureSaveMode, world } from "@minecraft/server";
import { registerCommand, defineCommandInfo } from "../register_commands.js";
import { Jobs } from "@modules/jobs.js";
import { RegionBuffer, RegionSaveOptions } from "@modules/region_buffer.js";

const registerInformation = defineCommandInfo({
    name: "export",
    permission: "worldedit.structure.export",
    description: "commands.wedit:export.description",
    usage: [{ flag: "e" }, { flag: "a" }, { name: "name", type: "string" }],
});

function writeMetaData(name: string, data: string, player: Player) {
    if (!name.includes(":")) name = "mystructure:" + name;

    const dimension = player.dimension;
    let blockLoc = PlayerUtil.getBlockLocation(player);
    while (dimension.getEntitiesAtBlockLocation(blockLoc).length) blockLoc = blockLoc.offset(0, 1, 0);
    const entity = dimension.spawnEntity(<any>"wedit:struct_meta", blockLoc);
    entity.nameTag = data;

    world.structureManager.delete(name);
    const structure = world.structureManager.createFromWorld(name, dimension, blockLoc, blockLoc, {
        includeBlocks: false,
        includeEntities: true,
        saveMode: StructureSaveMode.World,
    });
    entity.remove();
    return structure;
}

const users: Player[] = [];
export const exportCommand = registerCommand(registerInformation, function* (session, args) {
    assertCuboidSelection(session);
    const range = session.selection.getRange();
    const player = session.player;
    const dimension = player.dimension;
    const excludeAir = args.a;
    const includeEntities = args.e;

    let struct_name: string = args.name;
    if (!struct_name.includes(":")) struct_name = "wedit:" + struct_name;
    const [namespace, struct] = struct_name.split(":") as [string, string];

    yield* Jobs.run(session, 1, function* () {
        try {
            world.scoreboard.getObjective("wedit:exports") ?? world.scoreboard.addObjective("wedit:exports", "");
            if (Server.runCommand(`scoreboard players set ${struct_name} wedit:exports 1`).error) throw "Failed to save name to exports list";

            const createOptions: RegionSaveOptions = { saveAs: namespace + ":weditstructexport_" + struct, includeEntities };
            if (excludeAir) createOptions.modifier = (block) => !block.isAir;

            if (!(yield* RegionBuffer.createFromWorld(...range, dimension, createOptions))) throw "Failed to save structure";

            const size = regionSize(...range);
            const playerPos = PlayerUtil.getBlockLocation(player).add(0.5);
            const relative = Vector.sub(range[0], playerPos);
            const data = {
                size: { x: size.x, y: size.y, z: size.z },
                relative: { x: relative.x, y: relative.y, z: relative.z },
                exporter: player.name,
            };

            if (!writeMetaData(namespace + ":weditstructmeta_" + struct, JSON.stringify(data), player)) throw "Failed to save metadata";
            if (!writeMetaData("weditstructref_" + struct, struct_name, player)) throw "Failed to save reference data";
        } catch (e) {
            const [namespace, name] = struct_name.split(":") as [string, string];
            world.structureManager.delete(namespace + ":weditstructexport_" + name);
            world.structureManager.delete(namespace + ":weditstructmeta_" + name);
            world.structureManager.delete("weditstructref_" + name);
            Server.runCommand(`scoreboard players reset ${struct_name} wedit:exports`);
            console.error(e);
            throw "commands.generic.wedit:commandFail";
        }
    });

    let message = RawText.translate("commands.wedit:export.explain").with(args.name);
    if (!users.includes(player)) {
        message = message.append("text", "\n").append("translate", "commands.wedit:export.otherWorlds");
        users.push(player);
    }
    return message;
});
