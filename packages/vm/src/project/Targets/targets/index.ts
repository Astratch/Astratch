import type { Blockly, IWorkspaceState, TBlockState } from 'astratch-blockly';
import type { IEvents } from 'astratch-core';
import type { IVMEventsType } from '../../../vm';
import {
    changeBlockFieldInWorkspace,
    deleteBlockFromWorkspace,
    findBlockInList,
    getBlockPosition,
    moveBlockInWorkspace,
    placeBlockState,
    updateBlockOwnState,
    type IBlockPlacement,
} from './workspaceState';

interface ITargetInfo {
    name: string;
    id: string;
    workspaceData: {
        script: Record<string, string>;
        workspace: IWorkspaceState;
    };
    workspaceSvg: null | Blockly.WorkspaceSvg;
    /** 所在的目录位置，null则为顶层 */
    parent: string | null;
}

interface ITarget extends ITargetInfo {
    /** 序列化Target */
    serialize(): unknown;
    /** 反序列化Target */
    deserialize(data: unknown): void;
    /** 选择一个工作区 */
    selectWorkspace(workspaceSvg: Blockly.WorkspaceSvg): void;
    setParent(newID: string | null): void;
}

abstract class Target implements ITarget {
    protected emit: IEvents<IVMEventsType>['emit'];
    name: ITarget['name'];
    id: ITarget['id'];
    workspaceData: ITarget['workspaceData'];
    workspaceSvg: ITarget['workspaceSvg'];
    parent: ITarget['parent'];

    constructor(meta: Partial<ITargetInfo>, emitMethod: IEvents<IVMEventsType>['emit']) {
        this.emit = emitMethod;
        this.name = meta.name ?? 'target';
        this.id = meta.id ?? crypto.randomUUID();
        this.workspaceData = meta.workspaceData ?? {
            script: {},
            workspace: {
                blocks: [],
            },
        };
        this.workspaceSvg = null;
        this.parent = meta.parent ?? null;
    }
    /** 返回的应是**可序列化的**各自的 `Info` */
    abstract serialize(): unknown;

    deserialize(data: unknown): void {
        Object.assign(this, data);
    }

    selectWorkspace(workspaceSvg: Blockly.WorkspaceSvg): void {
        this.workspaceSvg = workspaceSvg;
    }

    setWorkspaceBlocks(data: IWorkspaceState) {
        this.workspaceData.workspace = data;
    }

    /**
     * 用积木自身的序列化结果替换数据中的对应积木。
     * @param replaceInputs 是否替换inputs
     */
    changeBlock(data: TBlockState, sourceWorkspaceID?: string, replaceInputs = false): boolean {
        const block = updateBlockOwnState(this.workspaceData.workspace.blocks, data, replaceInputs);
        if (!block) return false;
        this.emitBlockChange(block, sourceWorkspaceID);
        return true;
    }

    /** 只更新积木的单个字段 */
    changeBlockField(
        id: string,
        name: string,
        value: unknown,
        sourceWorkspaceID?: string,
    ): boolean {
        const block = changeBlockFieldInWorkspace(
            this.workspaceData.workspace.blocks,
            id,
            name,
            value,
        );
        if (!block) return false;
        this.emitBlockChange(block, sourceWorkspaceID);
        return true;
    }

    private emitBlockChange(block: TBlockState, sourceWorkspaceID?: string) {
        this.emit('EDIT_TARGET', {
            targetID: this.id,
            type: 'workspace',
            ...(sourceWorkspaceID ? { sourceWorkspaceID } : {}),
            event: {
                type: 'change',
                block,
            },
        });
    }

    addBlock(data: TBlockState, sourceWorkspaceID?: string, placement?: IBlockPlacement): boolean {
        let inserted = false;
        if (placement) {
            const parent = findBlockInList(this.workspaceData.workspace.blocks, placement.parentID);
            if (parent) {
                placeBlockState(parent, data, placement);
                inserted = true;
            }
        }

        if (!inserted) {
            // shadow 不能当成顶层积木
            if (placement?.kind === 'shadow') return false;
            this.workspaceData.workspace.blocks.push(data);
        }

        if (!data.id) return inserted;
        this.emit('EDIT_TARGET', {
            targetID: this.id,
            type: 'workspace',
            ...(sourceWorkspaceID ? { sourceWorkspaceID } : {}),
            event: {
                type: 'add',
                newBlockID: data.id,
                block: data,
            },
        });
        return true;
    }

    deleteBlock(id: string, sourceWorkspaceID?: string): boolean {
        if (!deleteBlockFromWorkspace(this.workspaceData.workspace, id)) return false;
        this.emit('EDIT_TARGET', {
            targetID: this.id,
            type: 'workspace',
            ...(sourceWorkspaceID ? { sourceWorkspaceID } : {}),
            event: {
                type: 'delete',
                blockID: id,
            },
        });
        return true;
    }

    /**
     * @param newPos 坐标则移动到顶层，字符串则挂到对应积木的 next 下
     */
    moveBlock(
        id: string,
        newPos: { x: number; y: number } | string,
        sourceWorkspaceID?: string,
        newInputName?: string,
        kind: 'block' | 'shadow' = 'block',
    ): boolean {
        const block = findBlockInList(this.workspaceData.workspace.blocks, id);
        if (!block) return false;
        const oldPos = getBlockPosition(this.workspaceData.workspace.blocks, id);
        if (oldPos === undefined) return false;

        if (!moveBlockInWorkspace(this.workspaceData.workspace, id, newPos, newInputName, kind)) {
            return false;
        }

        this.emit('EDIT_TARGET', {
            targetID: this.id,
            type: 'workspace',
            ...(sourceWorkspaceID ? { sourceWorkspaceID } : {}),
            event: {
                type: 'move',
                blockID: id,
                block,
                oldPos,
                newPos,
            },
        });
        return true;
    }

    abstract setParent(newID: string | null): void;
}

export { Target, type ITarget, type ITargetInfo, type IBlockPlacement };
