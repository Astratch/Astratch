import { tabsManager, type ITabGroup } from '../../../../TabsManager';
import { useEffect, useState } from 'react';
import { Box } from '../../../../../components/box';

import styles from './index.module.scss';
import classNames from 'classnames';
import FocusingIcon from '@as/focusing.svg?react';

export const EditingTabHint = () => {
    const [focusingData, setFocusingData] = useState({
        name: '',
        id: '',
        pos: '',
    });
    useEffect(() => {
        const update = (data: {
            id: string | undefined;
            group: ITabGroup | undefined;
            pos: 'first' | 'second' | undefined;
        }) => {
            const setEmpty = () => {
                setFocusingData({
                    name: '',
                    id: '',
                    pos: '',
                });
            };
            if (!data.group || !data.pos || !data.id) {
                setEmpty();
                return;
            }
            const element =
                data.pos === 'first' ? data.group.firstElement : data.group.secondElement;
            if (!element || typeof element === 'string') {
                setEmpty();
                return;
            }
            setFocusingData({
                name: element.name,
                id: data.id,
                pos: data.pos,
            });
        };
        const onDelete = () => {
            update({
                group: tabsManager.getGroup(tabsManager.focusingGroup ?? ''),
                id: tabsManager.focusingGroup,
                pos: tabsManager.focusingPos,
            });
        };
        onDelete();
        tabsManager.off('SET_FOCUSING_GROUP', update);
        tabsManager.off('SET_WATCHING_GROUP', onDelete);
        tabsManager.off('DELETE_GROUP', onDelete);
        tabsManager.on('SET_FOCUSING_GROUP', update);
        tabsManager.on('SET_WATCHING_GROUP', onDelete);
        tabsManager.on('DELETE_GROUP', onDelete);
        return () => {
            tabsManager.off('SET_FOCUSING_GROUP', update);
            tabsManager.off('DELETE_GROUP', onDelete);
            tabsManager.off('SET_WATCHING_GROUP', onDelete);
        };
    }, []);
    const spawnBox = (id?: string) => {
        let group;
        // 如果id未知则向上检索到最顶组（基于watchingGroup）
        if (id) group = tabsManager.getGroup(id);
        else {
            group = tabsManager.getGroup(tabsManager.watchingGroup ?? '');
            for (;;) {
                const newGroup = tabsManager.getGroup(group?.parent ?? '');
                if (newGroup) group = newGroup;
                else break;
            }
        }
        if (!group) return;
        return (
            <div
                className={classNames(styles.childBox, {
                    [styles.watching]: tabsManager.watchingGroup === group.id,
                })}
                style={{
                    flexDirection: group.direction === 'horizontal' ? 'row' : 'column',
                }}
            >
                <div
                    className={classNames(styles.childBox, {
                        [styles.selected]:
                            group.id === tabsManager.focusingGroup &&
                            'first' === tabsManager.focusingPos,
                    })}
                    onClick={e => {
                        e.stopPropagation();
                        tabsManager.setWatchingGroup(group.id);
                        tabsManager.setFocusingGroup(group.id, 'first');
                    }}
                >
                    {typeof group.firstElement === 'string' ? (
                        spawnBox(group.firstElement)
                    ) : (
                        <span>{group.firstElement.name}</span>
                    )}
                </div>
                {group.secondElement && (
                    <div
                        className={classNames(styles.childBox, {
                            [styles.selected]:
                                group.id === tabsManager.focusingGroup &&
                                'second' === tabsManager.focusingPos,
                        })}
                        onClick={e => {
                            e.stopPropagation();
                            tabsManager.setWatchingGroup(group.id);
                            tabsManager.setFocusingGroup(group.id, 'second');
                        }}
                    >
                        {typeof group.secondElement === 'string' ? (
                            spawnBox(group.secondElement)
                        ) : (
                            <span>{group.secondElement.name}</span>
                        )}
                    </div>
                )}
            </div>
        );
    };
    return (
        <>
            {focusingData.name && (
                <Box
                    Tip={
                        <div key={focusingData.id} className={styles.box}>
                            {spawnBox()}
                        </div>
                    }
                    tipPosition='dom'
                    tipOutTime={0}
                    tipMode='react'
                    className={styles.main}
                >
                    <FocusingIcon />
                    <span>{focusingData.name}</span>
                </Box>
            )}
        </>
    );
};
