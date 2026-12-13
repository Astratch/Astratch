import type { IEvents } from 'astratch-core';
import type { IVMEventsType } from '../../vm';
import type { Targets, TTARGETS } from '.';

interface IPathInfo {
    /** 顶层为null */
    parent: string | null;
    children: { isPath: boolean; id: string }[];

    name: string;
    id: string;

    color: string;
}

interface IPathSubmitInfo {
    /** 顶层为null */
    parent?: string | null;
    children?: { isPath: boolean; id: string }[];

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
            children: info.children ?? [],
            color: info.color ?? '#ffffff',
        } satisfies IPathInfo;
        const parentPath = pathInfo.parent === null ? undefined : this.getPath(pathInfo.parent);
        if (pathInfo.parent !== null) {
            if (!parentPath) throw new Error(`[Path]"${pathInfo.parent}" is not found`);
            if (pathInfo.parent === id) throw new Error(`[Path]"${id}" cannot be its own parent`);
        }

        this.pathsStorage.set(id, pathInfo);
        if (parentPath && !parentPath.children.some(child => child.isPath && child.id === id))
            parentPath.children.push({ isPath: true, id });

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

        path.children.forEach(child => {
            if (child.isPath) this.deletePath(child.id, removeTargets);
            else {
                if (removeTargets) this.Targets.removeTarget(this.mode, id);
                else
                    this.Targets.getTarget(this.mode, child.id)?.setParent(
                        this.getPath(id)?.parent ?? null,
                    );
            }
        });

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

        const newParentPath = newParent === null ? undefined : this.getPath(newParent);
        const oldParent = path.parent;
        if (oldParent !== null) {
            const oldParentPath = this.getPath(oldParent);
            if (oldParentPath)
                oldParentPath.children = oldParentPath.children.filter(
                    child => !child.isPath || child.id !== id,
                );
        }

        path.parent = newParent;
        if (newParentPath && !newParentPath.children.some(child => child.isPath && child.id === id))
            newParentPath.children.push({ isPath: true, id });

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
