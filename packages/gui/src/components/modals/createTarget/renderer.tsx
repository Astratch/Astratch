import { useState } from 'react';
import type { TCREATETARGET_ONDONE } from '.';
import type { TTARGETS } from 'astratch-vm';
import { t } from 'astratch-i18n';

import styles from './renderer.module.scss';

import CreateTargetIcon from '@as/createTarget.svg?react';

export const CreateTarget = ({
    mode,
    onDone,
    onClose,
}: {
    mode: TTARGETS;
    onDone: TCREATETARGET_ONDONE;
    onClose: () => void;
}) => {
    const [targetName, setTargetName] = useState(
        t(mode === 'entity' ? 'gui:project.newEntity' : 'gui:project.newModule'),
    );
    return (
        <div className={styles.main}>
            <div className={styles.content}>
                <CreateTargetIcon />
                <div className={styles.texts}>
                    <p>{t(`gui:modal.createTarget.tip.${mode}`)}</p>
                    <div className={styles.input}>
                        <span>{t('gui:name')}:</span>
                        <input
                            value={targetName}
                            onChange={e => {
                                e.preventDefault();
                                setTargetName(e.target.value);
                            }}
                        />
                    </div>
                </div>
            </div>
            <button
                onClick={() => {
                    onDone({
                        name: targetName,
                    });
                    onClose();
                }}
            >
                {t('gui:button.done')}
            </button>
        </div>
    );
};
