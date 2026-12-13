/**
 * 跨工作区拖拽积木。
 *
 * 手势本身就是 document 级的（pointermove / pointerup 都绑在 document 上），
 * 所以指针移动到另一个编辑器面板时，拖拽依然由源工作区接管。这里做两件事：
 *   1. 指针进入另一个工作区时，直接把积木「移交」过去：序列化 → 在目标工作区
 *      重建 → 删掉源积木 → 把当前拖拽策略重新指向新积木。
 *      这样剩下的拖拽就是目标工作区自己在拖，连接预览、吸附、插入标记都正常，
 *      也不会离开 .injectionDiv，CSS 变量和主题都还在。
 *   2. 拖拽过程中高亮指针下的目标工作区。
 *
 * 移交失败时会退回到「松手时再搬运」的旧逻辑（endDrag 里的 transferBlock）。
 *
 * 已知边界：
 * - 多选拖拽（AshMultiBlockDragStrategy）不参与跨区搬运；
 * - shadow 积木不搬（拖动语义特殊，交给原有逻辑）；
 * - 撤销仍是两个工作区各自一份（源区删除、目标区新增）。
 *
 * @author AI
 */
import * as Blockly from 'blockly';
import { AshMultiBlockDragStrategy } from './dragger';
import { isSameWorkspaceScope } from './workspaceScope';

type DragStrategyInternals = Blockly.dragging.BlockDragStrategy & {
    block: Blockly.BlockSvg;
    workspace: Blockly.WorkspaceSvg;
    connectionPreviewer: Blockly.IConnectionPreviewer | null;
    startDrag(e?: PointerEvent | KeyboardEvent): Blockly.IDraggable;
};

type DraggerInternals = Blockly.dragging.Dragger & {
    draggable: Blockly.IDraggable;
    startLoc: Blockly.utils.Coordinate;
    dragTarget: Blockly.IDragTarget | null;
};

let installed = false;
let tracking = false;

/**
 * 拖拽开始时的候选工作区及其屏幕矩形。
 *
 * 拖拽期间面板不会移动，所以在开始时量一次即可；
 * 否则每次 pointermove 都要对所有工作区做 getBoundingClientRect，
 * 拖拽本身又在改 DOM，容易变成逐帧强制布局。
 */
let candidates: { workspace: Blockly.WorkspaceSvg; rect: DOMRect }[] = [];

/** 收集指针可能落到的其它主工作区（排除 flyout / mutator / 当前工作区）。 */
function collectCandidates(exclude: Blockly.WorkspaceSvg) {
    candidates = [];
    for (const workspace of Blockly.common.getAllWorkspaces()) {
        if (!(workspace instanceof Blockly.WorkspaceSvg)) continue;
        if (workspace === exclude) continue;
        if (workspace.isFlyout || workspace.isMutator) continue;
        if (workspace.options.parentWorkspace) continue;
        // 同一个 target 的另一个视图是同一份文档，不参与搬运和高亮
        if (isSameWorkspaceScope(exclude, workspace)) continue;

        const div = workspace.getInjectionDiv();
        if (!div) continue;
        const rect = div.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        candidates.push({ workspace, rect });
    }
}

/** 找出屏幕坐标下的另一个主工作区。 */
function findWorkspaceAtPoint(x: number, y: number): Blockly.WorkspaceSvg | null {
    for (const { workspace, rect } of candidates) {
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
            return workspace;
        }
    }
    return null;
}

const onPointerEnd = () => {
    // 让 Gesture 自己的 pointerup 处理先跑完，再收拾高亮
    window.setTimeout(stopTracking, 0);
};

function startTracking(source: Blockly.WorkspaceSvg) {
    stopTracking();
    collectCandidates(source);
    tracking = true;
    document.addEventListener('pointerup', onPointerEnd, true);
    document.addEventListener('pointercancel', onPointerEnd, true);
}

function stopTracking() {
    if (tracking) {
        document.removeEventListener('pointerup', onPointerEnd, true);
        document.removeEventListener('pointercancel', onPointerEnd, true);
        tracking = false;
    }
    candidates = [];
}

/**
 * 目标工作区缺少的变量先补过去，否则变量字段会丢值。
 * 搬的是整摞积木，子积木用到的变量也要一起带过去。
 */
function copyVariables(block: Blockly.Block, target: Blockly.WorkspaceSvg) {
    const map = target.getVariableMap() as unknown as Blockly.VariableMap;
    for (const current of [block, ...block.getDescendants(false)]) {
        for (const model of current.getVarModels()) {
            if (map.getVariableById(model.getId())) continue;
            map.createVariable(model.getName(), model.getType(), model.getId());
        }
    }
}

/** 在目标工作区复制一份积木（含子积木栈），保持它在屏幕上的位置不变。 */
function copyBlockToWorkspace(
    block: Blockly.BlockSvg,
    target: Blockly.WorkspaceSvg,
): Blockly.BlockSvg | null {
    const source = block.workspace as Blockly.WorkspaceSvg;

    try {
        const screenXY = Blockly.utils.svgMath.wsToScreenCoordinates(
            source,
            block.getRelativeToSurfaceXY(),
        );
        const targetXY = Blockly.utils.svgMath.screenToWsCoordinates(target, screenXY);

        copyVariables(block, target);

        const state = Blockly.serialization.blocks.save(block, { addCoordinates: false });
        if (!state) return null;

        const copy = Blockly.serialization.blocks.append(state, target, {
            recordUndo: true,
        }) as Blockly.BlockSvg;
        const currentXY = copy.getRelativeToSurfaceXY();
        copy.moveBy(targetXY.x - currentXY.x, targetXY.y - currentXY.y);
        return copy;
    } catch (error) {
        console.warn('[crossWorkspaceDrag] 复制积木失败', error);
        return null;
    }
}

/**
 * 把正在拖拽的积木移交给另一个工作区，并让当前拖拽继续在新工作区里进行。
 *
 * 关键点：复制完后把拖拽策略（以及 Dragger 持有的引用）重新指向新积木，
 * 并重设 startLoc 让「总位移」换算回新工作区坐标时不会跳。
 */
function handoffDrag(
    dragger: DraggerInternals,
    target: Blockly.WorkspaceSvg,
    e: PointerEvent,
    totalDelta: Blockly.utils.Coordinate,
): boolean {
    const block = dragger.draggable;
    if (!(block instanceof Blockly.BlockSvg)) return false;
    if (block.isDeadOrDying() || !block.isMovable() || block.isShadow() || block.isInFlyout) {
        return false;
    }

    const source = block.workspace as Blockly.WorkspaceSvg;
    if (source === target) return false;
    // 同一份文档的另一个视图：积木本来就在目标文档里，搬过去只会重复
    if (isSameWorkspaceScope(source, target)) return false;

    const oldStrategy = block.getDragStrategy() as DragStrategyInternals;
    if (oldStrategy instanceof AshMultiBlockDragStrategy) return false;

    try {
        const copy = copyBlockToWorkspace(block, target);
        if (!copy) return false;

        // 旧预览器属于源工作区，插入标记可能已经画在那里，先清掉
        oldStrategy.connectionPreviewer?.hidePreview();
        oldStrategy.connectionPreviewer?.dispose();
        oldStrategy.connectionPreviewer = null;

        // 用一个全新的拖拽策略重新开始，而不是复用已经跑过一次 startDrag 的实例。
        // 复用实例时 dragging / 缓存等状态会残留，第二次交接（第三个工作区）就会失效。
        const strategy = new Blockly.dragging.BlockDragStrategy(copy);
        copy.setDragStrategy(strategy);
        try {
            strategy.startDrag(e);
        } catch (error) {
            copy.setDragStrategy(oldStrategy);
            copy.dispose(false);
            throw error;
        }
        // 成功后再销毁源积木。
        // 注意不能传 healStack=true：那会把 next 链上的积木断开并留在源工作区
        // （healStack 的语义是“删掉这块，下面的积木留下来接上原来的父积木”），
        // 而整摞积木已经复制到目标工作区了，会变成重复。
        block.dispose(false);
        source.setResizesEnabled(true);
        // 旧的 startDrag 开过一层文本宽度缓存，新 startDrag 又开了一层，
        // 这里抵消掉旧的，保证最终的 endDrag 能完全关掉缓存
        Blockly.utils.dom.stopTextWidthCache();

        // Dragger 里还存着总位移，重设起点让当前位置保持不动
        const scale = target.scale || 1;
        const currentXY = copy.getRelativeToSurfaceXY();
        dragger.draggable = copy;
        dragger.startLoc = new Blockly.utils.Coordinate(
            currentXY.x - totalDelta.x / scale,
            currentXY.y - totalDelta.y / scale,
        );
        dragger.dragTarget = null;

        // 之后再拖回原面板时，原面板要重新成为候选
        collectCandidates(target);
        Blockly.common.setMainWorkspace(target);
        target.resizeContents();
        return true;
    } catch (error) {
        console.warn('[crossWorkspaceDrag] 切换工作区失败，退回松手时搬运', error);
        return false;
    }
}

/** 松手时的兜底搬运：把积木（连同它的子积木栈）搬到另一个工作区。 */
function transferBlock(strategy: DragStrategyInternals, target: Blockly.WorkspaceSvg): boolean {
    const block = strategy.block;
    if (block.isDeadOrDying() || !block.isMovable() || block.isShadow()) return false;
    if (isSameWorkspaceScope(block.workspace as Blockly.WorkspaceSvg, target)) return false;

    try {
        const copy = copyBlockToWorkspace(block, target);
        if (!copy) return false;
        copy.bringToFront();

        // 源区整棵子树都要删掉（不能 heal，否则 next 链上的积木会留在源工作区）
        block.dispose(false);
        target.resizeContents();
        Blockly.common.setMainWorkspace(target);
        return true;
    } catch (error) {
        console.warn('[crossWorkspaceDrag] 跨工作区搬运失败', error);
        return false;
    }
}

/** 安装跨工作区拖拽补丁（幂等）。 */
export function installCrossWorkspaceDrag() {
    if (installed) return;
    installed = true;

    // 拖拽过程中指针进入别的面板就移交
    const draggerProto = Blockly.dragging.Dragger.prototype as unknown as {
        onDrag(
            e: PointerEvent | KeyboardEvent | undefined,
            totalDelta: Blockly.utils.Coordinate,
        ): void;
    };
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalOnDrag = draggerProto.onDrag;
    draggerProto.onDrag = function (
        this: DraggerInternals,
        e: PointerEvent | KeyboardEvent | undefined,
        totalDelta: Blockly.utils.Coordinate,
    ) {
        if (e && 'clientX' in e) {
            const target = findWorkspaceAtPoint(e.clientX, e.clientY);
            if (target) handoffDrag(this, target, e, totalDelta);
        }
        originalOnDrag.call(this, e, totalDelta);
    };

    const strategyProto = Blockly.dragging.BlockDragStrategy.prototype as unknown as {
        startDrag(e?: PointerEvent | KeyboardEvent): Blockly.IDraggable;
        endDrag(
            e: PointerEvent | KeyboardEvent | undefined,
            disposition: Blockly.DragDisposition,
        ): void;
        revertDrag(): void;
    };

    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalStartDrag = strategyProto.startDrag;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalEndDrag = strategyProto.endDrag;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const originalRevertDrag = strategyProto.revertDrag;

    strategyProto.startDrag = function (
        this: DragStrategyInternals,
        e?: PointerEvent | KeyboardEvent,
    ) {
        // 从 flyout 拖出时，getTargetBlock() 会先在主工作区创建并摆放积木，
        // 其中的 moveTo → workspace.resizeContents() → scrollbar.resize() →
        // updateMetrics() 会重新应用滚动位置。而此时 setResizesEnabled(false)
        // 还没执行，表现就是“一开始拖，画布/滚动条就跳一下”。
        // 所以先关掉 resize，等 endDrag 再恢复。
        const blockWorkspace = this.block.workspace as Blockly.WorkspaceSvg;
        const resizeTarget =
            blockWorkspace.isFlyout && blockWorkspace.targetWorkspace
                ? blockWorkspace.targetWorkspace
                : this.workspace;
        resizeTarget.setResizesEnabled(false);

        const result = originalStartDrag.call(this, e);
        // flyout 拖动会返回主工作区里新建的那块积木，排除它所在的工作区
        const draggedWorkspace =
            (result?.workspace as Blockly.WorkspaceSvg | undefined) ?? this.workspace;
        startTracking(draggedWorkspace);
        return result;
    };

    strategyProto.endDrag = function (
        this: DragStrategyInternals,
        e: PointerEvent | KeyboardEvent | undefined,
        disposition: Blockly.DragDisposition,
    ) {
        // 多选拖拽的收尾（finishOthers）还依赖 this.block；flyout 里的拖动
        // 由 Blockly 自己负责创建/回收。这两种不搬。
        const skipTransfer = this instanceof AshMultiBlockDragStrategy || this.workspace.isFlyout;
        const target =
            !skipTransfer && e && 'clientX' in e
                ? findWorkspaceAtPoint(e.clientX, e.clientY)
                : null;

        originalEndDrag.call(this, e, disposition);
        stopTracking();

        if (!target || skipTransfer || disposition === Blockly.DragDisposition.DELETE) return;
        transferBlock(this, target);
    };

    strategyProto.revertDrag = function (this: DragStrategyInternals) {
        try {
            originalRevertDrag.call(this);
        } finally {
            stopTracking();
        }
    };
}
