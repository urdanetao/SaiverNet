import React, { useMemo, useState } from "react";
import { BsWindow } from "react-icons/bs";
import { FaBorderNone } from "react-icons/fa";
import { COLOR_MAP } from "../../util/constants";

const emptyButtonHandler = () => {};

const resolveDisabledValue = ({ disabled, index, button }) => {
    if (disabled === undefined) {
        return true;
    }

    if (typeof disabled === "function") {
        return Boolean(disabled({ index, button }));
    }

    return Boolean(disabled);
};

const normalizeButtons = (buttons = []) => {
    if (!Array.isArray(buttons)) {
        return [];
    }

    return buttons.map((button, index) => {
        const resolvedButton = button || {};
        const onClick = typeof resolvedButton.onClick === "function"
            ? resolvedButton.onClick
            : emptyButtonHandler;

        return {
            key: resolvedButton.key || `action-${index}`,
            label: resolvedButton.label || `Accion ${index + 1}`,
            icon: resolvedButton.icon ?? <FaBorderNone size={18} />,
            disabled: resolveDisabledValue({
                disabled: resolvedButton.disabled,
                index,
                button: resolvedButton,
            }),
            onClick: (event) => onClick({
                event,
                index,
                button: resolvedButton,
            }),
        };
    });
};

const CoreActionButton = ({ label, icon, disabled = false, onClick }) => {
    const [isHovered, setIsHovered] = useState(false);
    const [isPressed, setIsPressed] = useState(false);

    const buttonStyles = {
        border: "none",
        borderRadius: "0",
        height: "42px",
        width: "42px",
        minWidth: "42px",
        padding: "0",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color: disabled ? "rgba(52, 93, 138, 0.45)" : "#225f9a",
        background: disabled
            ? "linear-gradient(180deg, rgba(219, 236, 255, 0.72), rgba(209, 228, 250, 0.72))"
            : "linear-gradient(180deg, #f4faff 0%, #e7f2ff 100%)",
        boxShadow: disabled
            ? "none"
            : isHovered
                ? "inset 0 0 0 1px rgba(76, 132, 189, 0.18), 0 4px 12px rgba(49, 103, 160, 0.14)"
                : "inset 0 0 0 1px rgba(76, 132, 189, 0.12)",
        transform: disabled
            ? "translateY(0)"
            : isPressed
                ? "translateY(0.5px)"
                : isHovered
                    ? "translateY(-0.5px)"
                    : "translateY(0)",
        transition: "all 0.18s ease",
        outline: "none",
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.62 : 1,
    };

    const iconStyles = {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        color: disabled ? "rgba(52, 93, 138, 0.45)" : "#1d5b95",
    };

    const handleClick = (event) => {
        if (disabled) {
            return;
        }

        if (typeof onClick === "function") {
            onClick(event);
        }
    };

    return (
        <button
            type="button"
            disabled={disabled}
            title={label}
            aria-label={label}
            style={buttonStyles}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => {
                setIsHovered(false);
                setIsPressed(false);
            }}
            onMouseDown={() => setIsPressed(true)}
            onMouseUp={() => setIsPressed(false)}
            onClick={handleClick}
        >
            <span style={iconStyles}>{icon}</span>
        </button>
    );
};

const CoreActionBar = ({ buttons = [] }) => {
    if (!Array.isArray(buttons) || buttons.length === 0) {
        return null;
    }

    const actionBarStyles = {
        display: "flex",
        justifyContent: "flex-start",
        alignItems: "center",
        padding: "4px",
        background: "linear-gradient(180deg, #ecf7ff 0%, #ddf0ff 100%)",
        borderBottom: "1px solid rgba(110, 162, 214, 0.32)",
        overflowX: "auto",
    };

    const buttonGroupStyles = {
        display: "flex",
        alignItems: "center",
        gap: "0",
    };

    return (
        <div style={actionBarStyles}>
            <div style={buttonGroupStyles}>
                {buttons.map((button, index) => (
                    <CoreActionButton
                        key={`core-action-button-${button?.key || index}`}
                        label={button?.label || `Accion ${index + 1}`}
                        icon={button?.icon}
                        disabled={Boolean(button?.disabled)}
                        onClick={button?.onClick}
                    />
                ))}
            </div>
        </div>
    );
};

const CoreWindowForm = ({
    icon,
    title = "Nuevo Formulario",
    color = COLOR_MAP.info,
    width,
    buttons,
    children,
    ...props
}) => {
    const resolvedIcon = icon || <BsWindow size={20} color="#ffffff" />;
    const resolvedActionButtons = useMemo(() => normalizeButtons(buttons), [buttons]);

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
        background: "linear-gradient(180deg, #ffffff 0%, #f8fbff 100%)",
        borderBottomLeftRadius: "8px",
        borderBottomRightRadius: "8px",
    };

    return (
        <div style={{ ...mainWindowStyles, width: width || "auto" }} {...props}>
            <div style={headerStyles}>
                {resolvedIcon}
                <span>{title}</span>
            </div>

            <CoreActionBar buttons={resolvedActionButtons} />

            <div style={bodyStyles}>{children}</div>
        </div>
    );
};

export default CoreWindowForm;