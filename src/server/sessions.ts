import { Player, system, Vector3 } from "@minecraft/server";
import { Server, Vector, VectorSet, setTickTimeout, contentLog, Databases, everyCall } from "@notbeer-api";
import { Tools } from "./tools/tool_manager.js";
import { createHistoryBufferForSession, History } from "@modules/history.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { PlayerUtil } from "@modules/player_util.js";
import { RegionBuffer, RegionSaveOptions } from "@modules/region_buffer.js";
import { createSelectionForPlayer, Selection, selectMode } from "@modules/selection.js";
import { ConfigContext } from "./ui/types.js";
import config from "config.js";
import { Database } from "library/@types/classes/databaseBuilder.js";
import { LoftShape } from "./shapes/loft.js";
import { SphereShape } from "./shapes/sphere.js";
import { CuboidShape } from "./shapes/cuboid.js";
import { CylinderShape } from "./shapes/cylinder.js";
import { EventEmitter } from "library/classes/eventEmitter.js";

const playerSessions: Map<string, PlayerSession> = new Map();
const pendingDeletion: Map<string, [number, PlayerSession]> = new Map();

Server.on("playerChangeDimension", (ev) => {
    playerSessions.get(ev.player.id)?.selection.clear();
});

interface regionTransform {
    originalLoc?: Vector;
    originalDim?: string;
    offset: Vector;
    rotation: Vector;
    scale: Vector;
}

interface superPickaxe {
    enabled: boolean;
    mode: "single" | "area" | "recursive";
    range: number;
}

interface gradients {
    [id: string]: { dither: number; patterns: Pattern[] };
}

Databases.addParser((key, value, databaseName) => {
    if (databaseName === "gradients" && value && typeof value === "object" && value.patterns) {
        try {
            value.patterns = (<string[]>value.patterns).map((v) => new Pattern(v));
            return value;
        } catch {
            contentLog.error(`Failed to load gradient ${key}`);
        }
    } else {
        return value;
    }
});

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== "wedit:reset_gradients_database" || !sourceEntity) return;
    Databases.delete("gradients", sourceEntity);
});

/**
 * Represents a WorldEdit user's current session with the addon.
 * It manages their selections, operation history, and other things related to WorldEdit per player.
 */
export class PlayerSession extends EventEmitter<{ gradientListUpdated: [list: string[]] }> {
    private static readonly INCLUDE_ENTITIES_PROPERTY = "wedit:includeEntities";
    private static readonly INCLUDE_AIR_PROPERTY = "wedit:includeAir";
    private static readonly CONTINUOUS_STROKES_PROPERTY = "wedit:continuousStrokes";

    /**
     * A pattern created by the pattern picker
     * It's used by custom commands that are called from items.
     */
    public globalPattern = new Pattern();

    public get nonEmptyGlobalPattern() {
        if (this.globalPattern.empty()) throw "worldEdit.selectionFill.noPattern";
        return this.globalPattern;
    }

    /**
     * A global mask created by the mask picker and ;gmask.
     * It's used by various commands and operation that are affected by masks such as the ;cyl command and brushes in combination of their own masks.
     */
    public globalMask = new Mask();

    /**
     * Whether the session should run in performance mode.
     */
    public performanceMode = false;

    /**
     * Whether additional selection and clipboard particles are shown.
     */
    public selectionInfo = config.defaultSelectionInfo;

    /**
     * The amount of blocks that can be changed in one operation.
     */
    public changeLimit = config.defaultChangeLimit == -1 ? Infinity : config.defaultChangeLimit;

    /**
     * The loft the player is building.
     */
    public loft: LoftShape;

    /**
     * The transformation properties currently on the clipboard
     */
    public clipboardTransform: regionTransform = {
        offset: Vector.ZERO,
        rotation: Vector.ZERO,
        scale: Vector.ONE,
    };

    public readonly superPickaxe: superPickaxe = {
        enabled: false,
        mode: "single",
        range: 0,
    };

    public readonly player: Player;
    public readonly history: History;
    public readonly selection: Selection;

    private readonly playerId: string;
    private readonly regions = new Map<string, RegionBuffer>();
    private readonly gradients: Database<gradients>;
    private readonly lazySelectionDraw = everyCall(8);
    private readonly lazyLoftDraw = everyCall(9);

    private clipboardBuffer?: RegionBuffer;
    private copiedRegion?: { min: Vector; max: Vector; dimensionId: string; origin: Vector };
    private placementMode: "player" | "selection" = "player";

    constructor(player: Player) {
        super();
        this.player = player;
        this.playerId = player.id;
        this.gradients = Databases.load<gradients>("gradients", player);
        this.selection = createSelectionForPlayer(player);
        this.history = createHistoryBufferForSession(this);

        this.selection.visible = config.drawOutlines;
        this.selectionInfo = this.getSelectionInfoDefault();

        if (!this.getTools().length) {
            this.bindTool("selection_wand", config.wandItem);
            this.bindTool("navigation_wand", config.navWandItem);
        }
        if (PlayerUtil.isHotbarStashed(player)) {
            PlayerUtil.restoreHotbar(player);
        }

        for (const tag of player.getTags()) {
            if (tag.startsWith("wedit:defaultTag_")) {
                this.selection.mode = tag.split("_", 2)[1] as selectMode;
            }
        }
    }

    /**
     * Returns the saved player preference, falling back to the world config.
     */
    public getSelectionInfoDefault() {
        if (this.player.hasTag("wedit:defaultSelectionInfo_off")) return false;
        if (this.player.hasTag("wedit:defaultSelectionInfo_on")) return true;
        // Preserve preferences saved by the earlier combined debug/visuals implementation.
        if (this.player.hasTag("wedit:debugDefault_sel_info_off")) return false;
        if (this.player.hasTag("wedit:debugDefault_sel_info_on")) return true;
        return config.defaultSelectionInfo;
    }

    /**
     * Saves the default for future sessions, like ;sel -d.
     */
    public setSelectionInfoDefault(enabled: boolean) {
        this.player.removeTag("wedit:debugDefault_sel_info_off");
        this.player.removeTag("wedit:debugDefault_sel_info_on");
        this.player.removeTag(`wedit:defaultSelectionInfo_${enabled ? "off" : "on"}`);
        this.player.addTag(`wedit:defaultSelectionInfo_${enabled ? "on" : "off"}`);
    }

    public set drawOutlines(val: boolean | "local") {
        this.selection.visible = val;
    }

    public get drawOutlines() {
        return this.selection.visible;
    }

    public set clipboard(region: RegionBuffer | undefined) {
        if (this.clipboardBuffer === region) return;
        this.deleteRegion(this.clipboardBuffer);
        this.clipboardBuffer = region;
        this.copiedRegion = undefined;
    }

    public setCopiedRegion(buffer: RegionBuffer, min: Vector, max: Vector, dimensionId: string, origin: Vector) {
        if (this.clipboardBuffer !== buffer) return;
        this.copiedRegion = {
            min: min.clone(),
            max: max.clone(),
            dimensionId,
            origin: origin.clone(),
        };
    }

    public get clipboard() {
        return this.clipboardBuffer;
    }

    /**
     * Whether the copy and cut items should include entities in the clipboard.
     */
    public set includeEntities(value: boolean) {
        this.player.setDynamicProperty(PlayerSession.INCLUDE_ENTITIES_PROPERTY, value);
    }

    public get includeEntities() {
        return <boolean>this.player.getDynamicProperty(PlayerSession.INCLUDE_ENTITIES_PROPERTY) ?? false;
    }

    /**
     * Whether the copy and cut items should include air in the clipboard.
     */
    public set includeAir(value: boolean) {
        this.player.setDynamicProperty(PlayerSession.INCLUDE_AIR_PROPERTY, value);
    }

    public get includeAir() {
        return <boolean>this.player.getDynamicProperty(PlayerSession.INCLUDE_AIR_PROPERTY) ?? false;
    }

    /**
     * Whether the copy and cut items should include air in the clipboard.
     */
    public set continuousStrokes(value: boolean) {
        this.player.setDynamicProperty(PlayerSession.CONTINUOUS_STROKES_PROPERTY, value);
    }

    public get continuousStrokes() {
        return <boolean>this.player.getDynamicProperty(PlayerSession.CONTINUOUS_STROKES_PROPERTY) ?? true;
    }

    /**
     * Toggles the placement position between the player and first selection position
     */
    togglePlacementPosition() {
        this.placementMode = this.placementMode == "player" ? "selection" : "player";
    }

    /**
     * Get the position the player may use while executing a command, such as ;fill and ;sphere
     * @returns placement position
     */
    getPlacementPosition() {
        if (this.placementMode == "player") {
            return Vector.from(this.player.location).floor();
        } else {
            const point = this.selection.points[0];
            if (!point) throw "";
            return point.clone();
        }
    }

    /**
     * Binds a new tool to this session.
     * @param tool The id of the tool being made
     * @param item The id of the item to bind to (null defaults to held item)
     * @param args Optional parameters the tool uses during its construction.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public bindTool(tool: string, item: string | null, ...args: any[]) {
        if (!item) item = Server.player.getHeldItem(this.player)?.typeId;
        return Tools.bind(tool, item, this.playerId, ...args);
    }

    /**
     * Tests for a property of a tool in the session's player's main hand.
     * @param item The id of the item with the tool to test (null defaults to held item)
     * @param property The name of the tool's property
     */
    public hasToolProperty(item: string | null, property: string) {
        if (!item) item = Server.player.getHeldItem(this.player)?.typeId;
        return Tools.hasProperty(item, this.playerId, property);
    }

    /**
     * Sets a property of a tool in the session's player's main hand.
     * @param item The id of the item with the tool to set the property of (null defaults to held item)
     * @param property The name of the tool's property
     * @param value The new value of the tool's property
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public setToolProperty(item: string | null, property: string, value: any) {
        if (!item) item = Server.player.getHeldItem(this.player)?.typeId;
        return Tools.setProperty(item, this.playerId, property, value);
    }

    /**
     * @param item The id of the item to test (null defaults to held item)
     * @returns Whether the session has a tool binded to the player's hand.
     */
    public hasTool(item: string | null) {
        if (!item) item = Server.player.getHeldItem(this.player)?.typeId;
        return Tools.hasBinding(item, this.playerId);
    }

    /**
     * @param item The id of the item to unbind from (null defaults to held item)
     * Unbinds a tool from this session's player's hand.
     */
    public unbindTool(item: string | null) {
        if (!item) item = Server.player.getHeldItem(this.player)?.typeId;
        return Tools.unbind(item, this.playerId);
    }

    /**
     * @param type The name of the tool to filter by
     * @returns The ids of the items that are bound to a tool
     */
    public getTools(type?: RegExp | string) {
        return Tools.getBoundItems(this.playerId, type);
    }

    /**
     * Triggers the hotbar setting menu to appear.
     */
    public enterSettings() {
        Server.uiForms.show<ConfigContext>("$configMenu", this.player, { session: this });
        // this.settingsHotbar = new SettingsHotbar(this);
    }

    public *createRegion(start: Vector3, end: Vector3, options: RegionSaveOptions = {}) {
        const buffer = yield* RegionBuffer.createFromWorld(start, end, this.player.dimension, {
            ...options,
            recordBlocksWithData: (options.recordBlocksWithData ?? true) && !config.performanceMode && !this.performanceMode,
        });
        if (buffer) {
            this.regions.set(buffer.id, buffer);
            return buffer;
        }
    }

    public deleteRegion(buffer: RegionBuffer) {
        if (!this.regions.has(buffer?.id)) return;
        this.regions.delete(buffer?.id);
        buffer?.deref();
    }

    public createGradient(id: string, dither: number, patterns: Pattern[]) {
        this.gradients.data[id] = { dither, patterns };
        this.gradients.save();
        this.emit("gradientListUpdated", this.getGradientNames());
    }

    public getGradient(id: string) {
        return this.gradients.data[id];
    }

    public getGradientNames() {
        return Object.keys(this.gradients.data);
    }

    public deleteGradient(id: string) {
        delete this.gradients.data[id];
        this.gradients.save();
        this.emit("gradientListUpdated", this.getGradientNames());
    }

    delete() {
        for (const region of this.regions.values()) region.deref();
        this.regions.clear();
        this.history.clear();
    }

    private drawSelectionCorners() {
        const corners = new VectorSet();
        this.selection.points.forEach((point, index) => {
            const particle = index === 0 ? "wedit:debug_orange" : "wedit:debug_blue";
            for (const x of [0, 1]) {
                for (const y of [0, 1]) {
                    for (const z of [0, 1]) {
                        const corner = point.offset(x, y, z);
                        if (corners.has(corner)) continue;
                        corners.add(corner);
                        try {
                            this.player.spawnParticle(particle, corner);
                        } catch {
                            // A selection point may be outside the loaded chunks.
                        }
                    }
                }
            }
        });
        return corners;
    }

    private drawSelectionLine(markers: VectorSet) {
        // Mark the center of the entire selection.
        const selectionShape = this.selection.isEmpty ? undefined : this.selection.getShape();
        if (selectionShape) {
            const [shape, loc] = selectionShape;
            const [min, max] = shape.getRegion(loc);
            const center = min.lerp(max, 0.5).offset(0.5, 0.5, 0.5);

            if (!markers.has(center)) {
                try {
                    this.player.spawnParticle("wedit:debug_red", center);
                    markers.add(center);
                } catch {
                    // The center may be outside the loaded chunks.
                }
            }
        }

        const points = this.selection.points.filter((point) => point).map((point) => point.offset(0.5, 0.5, 0.5));
        // Cylinders use three geometric red centers and three axes instead of
        // the pos1-to-pos2 line. The orange/blue block corners still show both positions.
        if (this.selection.visible && selectionShape?.[0] instanceof CylinderShape) {
            const [shape, loc] = selectionShape;
            const [min, max] = shape.getRegion(loc);
            this.drawCylinderSelectionMarkers(min, max, points, markers);
            return;
        }
        for (const point of points) {
            if (markers.has(point)) continue;
            try {
                this.player.spawnParticle("wedit:debug_red", point);
                markers.add(point);
            } catch {
                // The selection point may be outside the loaded chunks.
            }
        }
        // Convex selections only need the initial connecting segment. Once
        // there are two secondary points, keep the points and hull, not the lines.
        if (this.selection.mode === "convex" && points.length >= 3) return;

        // These shapes have complete geometric lines instead of an additional
        // pos1-to-pos2 segment. Position markers above are still preserved.
        if (this.selection.visible && selectionShape) {
            const [shape, loc] = selectionShape;
            if (shape instanceof SphereShape || shape instanceof CuboidShape) {
                const [min, max] = shape.getRegion(loc);
                this.drawSelectionDiagonals(min, max, shape instanceof SphereShape, points, markers);
                return;
            }
        }
        if (points.length < 2) return;

        // Keep short lines dense and gradually space out longer lines.
        const lengths = points.slice(1).map((point, index) => points[index].distanceTo(point));
        const budgetSpacing = lengths.reduce((total, length) => total + length, 0) / 255;
        for (let index = 0; index < lengths.length; index++) {
            const start = points[index];
            const end = points[index + 1];
            const length = lengths[index];
            if (!Number.isFinite(length) || length <= 0) continue;
            const span = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y), Math.abs(end.z - start.z));
            const spacing = Math.max(1, span / 10, budgetSpacing);
            // Red center markers already cover the segment endpoints.
            for (let distance = spacing; distance < length - 0.00001; distance += spacing) {
                const point = start.lerp(end, distance / length);
                if (markers.has(point)) continue;
                try {
                    this.player.spawnParticle("wedit:debug_yellow", point);
                } catch {
                    // A point on the line may be outside the loaded chunks.
                }
            }
        }
    }

    /** Draw sparse lines from the center to the boundary, without duplicating red markers or outer corners. */
    private drawSelectionDiagonals(min: Vector, max: Vector, spherical: boolean, points: Vector[], markers: VectorSet) {
        const outerMax = max.offset(1, 1, 1);
        const center = min.lerp(outerMax, 0.5);
        const ends: Vector[] = [];

        if (spherical) {
            // Three full diameters, each split into two halves at the red center.
            ends.push(
                new Vector(min.x, center.y, center.z),
                new Vector(outerMax.x, center.y, center.z),
                new Vector(center.x, min.y, center.z),
                new Vector(center.x, outerMax.y, center.z),
                new Vector(center.x, center.y, min.z),
                new Vector(center.x, center.y, outerMax.z)
            );
        } else {
            // Collapse one-block axes to the center plane, rather than drawing
            // nearly overlapping diagonals on both sides of a flat selection.
            // Three active axes: 4 diagonals; two: 2; one: 1; zero: none.
            const xs = min.x === max.x ? [center.x] : [min.x, outerMax.x];
            const ys = min.y === max.y ? [center.y] : [min.y, outerMax.y];
            const zs = min.z === max.z ? [center.z] : [min.z, outerMax.z];
            for (const x of xs) {
                for (const y of ys) {
                    for (const z of zs) {
                        ends.push(new Vector(x, y, z));
                    }
                }
            }
        }

        this.drawSelectionHalfLines(center, ends, points, markers);
    }

    private drawCylinderSelectionMarkers(min: Vector, max: Vector, points: Vector[], markers: VectorSet) {
        // getRegion returns inclusive block bounds; the outline sits on the
        // outside faces, with its X/Z center at the middle of the center block.
        const outerMax = max.offset(1, 1, 1);
        const center = min.lerp(outerMax, 0.5);
        const bottom = new Vector(center.x, min.y, center.z);
        const top = new Vector(center.x, outerMax.y, center.z);
        for (const point of [bottom, top]) {
            if (markers.has(point)) continue;
            try {
                this.player.spawnParticle("wedit:debug_red", point);
                markers.add(point);
            } catch {
                // A center may be outside the loaded chunks.
            }
        }
        this.drawSelectionHalfLines(
            center,
            [bottom, top, new Vector(min.x, center.y, center.z), new Vector(outerMax.x, center.y, center.z), new Vector(center.x, center.y, min.z), new Vector(center.x, center.y, outerMax.z)],
            points,
            markers
        );
    }

    private drawSelectionHalfLines(center: Vector, ends: Vector[], points: Vector[], markers: VectorSet) {
        for (const end of ends) {
            const length = center.distanceTo(end);
            if (!Number.isFinite(length) || length <= 0) continue;
            // Use the full line's width along its longest axis, not the diagonal length.
            // Up to 10 blocks: one particle per block; wider lines get progressively sparser.
            const span = 2 * Math.max(Math.abs(end.x - center.x), Math.abs(end.y - center.y), Math.abs(end.z - center.z));
            const spacing = Math.max(1, span / 10, length / 32);
            for (let distance = spacing; distance < length - 0.00001; distance += spacing) {
                const point = center.lerp(end, distance / length);
                // Leave the red center, pos1/pos2 and colored block corners unobscured.
                if (markers.has(point) || points.some((position) => point.distanceTo(position) < 0.75)) continue;
                try {
                    this.player.spawnParticle("wedit:debug_yellow", point);
                } catch {
                    // A point on the line may be outside the loaded chunks.
                }
            }
        }
    }

    private drawSelectionOrigin(origin: Vector, inset = 0) {
        for (const x of [inset, 1 - inset]) {
            for (const y of [inset, 1 - inset]) {
                for (const z of [inset, 1 - inset]) {
                    try {
                        this.player.spawnParticle("wedit:debug_green", origin.offset(x, y, z));
                    } catch {
                        // The origin may be outside the loaded chunks.
                    }
                }
            }
        }
    }

    private drawPlacementOrigin() {
        if (this.placementMode === "player") return;
        const origin = this.selection.points[0];
        if (!origin) return;
        // Avoid drawing a second cube if the clipboard already marks this origin.
        if (this.copiedRegion?.dimensionId === this.player.dimension.id && this.copiedRegion.origin.equals(origin)) return;
        // Inset the live placement marker so it is distinguishable from pos1's corners.
        this.drawSelectionOrigin(origin, 0.15);
    }

    private drawClipboardBounds() {
        const bounds = this.copiedRegion;
        if (!bounds || bounds.dimensionId !== this.player.dimension.id) return;

        this.drawSelectionOrigin(bounds.origin);

        const min = bounds.min;
        const max = bounds.max.offset(1, 1, 1);
        const size = Vector.sub(max, min);
        const spacing = Math.max(0.75, (4 * (size.x + size.y + size.z)) / 192);
        const particle = "wedit:debug_purple";
        // Draw the eight corners once, then the interior of all twelve edges.
        for (const x of [min.x, max.x]) {
            for (const y of [min.y, max.y]) {
                for (const z of [min.z, max.z]) {
                    const corner = new Vector(x, y, z);
                    try {
                        this.player.spawnParticle(particle, corner);
                    } catch {
                        // The copied region may be outside the loaded chunks.
                    }
                    const ends = [] as Vector[];
                    if (x === min.x) ends.push(new Vector(max.x, y, z));
                    if (y === min.y) ends.push(new Vector(x, max.y, z));
                    if (z === min.z) ends.push(new Vector(x, y, max.z));
                    for (const end of ends) {
                        const steps = Math.ceil(corner.distanceTo(end) / spacing);
                        for (let i = 1; i < steps; i++) {
                            try {
                                this.player.spawnParticle(particle, corner.lerp(end, i / steps));
                            } catch {
                                // The copied region may be outside the loaded chunks.
                            }
                        }
                    }
                }
            }
        }
    }

    onTick() {
        const visible = this.selection.visible;
        if (visible && this.loft) {
            this.lazyLoftDraw(() => {
                this.loft.outlineParticle = this.selectionInfo ? "wedit:debug_pink" : "wedit:selection_draw";
                this.loft.draw(this.player, Vector.ZERO, visible === "local");
            });
        }
        if (!visible && !this.selectionInfo) return;

        this.lazySelectionDraw(() => {
            const corners = this.selectionInfo ? this.drawSelectionCorners() : undefined;
            if (this.selectionInfo) {
                this.drawSelectionLine(corners);
                this.drawClipboardBounds();
                this.drawPlacementOrigin();
            }
            if (!visible || this.selection.isEmpty) return;
            const selectionShape = this.selection.getShape();
            if (selectionShape) {
                const [shape, loc] = selectionShape;
                shape.draw(this.player, loc, visible === "local", corners);
            }
        });
    }
}

export function getSession(player: Player): PlayerSession {
    const id = player.id;
    if (!playerSessions.has(id)) {
        let session: PlayerSession;
        if (pendingDeletion.has(id)) {
            session = pendingDeletion.get(id)[1];
            pendingDeletion.delete(id);
        }
        playerSessions.set(id, session ?? new PlayerSession(player));
        contentLog.debug(playerSessions.get(id)?.player?.name + ` (${id})`);
        contentLog.debug(`new Session?: ${!session}`);
    }
    return playerSessions.get(id);
}

export function removeSession(playerId: string) {
    if (!playerSessions.has(playerId)) return;

    playerSessions.get(playerId).selection.clear();
    playerSessions.get(playerId).globalPattern.clear();
    pendingDeletion.set(playerId, [config.ticksToDeleteSession, playerSessions.get(playerId)]);
    playerSessions.delete(playerId);
}

export function hasSession(playerId: string) {
    return playerSessions.has(playerId);
}

// Delayed a tick so that it's processed before other listeners
setTickTimeout(() => {
    Server.prependListener("tick", () => {
        for (const player of pendingDeletion.keys()) {
            const session = pendingDeletion.get(player);
            session[0]--;
            if (session[0] < 0) {
                session[1].delete();
                pendingDeletion.delete(player);
                contentLog.log(`session for player ${player} has been deleted.`);
            }
        }

        for (const session of playerSessions.values()) {
            session.onTick();
        }
    });
}, 1);
