
import { BsWindow } from "react-icons/bs";
import { COLOR_MAP } from "../../util/constants";

const CoreWindow = ({ icon, title, color, width, children }) => {
    // Valores por defecto.
    const defaultTitle = "Nueva Ventana";

    // Valida el icono.
    if (icon === undefined || icon === null) {
        icon = <BsWindow size={20} color="#fff" />;
    }

    // Valida las propiedades recibidas.
    if (typeof title !== "string" || title.trim() === "") {
        title = defaultTitle;
    }

    // Estilos para la cabecera y el cuerpo de la ventana.
    const mainWindowStyles = {
        border: `1px solid ${color || COLOR_MAP.info}`,
        borderRadius: "10px",
        boxShadow: "0 2px 10px rgba(0, 0, 0, 0.3)",
        backgroundColor: "#fefefe",
    };

    const headerStyles = {
        backgroundColor: color || COLOR_MAP.info,
        color: "#fff",
        fontSize: "16px",
        padding: "10px 15px",
        borderTopLeftRadius: "8px",
        borderTopRightRadius: "8px",
        display: "flex",
        alignItems: "center",
        gap: "10px",
    };

    const bodyStyles = {
        padding: "20px",
    };

    return (
        <>
            {/* Contenedor principal de la ventana. */}
            <div style={{ ...mainWindowStyles, width: width || "auto" }}>
                {/* Cabecera de la ventana. */}
                <div style={headerStyles}>
                    {icon && <span>{icon}</span>}
                    <span style={{ color: "#fff" }}>{title}</span>
                </div>

                {/* Contenido de la ventana. */}
                <div style={bodyStyles}>
                    {children}
                </div>
            </div>
        </>
    );
};

export default CoreWindow;
