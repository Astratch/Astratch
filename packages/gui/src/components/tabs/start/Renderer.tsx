import { t } from 'astratch-i18n';
import { Logo } from '../../logo';
import styles from './index.module.scss';

import CreateProjectIcon from '@as/createProject.svg?react';
import OpenProjectIcon from '@as/openProject.svg?react';
import RecentProjectIcon from '@as/recentProject.svg?react';
import { tabsManager } from '../../../lib/TabsManager';
import { projectCreatePanelInfo } from '../createProject';
import { Hr } from '../../hr';
import { Box } from '../../box';
import { vm } from '../../../lib/vm/vm';
import { DEFAULT_PROJECT_CONFIG } from 'astratch-vm';
import { sidebar } from '../../../lib/SidebarManager';
import { ASTRATCH_TAB_TARGETS_ID } from '../../../lib/SidebarManager/builtIn/items/targets';

export const CreateStartPanel = ({ id, pos }: { id: string; pos: 'first' | 'second' }) => {
    const createProject = () => {
        const _info = projectCreatePanelInfo();
        tabsManager.addAndReplaceGroup(id, {
            ...tabsManager.getGroup(id)!,
            [pos === 'first' ? 'firstElement' : 'secondElement']: {
                Renderer: _info.Renderer,
                name: _info.name,
            },
        });
    };
    const createProjectFaster = () => {
        vm.createProject({
            author: [],
            config: DEFAULT_PROJECT_CONFIG,
            name: t('gui:project.defaultName'),
        });
        sidebar.setSelectItem(ASTRATCH_TAB_TARGETS_ID);
        tabsManager.deleteElementOfGroup(id, pos);
        vm.getProject?.getTargets.createTarget('entity', { name: 'index' });
    };
    return (
        <div className={styles.main}>
            <div className={styles.logo}>
                <Logo />
            </div>

            <span className={styles.randomTitle}>准备好把白纸变成绚烂的画了吗？</span>
            <span className={styles.title}>{t('gui:tab.start.fromWhere.name')}</span>

            <Box tipMode='markdown' tip={t('gui:tab.start.createProjectFaster.tip')}>
                <button className={styles.button} onClick={createProjectFaster}>
                    <CreateProjectIcon />
                    {t('gui:tab.start.createProjectFaster.name')}
                </button>
            </Box>
            <Hr />
            <button className={styles.button} onClick={createProject}>
                <CreateProjectIcon />
                {t('gui:tab.start.createProject.name')}
            </button>
            <button className={styles.button}>
                <OpenProjectIcon />
                {t('gui:tab.start.openProject.name')}
            </button>
            <button className={styles.button}>
                <RecentProjectIcon />
                {t('gui:tab.start.recentProject.name')}
            </button>
        </div>
    );
};
