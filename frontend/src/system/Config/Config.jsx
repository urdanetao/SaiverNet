import { getSessionData } from '../../util/util';
import { useToast } from '../../hooks/Toast';
import { MenuCardItem } from "../index";
import Empresa from "../Empresa/Empresa";
import Usuarios from "../Usuarios/Usuarios";

const configStyles = {
    width: '100%',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, 220px)',
    gridAutoRows: '140px',
    justifyContent: 'start',
    alignItems: 'start',
    alignContent: 'start',
    gap: '20px',
};

const Config = ({ addTab }) => {
    const { showToast } = useToast();
    const isAdmin = String(getSessionData().user?.admin ?? '') === '1';

    const handleEmpresaClick = () => {
        if (!isAdmin) {
            showToast("No tiene acceso a esta opción", "warning");
            return;
        }

        addTab("Empresa", <Empresa />);
    };

    return (
        <div className="config" style={configStyles}>
            <MenuCardItem
                titulo="Datos de Empresa"
                descripcion="Información básica de la empresa, RIF, nombre, dirección, etc."
                onClick={handleEmpresaClick}
            />
            <MenuCardItem
                titulo="Usuarios"
                descripcion="Maestro de usuarios."
                onClick={() => addTab("Usuarios", <Usuarios />)}
            />
        </div>
    );
}

export default Config;
