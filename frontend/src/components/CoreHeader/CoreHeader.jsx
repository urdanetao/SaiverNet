
import { CiUser } from "react-icons/ci";
import smartsoftLogo from "../../assets/smartsoft_icon.png";
import { COLOR_MAP } from "../../util/constants";

const CoreHeader = ({ sessionData, moduleName, backColor }) => {
    // Valores por defecto.
    const defaultCompanyName = "SmartSoft - Soluciones Informáticas";
    const defaultCompanyId = "";
    const defaultModuleName = "";
    const defaultUserName = "";
    const defaultBackColor = COLOR_MAP.info;

    // Estado por defecto del estado de logueo.
    let logued = false,
        logo = smartsoftLogo,
        companyName = defaultCompanyName,
        rif = defaultCompanyId,
        userName = defaultUserName;

    // Si sessionData es un objeto y no es null.
    if (typeof sessionData === "object" && sessionData !== null) {
        // Establece si el usuario está logueado o no.
        logued =
            sessionData.hasOwnProperty("sessionId") &&
                typeof sessionData.sessionId === "string" &&
                sessionData.sessionId.trim() !== "" ? true : false;

        // Si existe el campo de la empresa.
        if (logued && typeof sessionData.company === "object" && sessionData.company !== null) {
            // Establece el logotipo a mostrar.
            if (logued && sessionData.company.hasOwnProperty("logo") && sessionData.company.logo !== null) {
                logo = sessionData.company.logo;
            } else {
                logo = smartsoftLogo;
            }

            // Nombre de la empresa.
            if (sessionData.company.hasOwnProperty("nombre") &&
                typeof sessionData.company.nombre === "string" &&
                sessionData.company.nombre.trim() !== "") {
                companyName = sessionData.company.nombre;
            }

            // RIF de la empresa.
            if (sessionData.company.hasOwnProperty("rif") &&
                typeof sessionData.company.rif === "string" &&
                sessionData.company.rif.trim() !== "") {
                rif = sessionData.company.rif;
            }
        }

        // Valida el nombre del módulo.
        if (typeof moduleName !== "string" || moduleName.trim() === "") {
            moduleName = defaultModuleName;
        }

        // Si existe el campo del usuario.
        if (logued && sessionData.hasOwnProperty("user") && typeof sessionData.user === "object" && sessionData.user !== null) {
            // Nombre del usuario (fallback a nickname si nombre no está disponible).
            if (sessionData.user.hasOwnProperty("nombre") && typeof sessionData.user.nombre === "string" && sessionData.user.nombre.trim() !== "") {
                userName = sessionData.user.nombre;
            } else if (sessionData.user.hasOwnProperty("nickname") && typeof sessionData.user.nickname === "string" && sessionData.user.nickname.trim() !== "") {
                userName = sessionData.user.nickname;
            }
        }
    }

    // Valida el color de fondo.
    if (typeof backColor !== "string" || backColor.trim() === "") {
        backColor = defaultBackColor;
    }

    // Estilos.
    const textColor = "#fff";

    const headerContainerStyles = {
        width: "100%",
        height: "50px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "10px 15px",
    };

    const leftSideContainer = {
        display: "flex",
        alignItems: "center",
        gap: "10px",
    };

    const logoStyles = {
        height: "35px",
        borderRadius: "5px",
    }

    const rightSideContainer = {
        display: "flex",
        justifyContent: "flex-end",
        alignItems: "center",
        gap: "10px",
    };

    const moduleUserInfoStyles = {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        fontSize: "13px",
    };

    const userInitialsStyles = {
        width: "35px",
        height: "35px",
        borderRadius: "50%",
        backgroundColor: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#000",
    };

    // Iniciales del usuario.
    const iniciales = userName
        .trim()
        .split(" ")
        .filter(Boolean)
        .map(palabra => palabra[0])
        .join("")
        .toUpperCase();

    return (
        // Contenedor principal del header.
        <div style={{ backgroundColor: backColor, ...headerContainerStyles }}>
            {/* Contenedor izquierdo. */}
            <div style={leftSideContainer}>
                {/* Logotipo. */}
                <img src={logo} alt="" style={logoStyles} />

                {/* Información de la empresa. */}
                <div>
                    <div>
                        <span style={{ color: textColor, fontSize: '13px', textTransform: 'uppercase' }}>{companyName}</span>
                    </div>
                    <div>
                        <span style={{ color: textColor, fontSize: '13px', textTransform: 'uppercase' }}>{rif}</span>
                    </div>
                </div>
            </div>

            {/* Contenedor derecho. */}
            <div style={rightSideContainer}>
                {/* Información del módulo y usuario. */}
                <div style={moduleUserInfoStyles}>
                    <div>
                        <span style={{ color: textColor, textTransform: 'uppercase' }}>{moduleName}</span>
                    </div>
                    <div>
                        <span style={{ color: textColor, textTransform: 'uppercase' }}>{userName}</span>
                    </div>
                </div>

                {/* Iniciales del usuario. */}
                <div style={userInitialsStyles}>
                    {userName.length > 0 ? (
                        <span style={{ ...userInitialsStyles, color: "#777", fontSize: "14px" }}>{iniciales}</span>
                    ) : (
                        <CiUser style={{ fontSize: "20px", fontWeight: "bold" }} />
                    )}
                </div>
            </div>
        </div>
    );
};

export default CoreHeader;
