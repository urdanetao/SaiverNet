/**
 * Estructura por defecto si no existe nada en el storage
 */
const emptySessionData = {
    sessionId: "",
    company: {},
    user: {},
};

/**
 * Recupera los datos de sessionStorage. 
 * Si no existen o hay un error, devuelve el objeto por defecto.
 * @param {boolean} getEmpty - Si es true, devuelve el objeto vacío sin intentar leer el sessionStorage.
 * @return {Object} Los datos de sesión o el objeto vacío
 */
function getSessionData(getEmpty = false) {
    if (getEmpty) {
        return emptySessionData;
    }

    const data = sessionStorage.getItem('sessionData');

    // Si data es null, devolvemos el objeto inicial
    if (!data) {
        return emptySessionData;
    }

    try {
        // Convertimos el string de nuevo a un objeto JS
        return JSON.parse(data);
    } catch (error) {
        return emptySessionData;
    }
}

/**
 * Guarda un objeto en sessionStorage bajo la llave 'sessionData'.
 * @param {Object} data - El objeto a guardar
 */
function setSessionData(data) {
    try {
        // Convertimos el objeto a string antes de guardarlo
        const stringData = JSON.stringify(data);
        sessionStorage.setItem('sessionData', stringData);
    } catch (error) {
        return emptySessionData;
    }
}

/**
 * Normaliza un valor booleano a entero.
 */
function normalizeBoolean(rawValue) {
    if (rawValue === '1' || rawValue === 1 || rawValue === true || rawValue === 'true') {
        return '1';
    }

    return '0';
}

export { getSessionData, setSessionData, normalizeBoolean };
