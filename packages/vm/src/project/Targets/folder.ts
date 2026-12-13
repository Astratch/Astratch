import type { IEvents } from 'astratch-core';
import type { IVMEventsType } from '../../vm';
import type { Targets, TTARGETS } from '.';

interface IPathInfo {
    /** 顶层为null */
    parent: string | null;

    name: string;
    id: string;

    color: string;
}

interface IPathSubmitInfo {
    /** 顶层为null */
    parent?: string | null;

    name: string;
    id?: string;

    color?: string;
}

/** 关于管理目录的类 */
class Path {
    private emit: IEvents<IVMEventsType>['emit'];
    private Targets: Targets;
    pathsStorage: Map<
        // id
        string,
        IPathInfo
    >;
    mode: TTARGETS;

    constructor(Targets: Targets, emitMethod: IEvents<IVMEventsType>['emit'], mode: TTARGETS) {
        this.pathsStorage = new Map();
        this.emit = emitMethod;
        this.mode = mode;
        this.Targets = Targets;
    }

    addPath(info: IPathSubmitInfo): string {
        const id = info.id ?? crypto.randomUUID();
        const pathInfo = {
            ...info,
            id,
            parent: info.parent ?? null,
            color: info.color ?? '#ffffff',
        } satisfies IPathInfo;
        const parentPath = pathInfo.parent === null ? undefined : this.getPath(pathInfo.parent);
        if (pathInfo.parent !== null) {
            if (!parentPath) throw new Error(`[Path]"${pathInfo.parent}" is not found`);
            if (pathInfo.parent === id) throw new Error(`[Path]"${id}" cannot be its own parent`);
        }

        this.pathsStorage.set(id, pathInfo);

        this.emit('ADD_PATH', {
            mode: this.mode,
            pathID: id,
        });
        return id;
    }

    getPath(id: string) {
        return this.pathsStorage.get(id);
    }

    /**
     * @param removeTargets 若为true，则会删除目录，否则会移动所有targets到自己的上层
     */
    deletePath(id: string, removeTargets = false) {
        const path = this.getPath(id);
        if (!path) return;

        if (removeTargets) {
            Array.from(this.pathsStorage.values())
                .filter(childPath => childPath.parent === id)
                .forEach(childPath => {
                    this.deletePath(childPath.id, true);
                });

            const targets =
                this.mode === 'entity'
                    ? Array.from(this.Targets.targets.entities.values())
                    : Array.from(this.Targets.targets.modules.values());
            targets
                .filter(target => target.parent === id)
                .forEach(target => this.Targets.removeTarget(this.mode, target.id));
        } else {
            Array.from(this.pathsStorage.values())
                .filter(childPath => childPath.parent === id)
                .forEach(childPath => this.setPathParent(childPath.id, path.parent));

            const targets =
                this.mode === 'entity'
                    ? Array.from(this.Targets.targets.entities.values())
                    : Array.from(this.Targets.targets.modules.values());
            targets
                .filter(target => target.parent === id)
                .forEach(target => {
                    this.Targets.changeTargetInfo(this.mode, target.id, { parent: path.parent });
                });
        }
        this.pathsStorage.delete(id);

        this.emit('DELETE_PATH', {
            pathID: id,
            mode: this.mode,
        });
    }

    canSetPathParent(id: string, newParent: string | null): boolean {
        const path = this.getPath(id);
        if (!path) return false;

        const newParentPath = newParent === null ? undefined : this.getPath(newParent);
        if (newParent !== null && !newParentPath) return false;

        const ancestors = new Set<string>();
        let parentID = newParent;
        while (parentID !== null) {
            if (parentID === id || ancestors.has(parentID)) return false;
            ancestors.add(parentID);

            const parent = this.getPath(parentID);
            if (!parent) return false;
            parentID = parent.parent;
        }

        return true;
    }

    setPathParent(id: string, newParent: string | null): boolean {
        const path = this.getPath(id);
        if (!path || !this.canSetPathParent(id, newParent)) return false;

        const oldParent = path.parent;
        path.parent = newParent;

        if (oldParent === newParent) return true;

        this.emit('EDIT_PATH', {
            type: 'parent',
            oldParent,
            newParent,
        });
        return true;
    }

    renamePath(id: string, newName: string): boolean {
        const path = this.getPath(id);
        if (!path) return false;
        const oldName = path.name;
        path.name = newName;
        this.emit('EDIT_PATH', {
            type: 'name',
            oldName,
            newName,
        });
        return true;
    }
}

export { Path, type IPathSubmitInfo, type IPathInfo };
