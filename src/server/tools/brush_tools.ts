import { Player, system } from "@minecraft/server";
import { Tool } from "./base_tool.js";
import { Tools } from "./tool_manager.js";
import { brushConstruct, brushTypes, Brush } from "../brushes/base_brush.js";
import { PlayerSession } from "../sessions.js";
import { Mask } from "@modules/mask.js";
import { Pattern } from "@modules/pattern.js";
import { PlayerUtil } from "@modules/player_util.js";
import { everyCall, Thread, Vector, VectorSet } from "@notbeer-api";
import { Jobs } from "@modules/jobs.js";

const outlines = new WeakMap<PlayerSession, { lastHit: Vector; lazyCall: (cb: () => any) => void }>();
const strokes = new WeakMap<PlayerSession, { lastUseTick: number; hits: VectorSet<Vector>; tempHits: Vector[] }>();

function spawnPreviewParticle(player: Player, particle: string, point: Vector) {
    try {
        player.spawnParticle(particle, point);
    } catch {
        // A preview point may be outside the loaded chunks.
    }
}

function isNear(point: Vector, others: Vector[], epsilon = 0.00001) {
    return others.some((other) => point.distanceTo(other) < epsilon);
}

function drawPreviewLine(player: Player, particle: string, start: Vector, end: Vector, excluded: Vector[] = []) {
    const length = start.distanceTo(end);
    if (!Number.isFinite(length) || length <= 0) return;

    const span = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y), Math.abs(end.z - start.z));
    const spacing = Math.max(1, span / 10, length / 64);
    const center = start.lerp(end, 0.5);
    // Sample symmetrically from the center. Red markers and the outer outline
    // already cover the center and endpoints.
    for (const target of [start, end]) {
        for (let distance = spacing; distance < length / 2 - 0.00001; distance += spacing) {
            const point = center.lerp(target, distance / (length / 2));
            if (isNear(point, excluded)) continue;
            spawnPreviewParticle(player, particle, point);
        }
    }
}

function getRegionCenterAndExtents(min: Vector, max: Vector) {
    const center = min.lerp(max, 0.5).offset(0.5, 0.5, 0.5);
    const extents = Vector.sub(max.offset(1, 1, 1), min).mul(0.5);
    return { center, extents };
}

function drawSphereLikeBrushMarkers(player: Player, min: Vector, max: Vector) {
    const { center, extents } = getRegionCenterAndExtents(min, max);
    spawnPreviewParticle(player, "wedit:debug_red", center);

    drawPreviewLine(player, "wedit:debug_yellow", center.offset(-extents.x, 0, 0), center.offset(extents.x, 0, 0), [center]);
    drawPreviewLine(player, "wedit:debug_yellow", center.offset(0, -extents.y, 0), center.offset(0, extents.y, 0), [center]);
    drawPreviewLine(player, "wedit:debug_yellow", center.offset(0, 0, -extents.z), center.offset(0, 0, extents.z), [center]);
}

function drawCylinderBrushMarkers(player: Player, min: Vector, max: Vector) {
    const { center, extents } = getRegionCenterAndExtents(min, max);
    const topCenter = center.offset(0, extents.y, 0);
    const bottomCenter = center.offset(0, -extents.y, 0);

    spawnPreviewParticle(player, "wedit:debug_red", bottomCenter);
    spawnPreviewParticle(player, "wedit:debug_red", center);
    spawnPreviewParticle(player, "wedit:debug_red", topCenter);

    drawPreviewLine(player, "wedit:debug_yellow", bottomCenter, topCenter, [bottomCenter, center, topCenter]);
    drawPreviewLine(player, "wedit:debug_yellow", center.offset(-extents.x, 0, 0), center.offset(extents.x, 0, 0), [center]);
    drawPreviewLine(player, "wedit:debug_yellow", center.offset(0, 0, -extents.z), center.offset(0, 0, extents.z), [center]);
}

function drawCuboidBrushMarkers(player: Player, min: Vector, max: Vector) {
    const { center, extents } = getRegionCenterAndExtents(min, max);
    spawnPreviewParticle(player, "wedit:debug_red", center);

    drawPreviewLine(player, "wedit:debug_yellow", center.offset(-extents.x, 0, 0), center.offset(extents.x, 0, 0), [center]);
    drawPreviewLine(player, "wedit:debug_yellow", center.offset(0, -extents.y, 0), center.offset(0, extents.y, 0), [center]);
    drawPreviewLine(player, "wedit:debug_yellow", center.offset(0, 0, -extents.z), center.offset(0, 0, extents.z), [center]);
}

function drawStructureBrushMarkers(player: Player, min: Vector, max: Vector) {
    const { center } = getRegionCenterAndExtents(min, max);
    spawnPreviewParticle(player, "wedit:debug_red", center);
}

class BrushTool extends Tool {
    public brush: Brush;

    public range: number = null;
    public mask: Mask = null;
    public traceMask: Mask = null;

    permission = "worldedit.brush";
    noDelay = true;

    constructor(brush: Brush, mask?: Mask, traceMask?: Mask) {
        super();
        this.brush = brush;
        this.mask = mask;
        this.traceMask = traceMask;
    }

    use(player: Player, session: PlayerSession) {
        const hit = PlayerUtil.traceForBlock(player, this.range, { mask: this.traceMask });
        if (this.brush.usesStrokes && session.continuousStrokes) {
            if (!strokes.has(session)) strokes.set(session, { lastUseTick: 0, hits: new VectorSet(), tempHits: [] });
            strokes.get(session).lastUseTick = system.currentTick;
            const { hits, tempHits } = strokes.get(session);
            for (const hit of tempHits) hits.add(hit);
            hits.add(hit);
            tempHits.length = 0;
        } else {
            this.applyBrush(session, [hit]);
        }
    }

    stopHold(player: Player, session: PlayerSession) {
        strokes.delete(session);
    }

    *tick(player: Player, session: PlayerSession) {
        const hit = PlayerUtil.traceForBlock(player, this.range, { mask: this.traceMask });

        // Process brush stroke
        if (strokes.has(session)) {
            const { lastUseTick, hits, tempHits } = strokes.get(session);
            if (system.currentTick > lastUseTick + 5) {
                strokes.delete(session);
                this.applyBrush(session, Array.from(hits.values()));
            } else if (hit) {
                tempHits.push(hit);
            }
        }
        // Process brush outline
        if (session.drawOutlines && hit) {
            if (!outlines.has(session)) outlines.set(session, { lastHit: hit, lazyCall: everyCall(4) });

            const [shape, offset] = this.brush.getOutline();
            shape.outlineParticle = session.selectionInfo ? (this.brush.id === "structure_brush" ? "wedit:debug_purple" : "wedit:debug_cyan") : "wedit:selection_draw";
            const { lastHit, lazyCall } = outlines.get(session);
            const draw = () => {
                const origin = Vector.add(hit, offset);
                shape.draw(player, origin, session.drawOutlines === "local");

                if (!session.selectionInfo) return;

                const [min, max] = shape.getRegion(origin);
                if (["sphere_brush", "blob_brush", "erosion_brush"].includes(this.brush.id)) {
                    drawSphereLikeBrushMarkers(player, min, max);
                } else if (this.brush.id === "cylinder_brush") {
                    drawCylinderBrushMarkers(player, min, max);
                } else if (this.brush.id === "smooth_brush") {
                    drawCuboidBrushMarkers(player, min, max);
                } else if (this.brush.id === "structure_brush") {
                    drawStructureBrushMarkers(player, min, max);
                }
            };
            if (lastHit && !lastHit.equals(hit)) draw();
            else lazyCall(draw);
            outlines.get(session).lastHit = hit;
        }

        yield;
    }

    set size(value: number) {
        if (!("radius" in this.brush)) throw "commands.generic.wedit:noSize";
        this.brush.radius = value;
    }

    set material(value: Pattern) {
        if (!("pattern" in this.brush)) throw "commands.generic.wedit:noMaterial";
        this.brush.pattern = value;
    }

    applyBrush(session: PlayerSession, locations: Vector[]) {
        new Thread().start(Jobs.run.bind(Jobs), session, -1, this.brush.apply(locations, session, this.mask));
    }

    delete() {
        super.delete();
        this.brush.delete();
    }

    toJSON() {
        // persistent structure brush not supported
        if (this.brush.id === "structure_brush") return undefined;

        return {
            toolType: this.type,
            brush: this.brush,
            mask: this.mask,
            traceMask: this.traceMask,
        };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    static parseJSON(json: { [key: string]: any }) {
        const brushClass = brushTypes.get(json.brush.id);
        const brush = new brushClass(...(brushClass as brushConstruct & typeof Brush).parseJSON(json.brush));
        return [brush, json.mask ? new Mask(json.mask) : null, json.traceMask ? new Mask(json.traceMask) : null];
    }
}
Tools.register(BrushTool, "brush");
