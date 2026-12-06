import { Blockly, blocklyAdapter } from 'astratch-blockly';
import type { IHANDLE_TYPE, TWorkspaceHandler } from 'astratch-blockly';
import { vm } from './vm';
import type { Entity, IBlockPlacement, Module } from 'astratch-vm';

const handle = <K extends keyof IHANDLE_TYPE>(
    type: K,
    _data: IHANDLE_TYPE[K],
    target: Entity | Module,
    sourceWorkspaceID: string,
) => {
    // 类型检查用
    const args = { type, data: _data } as {
        [K in keyof IHANDLE_TYPE]: { type: K; data: IHANDLE_TYPE[K] };
    }[keyof IHANDLE_TYPE];
    switch (args.type) {
        case 'ADD_BLOCK': {
            if (!args.data.json) return;
            const blockId = args.data.blockId ?? args.data.json.id;
            const block = blockId
                ? blocklyAdapter.workspaces
                      .get(sourceWorkspaceID)
                      ?.workspaceSvg.getBlockById(blockId)
                : undefined;
            const parent = block?.getParent();
            // 没有父积木的 shadow 不应被当成顶层积木；它通常会随父积木的 create 事件一起写入
            if (block?.isShadow() && !parent) return;

            let placement: IBlockPlacement | undefined;
            if (block && parent) {
                const input = parent.getInputWithBlock(block);
                placement = {
                    parentID: parent.id,
                    ...(input ? { inputName: input.name } : {}),
                    kind: block.isShadow() ? 'shadow' : 'block',
                };
            }

            // 不能用 args.data.json：BlockCreate 事件在 block 构造结束时就保存了 json，
            // 而 DraggableParamBlock.updateValueBlock 是在 newBlock 之后才 loadExtraState
            // （paramID / parentID / canRename 等）。这里重新从实时 block 序列化。
            const state = block
                ? Blockly.serialization.blocks.save(block, { addCoordinates: true })
                : args.data.json;
            if (!state) return;
            target.addBlock(state, sourceWorkspaceID, placement);
            break;
        }

        case 'MOVE_BLOCK': {
            if (!args.data.blockId || (!args.data.newCoordinate && !args.data.newParentId)) return;
            const block = blocklyAdapter.workspaces
                .get(sourceWorkspaceID)
                ?.workspaceSvg.getBlockById(args.data.blockId);
            target.moveBlock(
                args.data.blockId,
                (args.data.newCoordinate ?? args.data.newParentId)!,
                sourceWorkspaceID,
                args.data.newInputName,
                block?.isShadow() ? 'shadow' : 'block',
            );
            break;
        }

        case 'DRAG_BLOCK': {
            // 参数积木在 drag 事件里会改 canRename / deletable（没有独立的 change 事件）。
            // 等这一轮事件处理完再从实时 block 取状态，确保拿到最终值。
            const blockId = args.data.blockId;
            const workspace = blocklyAdapter.workspaces.get(sourceWorkspaceID)?.workspaceSvg;
            if (!blockId || !workspace) return;
            queueMicrotask(() => {
                const block = workspace.getBlockById(blockId);
                // 只关心可拖出的参数积木
                if (!block || !('paramID' in block)) return;
                const state = Blockly.serialization.blocks.save(block, {
                    addCoordinates: false,
                    addInputBlocks: false,
                    addNextBlocks: false,
                });
                if (state) target.changeBlock(state, sourceWorkspaceID);
            });
            break;
        }

        case 'DELETED_BLOCK':
            if (!args.data.blockId) return;
            target.deleteBlock(args.data.blockId, sourceWorkspaceID);
            break;

        case 'CHANGE_BLOCK': {
            const blockId = args.data.blockId;
            if (!blockId) return;
            const block = blocklyAdapter.workspaces
                .get(sourceWorkspaceID)
                ?.workspaceSvg.getBlockById(blockId);
            if (!block) return;

            // 字段变化是最常见的，直接更新一个字段，避免做任何序列化
            if (args.data.element === 'field' && args.data.name) {
                const field = block.getField(args.data.name);
                if (field) {
                    target.changeBlockField(
                        blockId,
                        args.data.name,
                        field.saveState(false),
                        sourceWorkspaceID,
                    );
                    return;
                }
            }

            // 只有 mutation 会改变输入列表
            const isMutation = args.data.element === 'mutation';
            const state = Blockly.serialization.blocks.save(block, {
                addCoordinates: false,
                addInputBlocks: isMutation,
                addNextBlocks: false,
            });
            if (!state) return;
            target.changeBlock(state, sourceWorkspaceID, isMutation);
            break;
        }

        case 'GET_MENU':
            switch (args.data.type) {
                case 'entities':
                    args.data.handler(
                        Array.from(vm.getProject?.getTargets.targets.entities ?? []).map(data => [
                            data[1].name,
                            data[1].id,
                        ]),
                    );
            }
    }
};

export const getTargetBlocksHandle = (
    mode: 'entity' | 'module',
    id: string,
): TWorkspaceHandler | undefined => {
    const target = vm.getProject?.getTargets.getTarget(mode, id);
    if (!target) return;
    return <K extends keyof IHANDLE_TYPE>(
        type: K,
        data: IHANDLE_TYPE[K],
        sourceWorkspaceID: string,
    ) => {
        handle(type, data, target, sourceWorkspaceID);
    };
};
