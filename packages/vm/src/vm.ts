import { EventBus } from 'astratch-core';
import { Project, type IProjectMeta } from './project';
import type { TTARGETS } from './project/Targets';
import type { TBlockState } from 'astratch-blockly';

export * from './project';

interface IVMEventsType {
    SWITCH_TARGET: {
        targetID: string;
        mode: TTARGETS;
    };
    UPDATE_PROJECT: {
        targetID: string;
        mode: TTARGETS;
    };
    CREATE_TARGET: {
        targetID: string;
        mode: TTARGETS;
    };
    REMOVE_TARGET: {
        mode: TTARGETS;
        targetID: string;
    };
    MOVE_TARGET: {
        mode: TTARGETS;
        targetID: string;
        from: string | null;
        to: string | null;
    };
    RENAME_TARGET: {
        mode: TTARGETS;
        targetID: string;
    };

    ADD_PATH: {
        mode: TTARGETS;
        pathID: string;
    };
    DELETE_PATH: {
        mode: TTARGETS;
        pathID: string;
    };

    EDIT_TARGET: { targetID: string } & (
        | {
              type: 'info';
              key: 'name';
              oldValue: string;
              newValue: string;
          }
        | {
              type: 'info';
              key: 'parent';
              oldValue: string | null;
              newValue: string | null;
          }
        | {
              type: 'workspace';
              /** 发起这次修改的 Blockly 工作区 ID */
              sourceWorkspaceID?: string;
              event:
                  | {
                        type: 'add';
                        newBlockID: string;
                        block: TBlockState;
                    }
                  | {
                        type: 'move';
                        blockID: string;
                        block: TBlockState;
                        oldPos: { x: number; y: number } | string;
                        newPos: { x: number; y: number } | string;
                    }
                  | {
                        type: 'delete';
                        blockID: string;
                    }
                  | {
                        type: 'change';
                        block: TBlockState;
                    };
          }
    );

    EDIT_PATH:
        | {
              type: 'parent';
              oldParent: string | null;
              newParent: string | null;
          }
        | {
              type: 'name';
              oldName: string;
              newName: string;
          };
}

class VM extends EventBus<IVMEventsType> {
    /**
     * ASH是单例的，因此有且只能有一个项目在同源编辑
     */
    private project: Project | undefined;

    /**
     * @param projectMeta 如果要自动创建项目
     */
    constructor(projectMeta?: IProjectMeta) {
        super();
        if (projectMeta) this.createProject(projectMeta);
    }

    /** 创建一个新项目 */
    createProject(projectMeta: Omit<IProjectMeta, 'id'>) {
        const meta = {
            ...projectMeta,
            id: crypto.randomUUID(),
        } satisfies IProjectMeta;
        this.project = new Project(this.emit.bind(this), meta);
    }

    isCreatedProject() {
        return !!this.project;
    }

    get getProject(): Project | undefined {
        return this.project;
    }
}
const vm = new VM();
export { vm, type IVMEventsType, type VM };
