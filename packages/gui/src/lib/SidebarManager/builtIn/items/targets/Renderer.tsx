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
import EmptyIcon from '@as/empty3.svg?react';
import { MenuItem, MenuHeader } from '@szhsin/react-menu';
import { t } from 'astratch-i18n';
import { Menu } from '../../../../../components/menus/renderer';
import { tabsManager } from '../../../../TabsManager';
import { editorPanelInfo } from '../../../../../components/tabs/editor';
import { openCreateTargetModal } from '../../../../../components/modals/createTarget';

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
    const [hoveringTarget, setHoveringTarget] = useState<string | null>(null);

    useEffect(() => {
        const update = () => {
            setProjectName(vm.getProject?.meta.name ?? 'Project');
            const targets = vm.getProject?.getTargets;
            if (!targets) return;
            setEntitiesList(targets.listTargetsInfoTree('entity'));
            setModulesList(targets.listTargetsInfoTree('module'));
        };

        const events = [
            'CREATE_TARGET',
            'MOVE_TARGET',
            'SWITCH_TARGET',
            'ADD_PATH',
            'DELETE_PATH',
            'REMOVE_TARGET',
            'RENAME_TARGET',
        ] as const;
        for (const event of events) vm.on(event, update);
        update();
        return () => {
            for (const event of events) vm.off(event, update);
        };
    }, [setEntitiesList, setModulesList]);

    const buildContextMenu = () => (
        <>
            <MenuHeader>
                {hoveringTarget
                    ? // eslint 你是猪嘛
                      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
                      (vm.getProject?.getTargets.getTarget(mode, hoveringTarget)?.name ??
                      t(`gui:project.${mode}`))
                    : t(`gui:project.${mode}`)}
            </MenuHeader>
            {!hoveringTarget && (
                <MenuItem
                    onClick={e => {
                        if (e.syntheticEvent.shiftKey)
                            openCreateTargetModal(mode, info => {
                                vm.getProject?.getTargets.createTarget(mode, {
                                    name: info.name,
                                });
                            });
                        else {
                            const id = vm.getProject?.getTargets.createTarget(mode, {
                                name: t(
                                    `gui:project.unnamed${mode === 'entity' ? 'Entity' : 'Module'}`,
                                ),
                            });
                            if (id) setRenamingID(id);
                        }
                    }}
                >
                    {t(`gui:sidebar.targetsList.createTarget.${mode}`)}
                </MenuItem>
            )}
            {hoveringTarget && (
                <>
                    <MenuItem
                        onClick={() => {
                            setRenamingID(hoveringTarget);
                        }}
                    >
                        {t(`gui:sidebar.targetsList.renameTarget.${mode}`)}
                    </MenuItem>
                    <MenuItem
                        onClick={() => {
                            vm.getProject?.getTargets.removeTarget(mode, hoveringTarget);
                        }}
                    >
                        {t(`gui:sidebar.targetsList.deleteTarget.${mode}`)}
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
                    if (!target.isFolder) return;
                    return (
                        <li key={target.folder.id}>
                            <Box
                                className={classNames(styles.targetNode, styles.folderNode)}
                                onClick={() => {
                                    if (expandIDs.includes(target.folder.id))
                                        setCollapse(target.folder.id);
                                    else setExpand(target.folder.id);
                                }}
                            >
                                <ExpandIcon
                                    style={{
                                        transform: expandIDs.includes(target.folder.id)
                                            ? 'rotate(180deg)'
                                            : '',
                                        transition: 'transform 0.2s ease',
                                    }}
                                />
                                <button className={classNames(styles.folderExpandButton)}>
                                    {target.folder.name}
                                </button>
                            </Box>
                            {expandIDs.includes(target.folder.id) && (
                                <ul className={styles.targetsNode}>
                                    {renderTargetsMap(mode, target.children)}
                                </ul>
                            )}
                        </li>
                    );
                })}
                {_list.map(target => {
                    if (target.isFolder) return;
                    return (
                        <li key={target.target.id}>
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
                                        setHoveringTarget(target.target.id);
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
                        className={classNames(styles.entity, {
                            [styles.enabled]: mode === 'entity',
                        })}
                        onClick={() => {
                            setRenamingID(null);
                            setHoveringTarget(null);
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
                            setHoveringTarget(null);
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
                    setHoveringTarget(null);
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
