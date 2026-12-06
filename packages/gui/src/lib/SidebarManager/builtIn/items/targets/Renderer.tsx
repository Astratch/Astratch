import { useEffect, useState } from 'react';
import { vm } from '../../../../vm/vm';
import type { TINFO_TREE } from 'astratch-vm';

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

const useTargetsListStore = create<{
    mode: 'entity' | 'module';
    entitiesList: TINFO_TREE<'entity'>;
    setEntitiesList: (newEntitiesList: TINFO_TREE<'entity'>) => void;
    modulesList: TINFO_TREE<'module'>;
    setModulesList: (newModulesList: TINFO_TREE<'module'>) => void;

    expandIDs: string[];
    setExpand: (id: string) => void;
    setCollapse: (id: string) => void;
    setMode: (mode: 'entity' | 'module') => void;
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
    } = useTargetsListStore();
    const [projectName, setProjectName] = useState('Project');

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
        ] as const;
        for (const event of events) vm.on(event, update);
        update();
        return () => {
            for (const event of events) vm.off(event, update);
        };
    }, [setEntitiesList, setModulesList]);

    const buildContextMenu = () => (
        <>
            <MenuHeader>{t(`project.${mode}`)}</MenuHeader>
            <MenuItem>{t(`project.createTarget.${mode}`)}</MenuItem>
        </>
    );

    const openTarget = (mode: 'entity' | 'module', id: string) => {
        const target = vm.getProject?.getTargets.getTarget(mode, id);
        const _info = editorPanelInfo(target?.name ?? '');
        tabsManager.insertElementToFocusingGroup({
            name: _info.name,
            Renderer: _info.Renderer,
            data: {
                targetID: id,
                mode,
            },
        });
    };

    function renderTargetsMap<K extends 'entity' | 'module'>(mode: K, _list: TINFO_TREE<K>) {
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
                                className={styles.targetNode}
                                onClick={() => {
                                    openTarget(mode, target.target.id);
                                }}
                            >
                                <EntityIcon />
                                <button className={classNames(styles.targetButton)}>
                                    {target.target.name}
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
                            setMode('module');
                        }}
                    >
                        <ModuleIcon />
                        <span>{t('gui:project.modules')}</span>
                    </button>
                </div>
            </div>
            <ul className={classNames(styles.targetsList, styles.targetsNode)}>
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
