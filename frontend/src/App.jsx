import { useState } from 'react';
import { CoreConfirm, CoreHeader } from './components';
import { Login, ChangeTempPwd, Engine } from './system';
import { getSessionData } from './util/util';

function App() {
    // Establece el nombre del modulo.

    const moduleName = "Módulo SaiverNET";

    // Carga el estado inicial una sola vez.
    const [session, setSession] = useState(getSessionData());

    // Establece si hay una sesion activa o no.
    const logued = session?.sessionId?.trim() !== "" ? true : false;

    // Estilos de la ventana principal.
    const mainWindowStyles = {
        width: "100%",
        height: "calc(100vh - 50px)",
        overflowX: "hidden",
        overflowY: "hidden",
    };

    return (
        <>
            {/* Header. */}
            <CoreHeader
                sessionData={session}
                moduleName={moduleName}
            />

            {/* Ventana principal. */}
            <div style={mainWindowStyles}>
                {logued ? 
                    session?.user?.changepwd == '1' ? <ChangeTempPwd setSession={setSession} /> : <Engine setSession={setSession} /> : <Login setSession={setSession} />}
            </div>

            <CoreConfirm />
        </>
    )
}

export default App;
