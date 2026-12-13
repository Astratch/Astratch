import {
    Blockly,
    blocklyAdapter,
    getDefaultToolbox,
    workspaceStateToBlocklyState,
} from 'astratch-blockly';
import { useEffect, useRef } from 'react';
import styles from './index.module.scss';
import { vm } from '../../../lib/vm/vm';
import { getTargetBlocksHandle } from '../../../lib/vm/handle';
import type { IVMEventsType, TTARGETS } from 'astratch-vm';
import { tabsManager, type ITabsManagerEventsType } from '../../../lib/TabsManager';

/** 工作区是否已经有可用尺寸（被隐藏时是 0）。 */
const hasSize = (node: HTMLElement) => {
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
};

export const CreateEditorPanel = ({
    id,
    pos,
    data,
    onClose,
}: {
    id: string;
    pos: 'first' | 'second';
    data: {
        targetID: string;
        mode: TTARGETS;
    };
    onClose: () => void;
}) => {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const removeSelf = (_data: { mode: TTARGETS; targetID: string }) => {
            if (data.mode === _data.mode && data.targetID === _data.targetID) onClose();
        };
        vm.off('REMOVE_TARGET', removeSelf);
        vm.on('REMOVE_TARGET', removeSelf);
        return () => {
            vm.off('REMOVE_TARGET', removeSelf);
        };
    });

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const node = document.createElement('div');
        node.className = styles.workspace;
        container.appendChild(node);

        let disposed = false;
        let workspaceID: string | undefined;
        let observer: ResizeObserver | undefined;
        let frame = 0;

        const update = (e: IVMEventsType['EDIT_TARGET']) => {
            queueMicrotask(() => {
                if (e.targetID !== data.targetID) return;
                if (e.type !== 'workspace') return;
                if (!workspaceID) return;
                // 事件来源就是自己时，工作区已经是最新状态，不需要重新加载
                if (e.sourceWorkspaceID === workspaceID) return;
                if (disposed || !workspaceID) return;
                const workspace = blocklyAdapter.workspaces.get(workspaceID);
                if (!workspace) return;
                const target = vm.getProject?.getTargets.getTarget(data.mode, data.targetID);
                if (!target) return;
                const currentTargetData = target.workspaceData.workspace;

                // 这是“被动同步”，加载过程中产生的 create/delete 事件不能再回传给 VM
                Blockly.Events.disable();
                try {
                    Blockly.serialization.workspaces.load(
                        workspaceStateToBlocklyState(currentTargetData),
                        workspace.workspaceSvg,
                    );
                } finally {
                    Blockly.Events.enable();
                }
            });
        };
        const changeFocusing = (e: ITabsManagerEventsType['SET_FOCUSING_GROUP']) => {
            blocklyAdapter.setFlyoutAndToolboxVisible(
                !(e.id === id && e.pos === pos),
                workspaceID ?? '',
            );
        };

        const setupWorkspace = () => {
            const handler = getTargetBlocksHandle(data.mode, data.targetID);
            if (!handler || disposed) return;

            const target = vm.getProject?.getTargets.getTarget(data.mode, data.targetID);
            const blocks = target?.workspaceData.workspace;

            workspaceID = blocklyAdapter.addWorkspace(
                node,
                handler,
                blocks ? workspaceStateToBlocklyState(blocks) : {},
                {
                    toolbox: getDefaultToolbox(),
                },
            );
            blocklyAdapter.setWorkspaceScope(workspaceID, `${data.mode}:${data.targetID}`);
            vm.off('EDIT_TARGET', update);
            vm.on('EDIT_TARGET', update);
            changeFocusing({
                group: tabsManager.getGroup(tabsManager.focusingGroup ?? ''),
                pos: tabsManager.focusingPos,
                id: tabsManager.focusingGroup,
            });
            tabsManager.on('SET_FOCUSING_GROUP', changeFocusing);

            // Blockly 缩放
            observer = new ResizeObserver(() => {
                if (frame) return;
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    // 面板被隐藏时尺寸为 0，这时候 resize 会把 SVG 压成 0
                    if (!hasSize(node) || workspaceID === undefined) return;
                    blocklyAdapter.resizeWorkspace(workspaceID);
                });
            });
            observer.observe(node);
        };
        setupWorkspace();

        return () => {
            disposed = true;
            vm.off('EDIT_TARGET', update);
            observer?.disconnect();
            if (frame) cancelAnimationFrame(frame);
            if (workspaceID !== undefined) {
                blocklyAdapter.deleteWorkspace(workspaceID);
            }
            node.remove();
        };
    }, [data.mode, data.targetID, id, pos]);

    return <div ref={containerRef} className={styles.main} />;
};
