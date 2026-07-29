
import { useState, useEffect } from 'react';
import { TbLockPassword } from 'react-icons/tb';
import { COLOR_MAP } from '../../util/constants';
import { getSessionData } from '../../util/util';
import useLazyFetch from '../../hooks/useLazyFetch/useLazyFetch';
import {
    CoreButton,
    CoreGroup,
    CoreModal,
    CorePassword,
    CoreVSep,
    CoreWindow,
} from '../../components';

const SetPassword = ({ open = false, onClose, userData }) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [currentPwd, setCurrentPwd] = useState('');
    const [newPwd, setNewPwd] = useState('');
    const [verifyPwd, setVerifyPwd] = useState('');

    const sessionUser = getSessionData().user;
    const isAdmin = sessionUser?.nickname === 'admin' || sessionUser?.admin === '1';

    useEffect(() => {
        if (open) {
            setCurrentPwd('');
            setNewPwd('');
            setVerifyPwd('');
        }
    }, [open]);

    const handleSave = async () => {
        const response = await fetchData('usuariosSetPassword', {
            id: userData?.id ?? '',
            currentPwd: isAdmin ? '' : currentPwd,
            newPwd,
            verifyPwd,
        });

        if (response?.status !== true) {
            return;
        }

        if (typeof onClose === 'function') {
            onClose(true);
        }
    };

    return (
        <>
            <CoreModal
                open={open}
                onClose={() => onClose?.()}
                closeOnOverlayClick={false}
                closeOnEscape={false}
                ariaLabel="Cambiar Contraseña"
            >
                <CoreWindow title="Cambiar Contraseña" color={COLOR_MAP.info}>
                    <CoreGroup label="Contraseña">
                        {!isAdmin && (
                            <>
                                <CorePassword
                                    label="Contraseña Actual"
                                    value={currentPwd}
                                    onChange={(event) => setCurrentPwd(event?.target?.value ?? '')}
                                    ignoreFormState={true}
                                    width="240px"
                                />
                                <CoreVSep />
                            </>
                        )}
                        <CorePassword
                            label="Nueva Contraseña"
                            value={newPwd}
                            onChange={(event) => setNewPwd(event?.target?.value ?? '')}
                            ignoreFormState={true}
                            width="240px"
                        />
                        <CoreVSep />
                        <CorePassword
                            label="Verificar Contraseña"
                            value={verifyPwd}
                            onChange={(event) => setVerifyPwd(event?.target?.value ?? '')}
                            ignoreFormState={true}
                            width="240px"
                        />
                    </CoreGroup>

                    <CoreVSep />

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                        <CoreButton
                            label="Guardar"
                            onClick={handleSave}
                            color={COLOR_MAP.success}
                            ignoreFormState={true}
                        />
                        <CoreButton
                            label="Cancelar"
                            onClick={() => onClose?.()}
                            color={COLOR_MAP.error}
                            ignoreFormState={true}
                        />
                    </div>
                </CoreWindow>
            </CoreModal>

            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default SetPassword;
