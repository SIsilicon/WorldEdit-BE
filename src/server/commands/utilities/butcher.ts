import { RawText } from "@notbeer-api";
import { EntityQueryOptions } from "@minecraft/server";
import { registerCommand, defineCommandInfo } from "../register_commands.js";

const registerInformation = defineCommandInfo({
    name: "butcher",
    permission: "worldedit.utility.butcher",
    description: "commands.wedit:butcher.description",
    usage: [
        { flag: "p" }, //	Also kill pets
        { flag: "n" }, //	Also kill NPCs
        { flag: "g" }, //	Also kill golems
        { flag: "a" }, //	Also kill animals
        { flag: "b" }, //	Also kill ambient mobs
        { flag: "t" }, //	Also kill mobs with name tags
        { flag: "r" }, //	Also destroy armor stands
        { flag: "w" }, //	Also kill water mobs
        { flag: "f" }, //	Also kill all friendly mobs (Applies the flags -abgnpt)
        { name: "radius", type: "int", range: [1, null], default: -1 },
    ],
});

const animals = [
    "minecraft:armadillo",
    "minecraft:cow",
    "minecraft:pig",
    "minecraft:chicken",
    "minecraft:sheep",
    "minecraft:wolf",
    "minecraft:fox",
    "minecraft:rabbit",
    "minecraft:ocelot",
    "minecraft:cat",
    "minecraft:llama",
    "minecraft:goat",
    "minecraft:donkey",
    "minecraft:frog",
    "minecraft:horse",
    "minecraft:mooshroom",
    "minecraft:panda",
    "minecraft:parrot",
    "minecraft:polar_bear",
];

const ambientMobs = ["minecraft:bee", "minecraft:bat"];

export const butcherCommand = registerCommand(registerInformation, function (session, args) {
    const dimension = session.player.dimension;
    const radius: number = args.radius < 0 ? undefined : args.radius;

    const allFriendlies = args.f;
    const flags = {
        p: args.p || allFriendlies,
        n: args.n || allFriendlies,
        g: args.g || allFriendlies,
        a: args.a || allFriendlies,
        b: args.b || allFriendlies,
        t: args.t || allFriendlies,
        w: args.w,
        r: args.r,
    };

    let allOff = true;
    for (const flag in flags) if (flags[flag as keyof typeof flags]) allOff = false;

    let entityCount = 0;
    const entityQuery: EntityQueryOptions = { excludeTypes: ["minecraft:player"], location: session.getPlacementPosition(), maxDistance: radius };
    for (const entity of dimension.getEntities(entityQuery)) {
        let matches = false;

        if (allOff) matches = true;
        else if (flags.g && entity.typeId.match(/golem/)) matches = true;
        else if (flags.t && entity.nameTag) matches = true;
        else if (flags.r && entity.typeId == "minecraft:armor_stand") matches = true;
        else if (flags.n && entity.typeId.match(/(villager)|(wandering_trader)|(npc)/)) matches = true;
        else if (flags.p && entity.hasComponent("minecraft:is_tamed")) matches = true;
        else if (flags.a && animals.includes(entity.typeId)) matches = true;
        else if (flags.b && ambientMobs.includes(entity.typeId)) matches = true;
        else if (flags.w && entity.matches({ families: ["aquatic"] })) matches = true;

        if (matches) {
            try {
                entity.kill();
                entityCount++;
                // eslint-disable-next-line no-empty
            } catch {}
        }
    }

    return RawText.translate("commands.wedit:butcher.explain").with(entityCount);
});
