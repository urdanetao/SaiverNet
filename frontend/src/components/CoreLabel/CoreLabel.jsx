
const CoreLabel = ({ text, color, backColor, size, onClick }) => {
    // Valores por defecto.
    const defaultText = "Etiqueta";
    const defaultColor = "#666";
    const defaultBackColor = "transparent";
    const defaultSize = "15px";

    // Validación de props.
    if (typeof text !== "string") {
        text = defaultText;
    }

    // El color siempre debe ser un string, si no lo es se asigna el valor por defecto.
    if (typeof color !== "string") {
        color = defaultColor;
    }

    // El color de fondo siempre debe ser un string, si no lo es se asigna el valor por defecto.
    if (typeof backColor !== "string") {
        backColor = defaultBackColor;
    }

    // Si el valor del tamaño es un numero siempre serán pixeles.
    if (typeof size === "number") {
        size = `${size}px`;
    }

    // En este punto si el tamaño no es un string se asigna el valor por defecto.
    if (typeof size !== "string") {
        size = defaultSize;
    }

    // Definicion de estilos.
    const spanStyles = {
        fontSize: size,
        color: color,
        backgroundColor: backColor,
        cursor: typeof onClick === "function" ? "pointer" : undefined,
    };

    return (
        <div>
            <span style={spanStyles} onClick={onClick}>
                {text}
            </span>
        </div>
    );
};

export default CoreLabel;
