import * as Blockly from 'blockly';

import './style.css';
import './blockStyle.css';
import { registerAstratchToolbox } from './plugins/astratch-toolbox/src';
import { registerAstratchRenderer } from './renderer';
import { FieldMultilineInput } from './plugins/fields/field_multilineinput';
import { FieldColourHsvSliders } from './plugins/fields/field_colour_hsv_sliders';
import { FieldAngle } from './plugins/fields/field_angle';
import { ashConnectionChecker } from './connectionChecker';
import { inject } from './inject';
import { ashMultiSelectorManager } from './plugins/workspace/multiSelector';
import { AshMenu } from './plugins/dropdown/menu';
import { installFieldTextMeasurePatch } from './patches/textMeasure';
import { installCrossWorkspaceDrag } from './plugins/workspace/crossWorkspaceDrag';
import { installScrollStability } from './plugins/workspace/scrollStability';
import { setWorkspaceScope as markWorkspaceScope } from './plugins/workspace/workspaceScope';
import { registerMultiSelectShortcuts } from './plugins/workspace/shortcutsReg';

const workspaceMeta: Blockly.BlocklyOptions = {
    renderer: 'astratch',
    theme: 'astratch',
    media: import.meta.resolve('./media'),
    grid: {
        spacing: 48,
    },
    scrollbars: true,
    collapse: false,
    disable: false,
    zoom: {
        controls: true,
        wheel: true,
        startScale: 0.9,
        maxScale: 3,
        minScale: 0.3,
        scaleSpeed: 1.2,
        // 这个捏可以让手机端用！
        pinch: true,
    },
    plugins: {
        flyoutsVerticalToolbox: 'ContinuousFlyout',
        metricsManager: 'ContinuousMetrics',
        toolbox: 'ContinuousToolbox',
        connectionChecker: ashConnectionChecker,
    },
} as const;

type TASSET_TYPE = 'font' | 'image' | 'audio' | 'any' | 'text';
type TASSET_INFO = {
    name: string;
} & (
    | {
          type: 'font';
          // TODO: 确定类型
          raw: unknown;
      }
    | {
          type: 'image';
          // TODO: 确定类型
          raw: unknown;
      }
    | {
          type: 'audio';
          // TODO: 确定类型
          raw: unknown;
      }
    | {
          type: 'text';
          raw: string;
      }
);

interface ITEMPLATE_INFO {
    name: string;
}

/** 工作区事件处理器 */
export type TWorkspaceHandler = <K extends keyof IHANDLE_TYPE>(
    type: K,
    data: IHANDLE_TYPE[K],
    workspaceID: string,
) => void;

interface IHANDLE_TYPE {
    /** 全部事件 */
    ALL: unknown;
    ADD_BLOCK: Blockly.Events.BlockCreate;
    CHANGE_BLOCK: Blockly.Events.BlockChange;
    DELETED_BLOCK: Blockly.Events.BlockDelete;
    DRAG_BLOCK: Blockly.Events.BlockDrag;
    MOVE_BLOCK: Blockly.Events.BlockMove;
    GET_MENU: {
        type: 'entities' | 'modules' | 'targets';
        /**
         * 用于处理项的地方，由 Astratch-Blockly 提供
         *
         * 若工作区未创建完成，它会放进队列里而不是直接执行
         * */
        handler(data: [string, string][]): void;
    };
    GET_ASSET: {
        type: TASSET_TYPE;
        handler(assetHandle: string): void;
    };
    GET_ASSET_INFO: {
        assetHandle: string;
        handler(assetInfo: TASSET_INFO): void;
    };
    GET_TEMPLATE: {
        handler(templateHandle: string): void;
    };
    GET_TEMPLATE_INFO: {
        templateHandle: string;
        handler(templateInfo: ITEMPLATE_INFO): void;
    };
    RENAME_PARAM: {
        oldName: string;
        handler(newName: string): void;
    };
}

/**
 * 是否反转缩放和选取的操作
 * 若为false，则左键选取、中键移动
 * 若为true ，则左键移动、中键选取
 */
export let revertDrag = false;

// eslint-disable-next-line @typescript-eslint/unbound-method
const originalBumpBlock = Blockly.BlockSvg.prototype.bumpNeighbours;
// eslint-disable-next-line @typescript-eslint/unbound-method
const originalBumpConnection = Blockly.RenderedConnection.prototype.bumpAwayFrom;

class BlocklyAdapter {
    workspaces: Map<
        string,
        {
            id: string;
            DOM: HTMLDivElement;
            workspaceSvg: Blockly.WorkspaceSvg;
            handler: TWorkspaceHandler;
        }
    >;
    Blockly: typeof Blockly = Blockly;

    private _isCreating = false;
    // protected _initWorkspace(workspacesID: string): void {
    //     const workspaceSvg = this.workspaces[workspacesID].workspaceSvg;
    // }
    private init(): void {
        Blockly.fieldRegistry.register('text_input', FieldMultilineInput);
        Blockly.fieldRegistry.register('color_input', FieldColourHsvSliders);
        Blockly.fieldRegistry.register('angle_input', FieldAngle);
        Blockly.fieldRegistry.unregister('field_dropdown');
        Blockly.fieldRegistry.register('field_dropdown', AshMenu);
        registerAstratchRenderer();
        installFieldTextMeasurePatch();
        installCrossWorkspaceDrag();
        installScrollStability();
        registerMultiSelectShortcuts();

        Blockly.Scrollbar.scrollbarThickness = 10;
        Blockly.Theme.defineTheme('astratch', {
            name: 'scratch',
            base: Blockly.Themes.Zelos,
            startHats: true, // 给Hat一个帽子，就和 Scratch 一样
            componentStyles: {
                workspaceBackgroundColour: 'var(--ui-secondary)',
                toolboxBackgroundColour: 'var(--ui-tertiary)',
                toolboxForegroundColour: 'var(--ui-secondary-icon)',
                flyoutBackgroundColour: 'var(--ui-primary)',
                flyoutForegroundColour: 'var(--ui-primary-icon)',
                scrollbarColour: 'var(--ui-quaternary)',
                insertionMarkerColour: '#555555',
                cursorColour: 'var(--ui-quaternary)',
                selectedGlowColour: 'var(--accent-highlight)',
                flyoutOpacity: 0.5,
            },
            fontStyle: {
                weight: 'normal',
                size: 12,
            },
        });
        // 删除自带的积木
        for (const blockType of Object.keys(Blockly.Blocks)) {
            Reflect.deleteProperty(Blockly.Blocks, blockType);
        }
        registerAstratchToolbox();
    }

    private waitingEvents: {
        workspaceID: string;
        event(): void;
    }[] = [];

    /** 禁用防遮挡 */
    disableBump() {
        Blockly.BlockSvg.prototype.bumpNeighbours = () => {
            /* empty */
        };
        Blockly.RenderedConnection.prototype.bumpAwayFrom = () => {
            /* empty */
        };
    }
    /** 启用防遮挡 */
    enableBump() {
        Blockly.BlockSvg.prototype.bumpNeighbours = originalBumpBlock;
        Blockly.RenderedConnection.prototype.bumpAwayFrom = originalBumpConnection;
    }

    /**
     * @param RevertDrag 反转拖动
     * @param disableBump 禁用防遮挡
     */
    constructor(RevertDrag?: boolean, disableBump = true) {
        revertDrag = RevertDrag ?? false;
        if (disableBump) this.disableBump();
        else this.enableBump();
        this.workspaces = new Map();
        this.init();
    }

    private handleChangeListener(e: Blockly.Events.Abstract, existingWorkspaceID?: string): void {
        const workspaceID = existingWorkspaceID ?? e.workspaceId;
        if (!workspaceID) return;
        const handler = this.workspaces.get(workspaceID)?.handler;
        if (!handler) return;
        switch (e.type) {
            case 'change':
                handler('CHANGE_BLOCK', e as unknown as Blockly.Events.BlockChange, workspaceID);
                return;
            case 'create':
                handler('ADD_BLOCK', e as unknown as Blockly.Events.BlockCreate, workspaceID);
                return;
            case 'drag':
                handler('DRAG_BLOCK', e as unknown as Blockly.Events.BlockDrag, workspaceID);
                return;
            case 'move':
                handler('MOVE_BLOCK', e as unknown as Blockly.Events.BlockMove, workspaceID);
                return;
            case 'delete':
                handler('DELETED_BLOCK', e as unknown as Blockly.Events.BlockDelete, workspaceID);
                return;
        }
    }

    /**
     * 新建工作区
     * @param DOM 要注入的<div>
     * @param handler 各种事件的处理区
     * @param Data 工作区序列化数据
     * @param Options 自定义选项，无则使用默认配置: {@link workspaceMeta}
     */
    addWorkspace(
        DOM: HTMLDivElement,
        handler: TWorkspaceHandler,
        Data?: Record<string, unknown>,
        Options?: Blockly.BlocklyOptions,
    ): string {
        if (this._isCreating)
            throw new Error("There's already has a workspace is creating.\nPlease try later.");
        this._isCreating = true;
        Blockly.Events.disable();
        let id: string | null;
        try {
            const workspaceSvg = inject(DOM, { ...workspaceMeta, ...Options });
            id = workspaceSvg.id;
            ashMultiSelectorManager.registerWorkspace(workspaceSvg, id);
            this.workspaces.set(id, {
                id,
                DOM,
                workspaceSvg,
                handler,
            });
            // 加载积木
            if (Data) Blockly.serialization.workspaces.load(Data, workspaceSvg);
            // this._initWorkspace(id);
            Blockly.Events.enable();
            workspaceSvg.addChangeListener(this.handleChangeListener.bind(this));
        } finally {
            this._isCreating = false;

            this.waitingEvents = this.waitingEvents.filter(event => {
                if (event.workspaceID === id) {
                    event.event();
                    return false;
                }
                return true;
            });
        }
        return id;
    }

    /**
     * 标记工作区对应的逻辑文档（例如 `entity:xxx`）。
     * 同一份文档可能被多个面板同时打开。
     */
    setWorkspaceScope(id: string, scope: string) {
        const workspace = this.workspaces.get(id);
        if (!workspace) return;
        markWorkspaceScope(workspace.workspaceSvg, scope);
    }

    /** 重新把工作区尺寸对齐到当前容器 */
    resizeWorkspace(id: string) {
        const workspace = this.workspaces.get(id);
        if (!workspace) return;
        Blockly.common.svgResize(workspace.workspaceSvg);
        workspace.workspaceSvg.resizeContents();
    }

    deleteWorkspace(id: string) {
        const workspace = this.workspaces.get(id);
        if (!workspace) return;

        workspace.workspaceSvg.dispose();
        this.workspaces.delete(id);
    }

    emit<K extends keyof IHANDLE_TYPE>(block: Blockly.Block, type: K, data: IHANDLE_TYPE[K]) {
        // 对于Flyout中的积木，需要获取父工作区的ID
        const id =
            (block.workspace as unknown as Blockly.IFlyout).targetWorkspace?.id ??
            block.workspace.id;
        if (this._isCreating)
            this.waitingEvents.push({
                workspaceID: id,
                event: () => {
                    this.workspaces.get(id)!.handler(type, data, id);
                },
            });
        else this.workspaces.get(id)!.handler(type, data, id);
    }

    setWorkspaceRevertDrag(value: boolean): void {
        revertDrag = value;
        // 工作区于每次修改都会读，所以不需要刷新
    }

    /** 是否显示对于工作区的flyout&toolbox */
    setFlyoutAndToolboxVisible(visible: boolean, workspaceID: string) {
        const workspace = this.workspaces.get(workspaceID);
        if (!workspace) return;
        const toolbox = workspace.workspaceSvg.getInjectionDiv().querySelector('.blocklyToolbox');
        const flyout = workspace.workspaceSvg.getInjectionDiv().querySelector('.blocklyFlyout');
        const scrollBar = workspace.workspaceSvg
            .getInjectionDiv()
            .querySelector('.blocklyFlyoutScrollbar');
        if (!flyout || !toolbox || !scrollBar) return;
        if (visible) {
            toolbox.classList.add('astratch_hiding');
            flyout.classList.add('astratch_hiding');
            scrollBar.classList.add('astratch_hiding');
        } else {
            toolbox.classList.remove('astratch_hiding');
            flyout.classList.remove('astratch_hiding');
            scrollBar.classList.remove('astratch_hiding');
        }
        // 拖放区域是快照（recordDragTargets），显隐变化后要立刻重算，
        // 否则隐藏的 flyout 仍会被当成删除区
        workspace.workspaceSvg.recordDragTargets();
    }
}

export const blocklyAdapter = new BlocklyAdapter();
export type { TASSET_TYPE, TASSET_INFO };
export type { ITEMPLATE_INFO };
export type { IHANDLE_TYPE };
