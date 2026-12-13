/**
 * 全局单例剪切板。
 *
 * Blockly 自带的 `Blockly.clipboard` 会把最后复制来源的工作区一起存下来，
 * 粘贴时也只允许粘回来源工作区；面板一多，剪切板就变成了“某个工作区自己的”。
 * 这里把剪切板收成一个与工作区无关的单例：只保存积木的序列化数据，
 * 粘贴目标与落点由调用方（快捷键）决定，于是复制 / 剪切 / 粘贴可以跨工作区进行。
 *
 * 跨工作区粘贴时：
 * - 有焦点积木就粘在焦点积木处（和 Blockly 默认行为一致）；
 * - 否则把复制点按「在源面板中的相对位置」映射到目标面板；
 * - 源工作区已关闭 / 不可见时，退化为目标面板视口中心。
 *
 * @author AI
 */
import * as Blockly from 'blockly';
import { ashMultiSelectorManager } from './multiSelector';
import { deleteSelectedBlocks, getCopyableBlocks } from './selection';

const MULTI_PASTER_TYPE = 'ashMultiBlock';

/** 多选积木的剪切板数据，与具体工作区无关。 */
export interface MultiBlockCopyData extends Blockly.ICopyData {
    paster: typeof MULTI_PASTER_TYPE;
    blockStates: Blockly.serialization.blocks.State[];
    /** 一组积木左上角的坐标（源工作区坐标系）。 */
    origin: Blockly.utils.Coordinate;
    typeCounts: { [key: string]: number };
}

/** 把积木组序列化成与工作区无关的数据。 */
function buildCopyData(roots: Blockly.BlockSvg[]): MultiBlockCopyData {
    const blockStates = roots.map(
        block =>
            Blockly.serialization.blocks.save(block, {
                addCoordinates: true,
                saveIds: false,
            }) as Blockly.serialization.blocks.State,
    );

    const positions = roots.map(block => block.getRelativeToSurfaceXY());
    // 左上角积木的坐标
    const origin = new Blockly.utils.Coordinate(
        Math.min(...positions.map(position => position.x)),
        Math.min(...positions.map(position => position.y)),
    );

    const typeCounts: { [key: string]: number } = {};
    for (const block of roots) {
        const counts = Blockly.common.getBlockTypeCounts(block);
        for (const [type, count] of Object.entries(counts)) {
            typeCounts[type] = (typeCounts[type] ?? 0) + count;
        }
    }

    return { paster: MULTI_PASTER_TYPE, blockStates, origin, typeCounts };
}

/** 把多块积木（保留它们之间的相对位置）粘贴进目标工作区。 */
class MultiBlockPaster implements Blockly.IPaster<
    Blockly.ICopyData,
    Blockly.ICopyable<Blockly.ICopyData>
> {
    /**
     * 获取积木到不重叠的偏移量
     * 修改自 `packages/blockly/core/clipboard/block_paster.ts`-`moveBlockToNotConflict`
     */
    private getBlockDistanceToNotConflict(
        block: Blockly.BlockSvg,
        originalPosition: Blockly.utils.Coordinate,
    ) {
        const pos = new Blockly.utils.Coordinate(
            block.workspace.RTL
                ? block.workspace.getWidth() - originalPosition.x
                : originalPosition.x,
            originalPosition.y,
        );
        const workspace = block.workspace;
        const snapRadius = 5;
        const bumpOffset = Blockly.utils.Coordinate.difference(pos, block.getRelativeToSurfaceXY());
        const offset = new Blockly.utils.Coordinate(0, 0);
        // getRelativeToSurfaceXY is really expensive, so we want to cache this.
        const otherCoords = workspace
            .getAllBlocks(false)
            .filter(otherBlock => otherBlock.id != block.id)
            .map(b => b.getRelativeToSurfaceXY());

        while (
            otherCoords.some(
                otherCoords =>
                    Math.abs(otherCoords.x - Blockly.utils.Coordinate.sum(pos, offset).x) <= 1 &&
                    Math.abs(otherCoords.y - Blockly.utils.Coordinate.sum(pos, offset).y) <= 1,
            ) ||
            block
                .getConnections_(false)
                .some(
                    connection =>
                        !!connection.closest(
                            snapRadius,
                            Blockly.utils.Coordinate.sum(bumpOffset, offset),
                        ).connection,
                )
        ) {
            if (workspace.RTL) {
                offset.translate(-snapRadius, snapRadius * 2);
            } else {
                offset.translate(snapRadius, snapRadius * 2);
            }
        }

        return offset;
    }

    paste(
        copyData: Blockly.ICopyData,
        workspace: Blockly.WorkspaceSvg,
        coordinate?: Blockly.utils.Coordinate,
    ): Blockly.BlockSvg | null {
        const data = copyData as MultiBlockCopyData;
        if (!workspace.isCapacityAvailable(data.typeCounts)) return null;

        const target = coordinate ?? data.origin;
        const groupShift = new Blockly.utils.Coordinate(
            target.x - data.origin.x,
            target.y - data.origin.y,
        );
        const group = Blockly.Events.getGroup();
        Blockly.Events.setGroup(true);
        const pasted: Blockly.BlockSvg[] = [];
        let offset: Blockly.utils.Coordinate | undefined;
        try {
            for (const state of data.blockStates) {
                const base = new Blockly.utils.Coordinate(
                    (state.x ?? 0) + groupShift.x,
                    (state.y ?? 0) + groupShift.y,
                );
                const shifted: Blockly.serialization.blocks.State = {
                    ...state,
                    x: base.x,
                    y: base.y,
                };
                const block = Blockly.serialization.blocks.append(shifted, workspace, {
                    recordUndo: true,
                }) as Blockly.BlockSvg;
                if (!offset) offset = this.getBlockDistanceToNotConflict(block, base);

                block.moveTo(Blockly.utils.Coordinate.sum(base, offset));
                pasted.push(block);
            }
        } catch (error) {
            console.warn('[clipboard] Failed to paste blocks', error);
        } finally {
            Blockly.Events.setGroup(group);
        }

        if (!pasted.length) return null;

        const manager = ashMultiSelectorManager.getWorkspace(workspace.id);
        if (manager) {
            manager.unselectAll();
            for (const block of pasted) manager.selectBlock(block, false);
            manager.focusLastBlock();
        }

        return pasted[pasted.length - 1];
    }
}

/**
 * 剪切板单例。
 *
 * 复制数据只在这里保存一份，所有工作区共享；因此可以先在 A 面板复制，
 * 再切到 B 面板粘贴。
 */
export class ClipboardManager {
    private static instance: ClipboardManager | null = null;

    /** 获取全局唯一的剪切板。 */
    static getInstance(): ClipboardManager {
        ClipboardManager.instance ??= new ClipboardManager();
        return ClipboardManager.instance;
    }

    /** 最近一次复制的数据。 */
    private data: MultiBlockCopyData | null = null;

    /**
     * 复制来源工作区。只用于把复制点坐标换算到目标工作区，
     * 用弱引用避免已关闭的面板被剪切板一直拖着。
     */
    private sourceWorkspace: WeakRef<Blockly.WorkspaceSvg> | null = null;

    private constructor() {
        Blockly.clipboard.registry.register(MULTI_PASTER_TYPE, new MultiBlockPaster());
    }

    /** 当前是否有可粘贴的内容。 */
    hasData(): boolean {
        return !!this.data;
    }

    /** 当前工作区是否有可复制的积木。 */
    canCopy(workspace: Blockly.WorkspaceSvg): boolean {
        return getCopyableBlocks(workspace).length > 0;
    }

    /** 复制当前工作区选中的积木，数据写入单例，与工作区解耦。 */
    copy(workspace: Blockly.WorkspaceSvg): boolean {
        const blocks = getCopyableBlocks(workspace);
        if (!blocks.length) return false;

        // 父块也被选中的子块会随父块一起序列化，只保留根块
        const selectedSet = new Set(blocks);
        const roots = blocks.filter(block => {
            const parent = block.getParent();
            return !parent || !selectedSet.has(parent);
        });

        this.data = buildCopyData(roots);
        this.sourceWorkspace = new WeakRef(roots[0].workspace);
        return true;
    }

    /** 剪切：先复制，再删除原积木。 */
    cut(workspace: Blockly.WorkspaceSvg): boolean {
        if (!this.copy(workspace)) return false;
        deleteSelectedBlocks(workspace);
        return true;
    }

    /** 把剪切板内容粘贴到指定工作区。 */
    paste(workspace: Blockly.WorkspaceSvg, coordinate?: Blockly.utils.Coordinate): boolean {
        if (!this.data) return false;
        const target = this.getTargetWorkspace(workspace);
        if (!target || target.isReadOnly()) return false;
        return !!Blockly.clipboard.paste(this.data, target, coordinate);
    }

    /**
     * 快捷键粘贴：粘到当前工作区，而不是复制来源工作区。
     *
     * @returns 是否粘贴成功。
     */
    pasteFromShortcut(workspace: Blockly.WorkspaceSvg, e: Event): boolean {
        if (!this.data) return false;
        const target = this.getTargetWorkspace(workspace);
        if (!target || target.isReadOnly() || target.isDragging()) return false;

        return !!Blockly.clipboard.paste(this.data, target, this.resolvePasteCoordinate(target, e));
    }

    /** 清空剪切板。 */
    clear(): void {
        this.data = null;
        this.sourceWorkspace = null;
    }

    /** flyout 的快捷键应该作用在它的目标工作区上。 */
    private getTargetWorkspace(workspace: Blockly.WorkspaceSvg): Blockly.WorkspaceSvg | null {
        return workspace.isFlyout ? (workspace.targetWorkspace ?? null) : workspace;
    }

    /** 焦点在目标工作区的积木（或其字段 / 连接点）上时，返回那块积木。 */
    private getFocusedBlock(target: Blockly.WorkspaceSvg): Blockly.BlockSvg | null {
        const focused = Blockly.getFocusManager().getFocusedNode();
        const block = target.getNavigator().getSourceBlockFromNode(focused);
        if (!block || block.isDeadOrDying() || block.isInFlyout) return null;

        const blockWorkspace = block.workspace;
        if (blockWorkspace === target) return block;
        // flyout 里的积木属于它的目标工作区
        if (blockWorkspace.isFlyout && blockWorkspace.targetWorkspace === target) return block;
        return null;
    }

    /**
     * 计算键盘粘贴的落点：
     * 1. 有焦点积木 → 焦点积木处；
     * 2. 同工作区 → 沿用复制位置（滚出视口则居中）；
     * 3. 跨工作区 → 按复制点在源面板内的相对位置映射；
     * 4. 映射不了（源面板已关 / 不可见）→ 目标视口中心。
     */
    private resolvePasteCoordinate(
        target: Blockly.WorkspaceSvg,
        e: Event,
    ): Blockly.utils.Coordinate | undefined {
        if (e instanceof PointerEvent) {
            return Blockly.utils.svgMath.screenToWsCoordinates(
                target,
                new Blockly.utils.Coordinate(e.clientX, e.clientY),
            );
        }

        const focusedBlock = this.getFocusedBlock(target);
        if (focusedBlock) return focusedBlock.getRelativeToSurfaceXY();

        if (!this.data) return undefined;
        const source = this.sourceWorkspace?.deref();
        if (source && source.rendered) {
            if (source === target) {
                // 在视口内就按原位置粘，否则丢到视口中心，避免粘到看不见的地方
                if (this.isInView(target, this.data.origin)) return undefined;
                return this.getViewCenter(target);
            }

            const mapped = this.mapToWorkspace(source, target, this.data.origin);
            if (mapped) return mapped;
        }

        return this.getViewCenter(target);
    }

    /** 把源工作区坐标按“在面板内的相对位置”映射到目标工作区坐标。 */
    private mapToWorkspace(
        source: Blockly.WorkspaceSvg,
        target: Blockly.WorkspaceSvg,
        origin: Blockly.utils.Coordinate,
    ): Blockly.utils.Coordinate | null {
        const sourceDiv = source.getInjectionDiv();
        const targetDiv = target.getInjectionDiv();
        if (!sourceDiv?.isConnected || !targetDiv?.isConnected) return null;

        const sourceRect = sourceDiv.getBoundingClientRect();
        const targetRect = targetDiv.getBoundingClientRect();
        if (
            sourceRect.width <= 0 ||
            sourceRect.height <= 0 ||
            targetRect.width <= 0 ||
            targetRect.height <= 0
        ) {
            return null;
        }

        const screen = Blockly.utils.svgMath.wsToScreenCoordinates(source, origin);
        const relativeX = Math.min(Math.max((screen.x - sourceRect.left) / sourceRect.width, 0), 1);
        const relativeY = Math.min(Math.max((screen.y - sourceRect.top) / sourceRect.height, 0), 1);
        return Blockly.utils.svgMath.screenToWsCoordinates(
            target,
            new Blockly.utils.Coordinate(
                targetRect.left + relativeX * targetRect.width,
                targetRect.top + relativeY * targetRect.height,
            ),
        );
    }

    /** 目标工作区视口中心（工作区坐标）。 */
    private getViewCenter(target: Blockly.WorkspaceSvg): Blockly.utils.Coordinate {
        const { left, top, width, height } = target.getMetricsManager().getViewMetrics(true);
        return new Blockly.utils.Coordinate(left + width / 2, top + height / 2);
    }

    /** 工作区坐标是否在目标工作区的可视区域内。 */
    private isInView(target: Blockly.WorkspaceSvg, point: Blockly.utils.Coordinate): boolean {
        const { left, top, width, height } = target.getMetricsManager().getViewMetrics(true);
        return (
            point.x >= left && point.x <= left + width && point.y >= top && point.y <= top + height
        );
    }
}

/** 全局单例剪切板。 */
export const ashClipboard = ClipboardManager.getInstance();
