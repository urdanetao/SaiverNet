import { useEffect, useState } from "react";
import { CoreModal, CoreWindow, CoreGroup, CoreVSep, CoreDate, CoreText, CoreNumber, CoreButton } from "../../components";
import { COLOR_MAP, ENTRY_MODE } from "../../util/constants";

const styles = {
    formContainer: {
        display: 'flex',
        gap: '20px',
        flexWrap: 'wrap',
    },
    buttonsContainer: {
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '10px',
    },
};

const CargasInventarioExtendidosModal = ({ open, onClose, close, row, fetchDataRef, reloadGrid }) => {
    const [formData, setFormData] = useState({
        fechallegada: '',
        vehiculo: '',
        valorcif: 0,
        impimport: 0,
        tasaaduana: 0,
        observ: '',
        nro_dua: '',
        monto_fianza: 0,
    });

    useEffect(() => {
        if (row) {
            setFormData({
                fechallegada: row.fechallegada || '',
                vehiculo: row.vehiculo || '',
                valorcif: row.valorcif || 0,
                impimport: row.impimport || 0,
                tasaaduana: row.tasaaduana || 0,
                observ: row.observ || '',
                nro_dua: row.nro_dua || '',
                monto_fianza: row.monto_fianza || 0,
            });
        }
    }, [row]);

    const handleSave = async () => {
        const response = await fetchDataRef.current('invCargasSave', {
            numerod: row.numerod,
            origen: row.origen,
            ...formData,
        });
        if (response?.status) {
            await reloadGrid();
            if (close) close();
        }
    };

    const handleClose = () => {
        if (onClose) onClose();
        if (close) close();
    };

    return (
        <CoreModal open={open} onClose={handleClose} closeOnOverlayClick={false} closeOnEscape={false} ariaLabel="Datos Adicionales">
            <CoreWindow title="Datos Adicionales - Carga de Inventario">
                <CoreGroup label="Campos Extendidos">
                    <div style={styles.formContainer}>
                        <CoreDate
                            label="Fecha de Llegada"
                            value={formData.fechallegada}
                            onChange={(e) => setFormData({ ...formData, fechallegada: e.target.value })}
                            ignoreFormState={true}
                        />
                        <CoreText
                            label="Vehiculo / DUA"
                            value={formData.vehiculo}
                            onChange={(e) => setFormData({ ...formData, vehiculo: e.target.value })}
                            entryMode={ENTRY_MODE.UPPER}
                            ignoreFormState={true}
                            width={180}
                        />
                    </div>
                    <CoreVSep size={5} />
                    <div style={styles.formContainer}>
                        <CoreNumber
                            label="Valor CIF Bs."
                            value={formData.valorcif}
                            onChange={(e) => setFormData({ ...formData, valorcif: e.target.value })}
                            ignoreFormState={true}
                            width={162}
                        />
                        <CoreNumber
                            label="Impuesto Importacion Bs."
                            value={formData.impimport}
                            onChange={(e) => setFormData({ ...formData, impimport: e.target.value })}
                            ignoreFormState={true}
                            width={180}
                        />
                        <CoreNumber
                            label="Tasa Serv. Aduanas Bs."
                            value={formData.tasaaduana}
                            onChange={(e) => setFormData({ ...formData, tasaaduana: e.target.value })}
                            ignoreFormState={true}
                            width={180}
                        />
                    </div>
                    <CoreVSep size={5} />
                    <div style={styles.formContainer}>
                        <CoreText
                            label="Nro. DUA"
                            value={formData.nro_dua}
                            onChange={(e) => setFormData({ ...formData, nro_dua: e.target.value })}
                            entryMode={ENTRY_MODE.UPPER}
                            ignoreFormState={true}
                            width={160}
                        />
                        <CoreNumber
                            label="Monto Fianza Bs."
                            value={formData.monto_fianza}
                            onChange={(e) => setFormData({ ...formData, monto_fianza: e.target.value })}
                            ignoreFormState={true}
                            width={180}
                        />
                    </div>
                    <CoreVSep size={5} />
                    <CoreText
                        label="Observaciones"
                        value={formData.observ}
                        onChange={(e) => setFormData({ ...formData, observ: e.target.value })}
                        entryMode={ENTRY_MODE.UPPER}
                        ignoreFormState={true}
                        width={562}
                    />
                </CoreGroup>
                <CoreVSep size={20} />
                <div style={styles.buttonsContainer}>
                    <CoreButton label="Guardar" onClick={handleSave} color={COLOR_MAP.success} ignoreFormState={true} />
                    <CoreButton label="Cancelar" onClick={handleClose} ignoreFormState={true} />
                </div>
            </CoreWindow>
        </CoreModal>
    );
};

export default CargasInventarioExtendidosModal;
