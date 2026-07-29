
import { useState } from 'react';
import { CoreButton, CoreGroup, CorePassword, CoreVSep, CoreWindow } from '../../components';
import { getSessionData, setSessionData } from "../../util/util";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { COLOR_MAP } from '../../util/constants';
import { useToast } from "../../hooks/Toast";

const ChangeTempPwd = ({ setSession }) => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    // Estilos del componente.
    const styles = {
        container: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
        },
    };

    // Estado del formulario.
    const [formData, setFormData] = useState({
        newPassword: '',
        confirmNewPassword: '',
    });

    // Cambia la contraseña temporal.
    const handleChangePassword = async () => {
        // Validar que las contraseñas coincidan.
        if (formData.newPassword !== formData.confirmNewPassword) {
            showToast("Las contraseñas no coinciden", "error");
            return;
        }

        // Agrega el id del usuario al formData para enviarlo al backend.
        const sessionData = getSessionData();
        const payload = {
            userId: sessionData?.user?.id,
            newPassword: formData.newPassword,
        };

        // Llamada al backend para cambiar la contraseña.
        try {
            const response = await fetchData("changeTempPassword", payload);
            if (!response?.status) {
                return;
            }
        } catch (error) {
            return;
        }

        // Actualiza la sesión para marcar que el usuario ya no tiene contraseña temporal.
        setSession(prevSession => {
            const updatedSession = {
                ...prevSession,
                user: {
                    ...prevSession.user,
                    tempPassword: false, // Marcar que ya no tiene contraseña temporal
                },
            };
            setSessionData(updatedSession);
        });
    }

    // Cierra la sesión y sale al login.
    const handleCancel = () => {
        showToast("Operación cancelada...", "info");
        const emptySession = getSessionData(true);
        setSessionData(emptySession);
        if (typeof setSession === 'function') {
            setSession(emptySession);
        }
    };

    return (
        <>
            <div style={{ ...styles.container, padding: '20px' }}>
                <CoreWindow
                    title="Cambiar contraseña temporal"
                >
                    <CoreGroup
                        label="Ingrese los datos"
                    >
                        <CorePassword
                            label="Nueva contraseña"
                            value={formData.newPassword}
                            onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                            ignoreFormState={true}
                        />
                        <CoreVSep />
                        <CorePassword
                            label="Confirmación"
                            value={formData.confirmNewPassword}
                            onChange={(e) => setFormData({ ...formData, confirmNewPassword: e.target.value })}
                            ignoreFormState={true}
                        />
                    </CoreGroup>
                    <CoreVSep />
                    <div style={{ ...styles.container, justifyContent: 'flex-end' }}>
                        <CoreButton
                            label="Guardar"
                            color={COLOR_MAP.success}
                            onClick={handleChangePassword}
                            ignoreFormState={true}
                        />
                        <CoreButton
                            label="Cancelar"
                            color={COLOR_MAP.error}
                            onClick={handleCancel}
                            style={{ marginLeft: '10px' }}
                            ignoreFormState={true}
                        />
                    </div>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    )
}

export default ChangeTempPwd
