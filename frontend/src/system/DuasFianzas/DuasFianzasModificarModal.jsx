import { useState, useEffect } from "react";
import { CoreModal, CoreGroup, CoreButton, CoreText, CoreNumber } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";

const DuasFianzasModificarModal = ({ open, onClose, rowData, onSuccess }) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [formData, setFormData] = useState({
        numero: '',
        xtipo: '',
        codprov: '',
        dua: '',
        fianza: 0
    });

    useEffect(() => {
        if (open && rowData) {
            setFormData({
                numero: rowData.numero || '',
                xtipo: rowData.xtipo || '',
                codprov: rowData.codprov || '',
                dua: rowData.dua || '',
                fianza: rowData.fianza || 0
            });
        }
    }, [open, rowData]);

    const handleSave = async () => {
        try {
            const response = await fetchData("saintFianzasSave", formData);
            if (response?.status) {
                if (onSuccess) onSuccess();
                onClose();
            }
        } catch (error) {
            console.error("Error al guardar fianza:", error);
        }
    };

    return (
        <CoreModal open={open} onClose={onClose} title="Modificar Datos" width="400px">
            <CoreGroup label="Datos del Documento">
                <CoreText
                    label="Numero de DUA"
                    value={formData.dua}
                    onChange={(e) => setFormData({ ...formData, dua: e.target.value })}
                    maxLength={15}
                />
                <CoreNumber
                    label="Monto de la Fianza"
                    value={formData.fianza}
                    onChange={(e) => setFormData({ ...formData, fianza: e.target.value })}
                />
            </CoreGroup>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '20px' }}>
                <CoreButton label="Cerrar" icon="fas fa-times" onClick={onClose} color="light" ignoreFormState />
                <CoreButton label="Guardar" icon="fas fa-save" onClick={handleSave} color="success" ignoreFormState />
            </div>

            <BackdropLoader />
            <ErrorModal />
        </CoreModal>
    );
};

export default DuasFianzasModificarModal;
