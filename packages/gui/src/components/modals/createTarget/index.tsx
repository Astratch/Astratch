import type { TTARGETS } from 'astratch-vm';
import { openModal } from '../../modal/store';
import { CreateTarget } from './renderer';
import { t } from 'astratch-i18n';

export type TCREATETARGET_ONDONE = (info: { name: string }) => void;

export const openCreateTargetModal = (mode: TTARGETS, onDone: TCREATETARGET_ONDONE) => {
    openModal({
        renderer: onClose => <CreateTarget mode={mode} onDone={onDone} onClose={onClose} />,
        width: 500,
        height: 300,
        title: t('gui:modal.createTarget.title', {
            name: t(`gui:project.${mode}`),
        }),
    });
};
