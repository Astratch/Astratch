import { t } from 'astratch-i18n';
import { type ISidebarSubmitItem } from '../../..';
import Icon from '@as/targets/target.svg?react';
import { Renderer } from './Renderer';
import { vm } from '../../../../vm/vm';

const ID = 'astratch-tab-targets' as const;

export default {
    id: ID,
    Renderer,
    Icon,
    name: t('gui:sidebar.targetsList.name'),
    enable: () => vm.isCreatedProject(),
} satisfies ISidebarSubmitItem;

export { ID as ASTRATCH_TAB_TARGETS_ID };
