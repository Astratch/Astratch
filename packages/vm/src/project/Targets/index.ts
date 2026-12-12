import type { IEvents } from 'astratch-core';
import { Entity, type IEntityInfo } from './targets/entity';
import { Module, type IModuleInfo } from './targets/module';
import { type ITargetInfo, type IVMEventsType } from '../../vm';
import { Path, type IPathInfo } from './folder';

export type * from './targets/entity';
export type * from './targets/module';
export type * from './targets/index';
export type * from './folder';

type TTARGETS = 'entity' | 'module';

class Targets {
    targets: {
        entities: Map<string, Entity>;
        modules: Map<string, Module>;
    };
    paths: {
        entities: Path;
        modules: Path;
    };
    private emit: IEvents<IVMEventsType>['emit'];

    private cache_entitiesInfo: IEntityInfo[] = [];
    private cache_modulesInfo: IModuleInfo[] = [];
    private cache_isAlreadyGetEntitiesCache = false;
    private cache_isAlreadyGetModulesCache = false;

    constructor(emitMethod: IEvents<IVMEventsType>['emit']) {
        this.emit = emitMethod;
        this.targets = {
            entities: new Map(),
            modules: new Map(),
        };
        this.paths = {
            entities: new Path(this, this.emit, 'entity'),
            modules: new Path(this, this.emit, 'module'),
        };
    }

    get getPath() {
        return this.paths;
    }

    /** 创建一个目标，返回它的ID */
    createTarget<T extends TTARGETS>(
        mode: T,
        meta?: T extends 'entity' ? Partial<IEntityInfo> : Partial<IModuleInfo>,
    ): string {
        const id = meta?.id ?? crypto.randomUUID();
        if (mode === 'entity') {
            this.targets.entities.set(id, new Entity({ ...meta, id }, this.emit.bind(this)));
            // 给对应的path添加children
            if (meta?.parent)
                this.getPath.entities.getPath(meta.parent)?.children.push({ isPath: false, id });
            this.cache_isAlreadyGetEntitiesCache = false;
        } else {
            this.targets.modules.set(id, new Module({ ...meta, id }, this.emit.bind(this)));
            // 给对应的path添加children
            if (meta?.parent)
                this.getPath.modules.getPath(meta.parent)?.children.push({ isPath: false, id });
            this.cache_isAlreadyGetModulesCache = false;
        }
        this.emit('CREATE_TARGET', {
            targetID: id,
            mode,
        });
        return id;
    }

    renameTarget(mode: TTARGETS, id: string, newName: string): boolean {
        const target = this.targets[mode === 'entity' ? 'entities' : 'modules'].get(id);
        if (!target) return false;
        if (mode === 'entity') this.cache_isAlreadyGetEntitiesCache = false;
        else this.cache_isAlreadyGetModulesCache = false;
        target.name = newName;
        this.emit('RENAME_TARGET', {
            mode,
            targetID: target.id,
        });
        return true;
    }

    /**
     * 删除一个目标
     * @param recordHistory 是否记录删除的历史纪录，默认记录
     */
    removeTarget(mode: TTARGETS, id: string, recordHistory = true): boolean {
        if (mode === 'entity') {
            if (recordHistory) {
                //TODO: 记录历史记录
            }
            this.emit('REMOVE_TARGET', {
                targetID: id,
                mode,
            });
            const map = this.getPath.entities.pathsStorage;
            map.forEach((path, key) => {
                const newPathChildren = path.children.filter(newPath => newPath.id !== id);
                const newPath = path;
                newPath.children = newPathChildren;
                map.set(key, newPath);
            });
            this.cache_isAlreadyGetEntitiesCache = false;
            return this.targets.entities.delete(id);
        } else {
            if (recordHistory) {
                //TODO: 记录历史记录
            }
            this.emit('REMOVE_TARGET', {
                targetID: id,
                mode,
            });
            const map = this.getPath.modules.pathsStorage;
            map.forEach((path, key) => {
                const newPathChildren = path.children.filter(newPath => newPath.id !== id);
                const newPath = path;
                newPath.children = newPathChildren;
                map.set(key, newPath);
            });
            this.cache_isAlreadyGetModulesCache = false;
            return this.targets.modules.delete(id);
        }
    }

    changeTargetInfo(mode: TTARGETS, id: string, newInfo: Omit<Partial<ITargetInfo>, 'id'>): void;
    changeTargetInfo(mode: 'entity', id: string, newInfo: Omit<Partial<IEntityInfo>, 'id'>): void;
    changeTargetInfo(mode: 'module', id: string, newInfo: Omit<Partial<IModuleInfo>, 'id'>): void;
    changeTargetInfo<T extends TTARGETS>(
        mode: T,
        id: string,
        newInfo: Omit<
            Partial<
                {
                    entity: IEntityInfo;
                    module: IModuleInfo;
                }[T]
            >,
            'id'
        >,
    ) {
        const targets = this.targets[mode === 'entity' ? 'entities' : 'modules'];
        if (!targets.has(id)) return;
        const target = targets.get(id)!;
        const oldName: ITargetInfo['name'] = target.name;
        const oldParent: ITargetInfo['parent'] = target.parent;

        Object.assign(target, newInfo);

        if (mode === 'entity') this.cache_isAlreadyGetEntitiesCache = false;
        else this.cache_isAlreadyGetModulesCache = false;

        if (oldName !== target.name) {
            this.emit('EDIT_TARGET', {
                targetID: id,
                type: 'info',
                key: 'name',
                oldValue: oldName,
                newValue: target.name,
            });
        }

        if (oldParent !== target.parent) {
            const paths = this.getPath[mode === 'entity' ? 'entities' : 'modules'];
            paths.pathsStorage.forEach(path => {
                path.children = path.children.filter(child => child.isPath || child.id !== id);
            });
            if (target.parent) paths.getPath(target.parent)?.children.push({ isPath: false, id });

            this.emit('EDIT_TARGET', {
                targetID: id,
                type: 'info',
                key: 'parent',
                oldValue: oldParent,
                newValue: target.parent,
            });
        }
    }

    getTarget<T extends TTARGETS>(
        mode: T,
        id: string,
    ): T extends 'entity' ? Entity | undefined : Module | undefined {
        const target = this.targets[mode === 'entity' ? 'entities' : 'modules'].get(id);
        if (!target) return;
        return target as T extends 'entity' ? Entity : Module;
    }

    listTargetsInfo<T extends TTARGETS>(
        mode: T,
        useCache = false,
    ): {
        module: IModuleInfo[];
        entity: IEntityInfo[];
    }[T] {
        if (mode === 'entity') {
            // 返回缓存
            if (useCache && this.cache_isAlreadyGetEntitiesCache)
                return this.cache_entitiesInfo as {
                    module: IModuleInfo[];
                    entity: IEntityInfo[];
                }[T];
            const result = Array.from(this.targets.entities.values()).map(target =>
                target.serialize(),
            ) as {
                module: IModuleInfo[];
                entity: IEntityInfo[];
            }[T];
            this.cache_isAlreadyGetEntitiesCache = true;
            this.cache_entitiesInfo = result as IEntityInfo[];
            return result;
        }
        // 返回缓存
        if (useCache && this.cache_isAlreadyGetModulesCache)
            return this.cache_modulesInfo as {
                module: IModuleInfo[];
                entity: IEntityInfo[];
            }[T];
        const result = Array.from(this.targets.modules.values()).map(target =>
            target.serialize(),
        ) as {
            module: IModuleInfo[];
            entity: IEntityInfo[];
        }[T];
        this.cache_isAlreadyGetModulesCache = true;
        this.cache_modulesInfo = result as IModuleInfo[];
        return result;
    }

    /** 列出目标树，这包含着Paths的对应关系 */
    listTargetsInfoTree<T extends TTARGETS>(mode: T, id: null | string = null): TINFO_TREE<T> {
        if (mode === 'entity') {
            const result: TINFO_TREE<'entity'> = [];
            this.listTargetsInfo('entity', true).forEach(target => {
                if (target.parent !== id) return;
                result.push({
                    isPath: false,
                    target,
                });
            });
            this.getPath.entities.pathsStorage.forEach(path => {
                if (path.parent !== id) return;
                result.push({
                    isPath: true,
                    folder: path,
                    children: this.listTargetsInfoTree('entity', path.id),
                });
            });
            return result as TINFO_TREE<T>;
        }
        const result: TINFO_TREE<'module'> = [];
        this.listTargetsInfo('module', true).forEach(target => {
            if (target.parent !== id) return;
            result.push({
                isPath: false,
                target,
            });
        });
        this.getPath.modules.pathsStorage.forEach(path => {
            if (path.parent !== id) return;
            result.push({
                isPath: true,
                folder: path,
                children: this.listTargetsInfoTree('module', path.id),
            });
        });
        return result as TINFO_TREE<T>;
    }
}
type TINFO_TREE<T extends TTARGETS> = {
    entity:
        | { isPath: true; folder: IPathInfo; children: TINFO_TREE<T> }
        | {
              isPath: false;
              target: IEntityInfo;
          };
    module:
        | { isPath: true; folder: IPathInfo; children: TINFO_TREE<T> }
        | {
              isPath: false;
              target: IModuleInfo;
          };
}[T][];

export { Targets, type TTARGETS, type TINFO_TREE };
