import { useState } from "react";
import { LuLock } from "react-icons/lu";
import { CoreModal, CoreWindow, CoreGroup, CoreLabel, CoreText, CorePassword, CoreButton, CoreVSep } from "../../components";
import { ENTRY_MODE, COLOR_MAP } from "../../util/constants";
import { useToast } from "../../hooks/Toast";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";

const ForgotPassword = ({ open, onClose, onSuccess }) => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [email, setEmail] = useState("");
    const [resetCode, setResetCode] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [verifyPassword, setVerifyPassword] = useState("");

    const [codeSent, setCodeSent] = useState(false);

    const handleSendCode = async () => {
        if (email.trim() === "") {
            showToast('Debe indicar su correo electrónico', 'warning');
            return;
        }

        try {
            const response = await fetchData("sendPasswordResetEmail", {
                email: email.trim(),
            });

            if (response?.status) {
                setCodeSent(true);
            }
        } catch {
            // Hook maneja errores.
        }
    };

    const handleReset = async () => {
        // TODO: Llamar a funcion de la API cuando este definida.
    };

    const handleCancel = () => {
        setEmail("");
        setResetCode("");
        setNewPassword("");
        setVerifyPassword("");
        setCodeSent(false);
        onClose();
    };

    return (
        <CoreModal open={open} onClose={handleCancel} closeOnOverlayClick={false} closeOnEscape={false}>
            <CoreWindow icon={<LuLock size={20} color="#fff" />} title="Recuperar Contraseña" width="400px">
                <CoreGroup label="Paso 1: Solicitar código">
                    <CoreLabel
                        text="Introduzca su correo electrónico y presione <Enviar> para recibir un código de validación."
                        size={13}
                    />
                    <CoreVSep />
                    <CoreText
                        label="Correo Electrónico"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        entryMode={ENTRY_MODE.LOWER}
                        width="100%"
                        ignoreFormState={true}
                    />
                    <CoreVSep size={15} />
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                        <CoreButton
                            label="Cancelar"
                            color={COLOR_MAP.error}
                            onClick={handleCancel}
                            ignoreFormState={true}
                            width={100}
                        />
                        <CoreButton
                            label="Enviar"
                            color={COLOR_MAP.success}
                            onClick={handleSendCode}
                            ignoreFormState={true}
                            width={100}
                        />
                    </div>
                </CoreGroup>

                {codeSent && (
                    <>
                        <CoreVSep />
                        <CoreGroup label="Paso 2: Código de verificación">
                            <CoreText
                                label="Código recibido"
                                value={resetCode}
                                onChange={(e) => setResetCode(e.target.value)}
                                width="100%"
                            />
                        </CoreGroup>

                        <CoreVSep />
                        <CoreGroup label="Paso 3: Nueva contraseña">
                            <CorePassword
                                label="Nueva Contraseña"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                entryMode={ENTRY_MODE.NORMAL}
                                width="100%"
                            />
                            <CoreVSep />
                            <CorePassword
                                label="Confirmar Contraseña"
                                value={verifyPassword}
                                onChange={(e) => setVerifyPassword(e.target.value)}
                                entryMode={ENTRY_MODE.NORMAL}
                                width="100%"
                            />
                        </CoreGroup>

                        <CoreVSep size={20} />
                        <div style={{ display: "flex", justifyContent: "center", gap: "10px" }}>
                            <CoreButton
                                label="Cancelar"
                                color="light"
                                onClick={handleCancel}
                                ignoreFormState
                            />
                            <CoreButton
                                label="Establecer"
                                color="success"
                                onClick={handleReset}
                                ignoreFormState
                            />
                        </div>
                    </>
                )}
            </CoreWindow>
            <BackdropLoader />
            <ErrorModal />
        </CoreModal>
    );
};

export default ForgotPassword;
