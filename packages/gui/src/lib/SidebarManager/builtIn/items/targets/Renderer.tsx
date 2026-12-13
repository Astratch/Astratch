import { useEffect, useState } from 'react';
import { vm } from '../../../../vm/vm';
import type { TINFO_TREE, TTARGETS } from 'astratch-vm';

import styles from './index.module.scss';
import classNames from 'classnames';

import { Box } from '../../../../../components/box';
import type { ISidebarSubmitItem } from '../../..';
import { create } from 'zustand';

import EntityIcon from '@as/targets/entity.svg?react';
import ModuleIcon from '@as/targets/module.svg?react';
import ExpandIcon from '@as/expand.svg?react';
import ProjectIcon from '@as/project.svg?react';
import EmptyIcon from '@as/empty2.svg?react';
import AddPathIcon from '@as/addPath.svg?react';

import { MenuItem, MenuHeader } from '@szhsin/react-menu';
import { t } from 'astratch-i18n';
import { Menu } from '../../../../../components/menus/renderer';
import { tabsManager } from '../../../../TabsManager';
import { editorPanelInfo } from '../../../../../components/tabs/editor';
import { openCreateTargetModal } from '../../../../../components/modals/createTarget/index.tsx';

const useTargetsListStore = create<{
    mode: TTARGETS;
    entitiesList: TINFO_TREE<'entity'>;
    setEntitiesList: (newEntitiesList: TINFO_TREE<'entity'>) => void;
    modulesList: TINFO_TREE<'module'>;
    setModulesList: (newModulesList: TINFO_TREE<'module'>) => void;

    expandIDs: string[];
    setExpand: (id: string) => void;
    setCollapse: (id: string) => void;
    setMode: (mode: TTARGETS) => void;
    renamingID: string | null;
    setRenamingID: (id: string | null) => void;
}>(set => ({
    mode: 'entity',
    entitiesList: [],
    modulesList: [],
    setEntitiesList: (newEntitiesList: TINFO_TREE<'entity'>) => {
        set(() => ({
            entitiesList: newEntitiesList,
        }));
    },
    setModulesList(newModulesList) {
        set(() => ({
            modulesList: newModulesList,
        }));
    },

    expandIDs: [],
    setExpand(id) {
        set(state => ({
            expandIDs: [...state.expandIDs, id],
        }));
    },
    setCollapse(id) {
        set(state => ({
            expandIDs: state.expandIDs.filter(_id => _id !== id),
        }));
    },
    setMode(mode) {
        set(() => ({
            mode,
        }));
    },
    renamingID: null,
    setRenamingID(id) {
        set(() => ({
            renamingID: id,
        }));
    },
}));

export const TargetsList = () => {
    const {
        entitiesList,
        setEntitiesList,
        expandIDs,
        setExpand,
        setCollapse,
        mode,
        setMode,
        modulesList,
        setModulesList,
        renamingID,
        setRenamingID,
    } = useTargetsListStore();
    const [projectName, setProjectName] = useState('Project');
    const [hoveringItem, setHoveringItem] = useState<{
        id: string;
        isPath: boolean;
    } | null>(null);

    // 为拖拽使用
    const [draggingItem, setDraggingItem] = useState<null | {
        isPath: boolean;
        id: string;
    }>(null);
    const [draggingItemID, setDraggingItemID] = useState<string | null>(null);

    useEffect(() => {
        const update = () => {
            // 不知道为什么删target会有延迟
            queueMicrotask(() => {
                setProjectName(vm.getProject?.meta.name ?? 'Project');
                const targets = vm.getProject?.getTargets;
                if (!targets) return;
                setEntitiesList(targets.listTargetsInfoTree('entity'));
                setModulesList(targets.listTargetsInfoTree('module'));
            });
        };

        const off = vm.ons(
            [
                'CREATE_TARGET',
                'MOVE_TARGET',
                'SWITCH_TARGET',
                'ADD_PATH',
                'DELETE_PATH',
                'REMOVE_TARGET',
                'RENAME_TARGET',
                'EDIT_TARGET',
                'EDIT_PATH',
            ],
            update,
        );

        update();
        return () => {
            off();
        };
    }, [setEntitiesList, setModulesList]);

    const buildContextMenu = () => (
        <>
            <MenuHeader>
                {hoveringItem?.isPath
                    ? vm.getProject?.getTargets.getPath[
                          mode === 'entity' ? 'entities' : 'modules'
                      ].getPath(hoveringItem.id)?.name
                    : hoveringItem?.id
                      ? // eslint 你是猪嘛
                        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
                        (vm.getProject?.getTargets.getTarget(mode, hoveringItem.id)?.name ??
                        t(`gui:project.${mode}`))
                      : t(`gui:project.${mode}`)}
            </MenuHeader>
            {(!hoveringItem || hoveringItem.isPath) && (
                <MenuItem
                    onClick={e => {
                        if (e.syntheticEvent.shiftKey)
                            openCreateTargetModal(mode, info => {
                                vm.getProject?.getTargets.createTarget(mode, {
                                    name: info.name,
                                    parent: hoveringItem?.id ?? undefined,
                                });
                            });
                        else {
                            const id = vm.getProject?.getTargets.createTarget(mode, {
                                name: t(
                                    `gui:project.unnamed${mode === 'entity' ? 'Entity' : 'Module'}`,
                                ),
                                parent: hoveringItem?.id ?? undefined,
                            });
                            if (hoveringItem) setExpand(hoveringItem.id);
                            if (id) setRenamingID(id);
                        }
                    }}
                >
                    {t(`gui:sidebar.targetsList.createTarget.${mode}`)}
                </MenuItem>
            )}
            {hoveringItem && !hoveringItem.isPath && (
                <>
                    <MenuItem
                        onClick={() => {
                            setRenamingID(hoveringItem.id);
                        }}
                    >
                        {t(`gui:sidebar.targetsList.renameTarget.${mode}`)}
                    </MenuItem>
                    <MenuItem
                        onClick={() => {
                            vm.getProject?.getTargets.removeTarget(mode, hoveringItem.id);
                        }}
                    >
                        {t(`gui:sidebar.targetsList.deleteTarget.${mode}`)}
                    </MenuItem>
                </>
            )}
            {hoveringItem?.isPath && (
                <>
                    <MenuItem
                        onClick={() => {
                            setRenamingID(hoveringItem.id);
                        }}
                    >
                        {t(`gui:sidebar.targetsList.renamePath`)}
                    </MenuItem>
                    <MenuItem
                        onClick={() => {
                            vm.getProject?.getTargets.getPath[
                                mode === 'entity' ? 'entities' : 'modules'
                            ].deletePath(hoveringItem.id);
                        }}
                    >
                        {t(`gui:sidebar.targetsList.removePath`)}
                    </MenuItem>
                    <MenuItem
                        onClick={() => {
                            vm.getProject?.getTargets.getPath[
                                mode === 'entity' ? 'entities' : 'modules'
                            ].deletePath(hoveringItem.id, true);
                        }}
                    >
                        {t(`gui:sidebar.targetsList.removePathAndContent`)}
                    </MenuItem>
                </>
            )}
        </>
    );

    const openTarget = (mode: TTARGETS, id: string) => {
        const target = vm.getProject?.getTargets.getTarget(mode, id);
        const _info = editorPanelInfo(target?.name ?? '');
        tabsManager.insertElementToFocusingGroup({
            name: _info.name,
            Renderer: _info.Renderer,
            data: {
                targetID: id,
                mode,
            },
            allowSwitchToModal: false,
        });
    };

    const canDropIntoFolder = (mode: TTARGETS, folderID: string): boolean => {
        if (!draggingItem) return false;
        if (!draggingItem.isPath) return true;
        return (
            vm.getProject?.getTargets.getPath[
                mode === 'entity' ? 'entities' : 'modules'
            ].canSetPathParent(draggingItem.id, folderID) ?? false
        );
    };

    function renderTargetsMap<K extends TTARGETS>(mode: K, _list: TINFO_TREE<K>) {
        return (
            <>
                {!_list.length && (
                    <div className={styles.empty}>
                        <EmptyIcon />
                        <h1>{t('gui:workspace.empty.tip')}</h1>
                    </div>
                )}
                {_list.map(target => {
                    if (!target.isPath) return;
                    return (
                        <li
                            key={target.folder.id}
                            className={classNames(styles.folderLiNode, {
                                [styles.canDragIn]: draggingItem,
                                [styles.hover]:
                                    draggingItemID === target.folder.id &&
                                    canDropIntoFolder(mode, target.folder.id),
                                [styles.dragging]: draggingItem?.id === target.folder.id,
                            })}
                            style={{
                                borderColor: target.folder.color,
                                // @ts-expect-error 用于设置颜色变量
                                '--border-color': target.folder.color,
                            }}
                            onDrop={e => {
                                e.preventDefault();
                                e.stopPropagation();
                                let moveSucceeded = true;
                                if (draggingItem?.isPath) {
                                    moveSucceeded =
                                        vm.getProject?.getTargets.getPath[
                                            mode === 'entity' ? 'entities' : 'modules'
                                        ].setPathParent(draggingItem.id, target.folder.id) ?? false;
                                } else if (draggingItem)
                                    vm.getProject?.getTargets.changeTargetInfo(
                                        mode,
                                        draggingItem.id,
                                        {
                                            parent: target.folder.id,
                                        },
                                    );
                                if (moveSucceeded) setExpand(target.folder.id);
                                setDraggingItemID(null);
                                setDraggingItem(null);
                            }}
                            onDragOver={e => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (draggingItemID !== target.folder.id)
                                    setDraggingItemID(target.folder.id);
                            }}
                            draggable
                            onDragStart={e => {
                                e.stopPropagation();
                                setDraggingItemID(null);
                                setDraggingItem({ isPath: true, id: target.folder.id });
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', target.folder.name);
                            }}
                            onDragEnd={() => {
                                setDraggingItem(null);
                            }}
                        >
                            <button
                                onClick={() => {
                                    if (expandIDs.includes(target.folder.id))
                                        setCollapse(target.folder.id);
                                    else setExpand(target.folder.id);
                                }}
                                onMouseDown={e => {
                                    if (e.button !== 2) return;
                                    e.stopPropagation();
                                    setHoveringItem({
                                        isPath: true,
                                        id: target.folder.id,
                                    });
                                }}
                                className={classNames(styles.targetNode, styles.folderNode)}
                            >
                                <Box className={classNames(styles.folderNodeBox)}>
                                    <ExpandIcon
                                        style={{
                                            transform: expandIDs.includes(target.folder.id)
                                                ? 'rotate(180deg)'
                                                : '',
                                            transition: 'transform 0.2s ease',
                                        }}
                                    />
                                    {renamingID === target.folder.id ? (
                                        <input
                                            defaultValue={target.folder.name}
                                            onClick={e => {
                                                e.stopPropagation();
                                            }}
                                            onBlur={e => {
                                                setRenamingID(null);
                                                const name = e.target.value.trim();
                                                if (name)
                                                    vm.getProject?.getTargets.getPath[
                                                        mode === 'entity' ? 'entities' : 'modules'
                                                    ].renamePath(target.folder.id, name);
                                            }}
                                            onKeyDown={e => {
                                                switch (e.code) {
                                                    case 'Escape':
                                                        setRenamingID(null);
                                                        break;
                                                    case 'Enter': {
                                                        const name = e.currentTarget.value.trim();
                                                        if (name)
                                                            vm.getProject?.getTargets.getPath[
                                                                mode === 'entity'
                                                                    ? 'entities'
                                                                    : 'modules'
                                                            ].renamePath(target.folder.id, name);
                                                        setRenamingID(null);
                                                        break;
                                                    }
                                                }
                                            }}
                                            autoFocus
                                        />
                                    ) : (
                                        <span className={classNames(styles.folderExpandButton)}>
                                            {target.folder.name}
                                        </span>
                                    )}
                                </Box>
                            </button>
                            {expandIDs.includes(target.folder.id) && (
                                <ul className={styles.targetsNode}>
                                    {target.children.length ? (
                                        renderTargetsMap(mode, target.children)
                                    ) : (
                                        <></>
                                    )}
                                </ul>
                            )}
                        </li>
                    );
                })}
                {_list.map(target => {
                    if (target.isPath) return;
                    return (
                        <li
                            key={target.target.id}
                            onDragStart={e => {
                                e.stopPropagation();
                                setDraggingItemID(null);
                                setDraggingItem({ isPath: false, id: target.target.id });
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', target.target.name);
                            }}
                            onDragEnd={() => {
                                setDraggingItem(null);
                            }}
                            draggable
                            className={
                                draggingItem?.id === target.target.id ? styles.dragging : undefined
                            }
                        >
                            <Box
                                Tip={
                                    <div className={styles.targetDialog}>
                                        <EntityIcon />
                                        <span>TESTING</span>
                                    </div>
                                }
                                tipPosition='pointer'
                                tipMode='react'
                                className={styles.targetNodeBox}
                            >
                                <button
                                    className={styles.targetNode}
                                    onClick={() => {
                                        openTarget(mode, target.target.id);
                                    }}
                                    onMouseDown={e => {
                                        if (e.button !== 2) return;
                                        e.stopPropagation();
                                        setHoveringItem({
                                            isPath: false,
                                            id: target.target.id,
                                        });
                                    }}
                                >
                                    <EntityIcon />
                                    {renamingID === target.target.id ? (
                                        <input
                                            defaultValue={target.target.name}
                                            onClick={e => {
                                                e.stopPropagation();
                                            }}
                                            onBlur={e => {
                                                setRenamingID(null);
                                                const name = e.target.value.trim();
                                                if (name)
                                                    vm.getProject?.getTargets.renameTarget(
                                                        mode,
                                                        target.target.id,
                                                        name,
                                                    );
                                            }}
                                            onKeyDown={e => {
                                                switch (e.code) {
                                                    case 'Escape':
                                                        setRenamingID(null);
                                                        break;
                                                    case 'Enter': {
                                                        const name = e.currentTarget.value.trim();
                                                        if (name)
                                                            vm.getProject?.getTargets.renameTarget(
                                                                mode,
                                                                target.target.id,
                                                                name,
                                                            );
                                                        setRenamingID(null);
                                                        break;
                                                    }
                                                }
                                            }}
                                            autoFocus
                                        />
                                    ) : (
                                        <span className={classNames(styles.targetButton)}>
                                            {target.target.name}
                                        </span>
                                    )}
                                </button>
                            </Box>
                        </li>
                    );
                })}
            </>
        );
    }

    return (
        <div className={styles.main}>
            <div className={styles.projectBar}>
                <div className={styles.left}>
                    <ProjectIcon />
                    <span className={styles.projectName}>{projectName}</span>
                </div>
                <div className={styles.right}>
                    <button
                        className={styles.addPath}
                        onClick={() => {
                            const newFolderID = vm.getProject?.getTargets.getPath[
                                mode === 'entity' ? 'entities' : 'modules'
                            ].addPath({
                                name: t('gui:project.unnamedPath'),
                                color:
                                    '#' +
                                    Math.floor(Math.random() * 0xffffff)
                                        .toString(16)
                                        .padStart(6, '0'),
                            });
                            if (newFolderID) setRenamingID(newFolderID);
                        }}
                    >
                        <AddPathIcon />
                    </button>
                    <button
                        className={classNames(styles.entity, {
                            [styles.enabled]: mode === 'entity',
                        })}
                        onClick={() => {
                            setRenamingID(null);
                            setHoveringItem(null);
                            setMode('entity');
                        }}
                    >
                        <EntityIcon />
                        <span>{t('gui:project.entities')}</span>
                    </button>
                    <button
                        className={classNames(styles.module, {
                            [styles.enabled]: mode === 'module',
                        })}
                        onClick={() => {
                            setRenamingID(null);
                            setHoveringItem(null);
                            setMode('module');
                        }}
                    >
                        <ModuleIcon />
                        <span>{t('gui:project.modules')}</span>
                    </button>
                </div>
            </div>
            <ul
                className={classNames(styles.targetsList, styles.targetsNode)}
                onMouseDown={e => {
                    if (e.button !== 2) return;
                    setHoveringItem(null);
                }}
            >
                <Menu
                    classname={styles.contextMenu}
                    keyMode='right'
                    positioningByPointer={true}
                    Button={renderTargetsMap(mode, mode === 'entity' ? entitiesList : modulesList)}
                >
                    {buildContextMenu()}
                </Menu>
            </ul>
        </div>
    );
};

export const Renderer = () =>
    ({
        Node: TargetsList,
        storage() {
            return {};
        },
    }) satisfies ReturnType<ISidebarSubmitItem['Renderer']>;
