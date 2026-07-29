
import React, { useEffect, useState } from "react";
import { LuLogIn } from "react-icons/lu";
import { ENTRY_MODE, COLOR_MAP } from "../../util/constants";
import { CoreWindow, CoreGroup, CoreText, CoreUserName, CorePassword, CoreVSep, CoreButton, CoreLabel } from "../../components";
import { useToast } from "../../hooks/Toast";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import smartsoftLogo from "../../assets/smartsoft_logo.png";
import { setSessionData } from '../../util/util';
import ForgotPassword from "./ForgotPassword";

const Login = ({ setSession }) => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [companyName, setCompanyName] = useState("");

    // Json para los datos de sesion.
    const [loginData, setLoginData] = useState({
        companyId: "",
        nickname: "",
        pwd: "",
    });

    const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);

    // Carga los datos de la empresa al montar el componente.
    useEffect(() => {
        loadEmpresa();
    }, []);

    // Estilos.
    const loginMainContainerStyles = {
        width: "100%",
        height: "calc(100vh - 50px)",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "25px 20px",
    };

    const Styles = {
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: "20px",
    };

    const logoStyles = {
        height: "120px",
    };

    // Funcion para manejar el inicio de sesion.
    const handleLogin = async () => {
        // Validacion basica de campos vacios.
        if (loginData.nickname.trim() === "") {
            showToast("Por favor, ingresa tu nombre de usuario.", "warning");
            return;
        }
        if (loginData.pwd.trim() === "") {
            showToast("Por favor, ingresa tu contraseña.", "warning");
            return;
        }

        // Utiliza useLazyFetch para llamar a la API de login.
        try {
            const response = await fetchData("login", loginData);
            if (!response?.status) {
                return;
            }

            const newSessionData = response.data;

            // Guarda los datos de sesión en sessionStorage.
            setSessionData(newSessionData);

            // Actualiza el estado de sesión en App para que se muestre el Engine.
            setSession(newSessionData);
        } catch {
            // El hook ya gestiona toast y modal de error.
        }
    }

    // Funcion para cargar los datos de la empresa.
    async function loadEmpresa() {
        try {
            const response = await fetchData("empresaLoad", {});
            if (!response?.status) {
                return;
            }

            const data = response.data;
            const empresa = Array.isArray(data) ? data[0] : data;
            if (empresa && empresa.id) {
                setLoginData((prev) => ({ ...prev, companyId: empresa.id }));
                setCompanyName(empresa.nombre);
            }
        } catch {
            // El hook ya gestiona toast y modal de error.
        }
    }

    const forgotPasswordOnClick = () => {
        setForgotPasswordOpen(true);
    };

    return (
        <>
            <div style={loginMainContainerStyles}>
                <CoreWindow
                    icon={<LuLogIn />}
                    title="Acceso al Sistema"
                    width="350px"
                >
                    <div style={Styles}>
                        <img src={smartsoftLogo} alt="Smartsoft Logo" style={logoStyles} />
                    </div>

                    <CoreGroup label="Credenciales del Usuario">
                        <CoreText
                            label="Empresa"
                            value={companyName}
                            entryMode={ENTRY_MODE.UPPER}
                            disabled={true}
                            ignoreFormState={true}
                            width={"100%"}
                        />
                        <CoreVSep />
                        <CoreUserName
                            label="Nombre de Usuario"
                            value={loginData.nickname}
                            onChange={(e) => setLoginData({ ...loginData, nickname: e.target.value })}
                            entryMode={ENTRY_MODE.LOWER}
                            ignoreFormState={true}
                            width={"100%"}
                        />
                        <CoreVSep />
                        <CorePassword
                            label="Contraseña"
                            value={loginData.pwd}
                            onChange={(e) => setLoginData({ ...loginData, pwd: e.target.value })}
                            entryMode={ENTRY_MODE.NORMAL}
                            ignoreFormState={true}
                            width={"100%"}
                        />
                        <div style={{ display: "flex", justifyContent: "flex-end"}}>
                            <CoreLabel
                                text='¿Olvidó su contraseña?'
                                color='#2a6496'
                                size={12}
                                onClick={forgotPasswordOnClick}
                            />
                        </div>
                        <CoreVSep size={20} />
                        <CoreButton
                            label="Iniciar Sesión"
                            color={COLOR_MAP.success}
                            width={"100%"}
                            onClick={handleLogin}
                            ignoreFormState={true}
                        />
                    </CoreGroup>
                </CoreWindow>
            </div>
            <ForgotPassword
                open={forgotPasswordOpen}
                onClose={() => setForgotPasswordOpen(false)}
            />
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default Login;
