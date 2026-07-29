
import { useState } from "react";
import { BsDoorOpenFill } from 'react-icons/bs';
import { CoreTabs, showConfirm } from "../../components";
import Dashboard from "../Dashboard/Dashboard";
import MainMenu from "../MainMenu/MainMenu";
import { getSessionData, setSessionData } from "../../util/util";
import { useToast } from "../../hooks/Toast";
import Config from "../Config/Config";

const Engine = ({ setSession }) => {
    const { showToast } = useToast();

    // Funcion para agregar una nueva pestaña.
    const addTab = (label, content) => {
        const key = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        setTabs((prevTabs) => [...prevTabs, { key, label, children: content, closable: true }]);
    };

    const handleCloseTab = (_tabKey, _tab, tabIndex) => {
        setTabs((prevTabs) => prevTabs.filter((_, index) => index !== tabIndex));
    };

    const openLogoutConfirm = () => {
        showConfirm({
            icon: <BsDoorOpenFill size={24} />,
            text: "Se cerrara la sesion actual y volveras a la pantalla de inicio. Si tienes cambios pendientes, asegúrate de guardarlos antes de continuar.",
            okLabel: "Aceptar",
            cancelLabel: "Cancelar",
            okAction: handleConfirmLogout,
        });
    };

    const handleConfirmLogout = () => {
        const emptySession = getSessionData(true);
        setSessionData(emptySession);
        if (typeof setSession === 'function') {
            setSession(emptySession);
        }
        showToast("Sesión de usuario finalizada", "success");
    };

    // Variable de estado para la lista de pestañas abiertas.
    const [tabs, setTabs] = useState([
        { key: 'dashboard', label: "Dashboard", children: <Dashboard />, closable: false },
        {
            key: 'main-menu',
            label: "Menu Principal",
            children: <MainMenu addTab={addTab} requestLogoutConfirm={openLogoutConfirm} />,
            closable: false,
        },
        {
            key: 'config',
            label: 'Configuración',
            children: <Config addTab={addTab} />,
            closable: false,
        },
    ]);

    return (
        <div className="engine" style={{ height: '100%', position: 'relative' }}>
            <CoreTabs
                contentHeight={"calc(100vh - 50px - 37px)"}
                tabs={tabs}
                onCloseTab={handleCloseTab}
            />
        </div>
    );
}

export default Engine;
