import { useState, useEffect } from "react";
import { CoreModal, CoreGrid, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";

const DuasFianzasDetalleModal = ({ open, onClose, filters }) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [data, setData] = useState([]);

    const columns = [
        { fieldName: 'descrip', label: 'DESCRIPCION', width: '310px' },
        { fieldName: 'year', label: 'AÑO', width: '50px', align: 'center' },
        { fieldName: 'month', label: 'MES', width: '50px', align: 'center' },
        { fieldName: 'dua', label: 'No. DUA', width: '80px' },
        { fieldName: 'saldoanterior', label: 'SALDO ANT.', type: 'number', decimals: 0, align: 'right', width: '120px' },
        { fieldName: 'entrada', label: 'ENTRADA', type: 'number', decimals: 0, align: 'right', width: '120px' },
        { fieldName: 'salida', label: 'SALIDA', type: 'number', decimals: 0, align: 'right', width: '120px' },
        { fieldName: 'saldo', label: 'SALDO', type: 'number', decimals: 0, align: 'right', width: '120px' },
    ];

    useEffect(() => {
        if (open) {
            loadData();
        } else {
            setData([]);
        }
    }, [open]);

    const loadData = async () => {
        try {
            const params = {
                tipo: '2',
                desde: filters.desde || '',
                hasta: filters.hasta || '',
                numeroDua: filters.numeroDua || ''
            };
            const response = await fetchData("saintCargaInfoDua", params);
            if (response?.status) {
                setData(response.data || []);
            }
        } catch (error) {
            console.error("Error al cargar detalles:", error);
            setData([]);
        }
    };

    return (
        <CoreModal open={open} onClose={onClose} title="Detalle de Movimientos" width="1100px">
            <CoreGrid
                label="Entradas y Salidas por Mes"
                columns={columns}
                data={data}
                rowDisplayCount={12}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
                <CoreButton label="Cerrar" icon="fas fa-times" onClick={onClose} color="light" ignoreFormState />
            </div>

            <BackdropLoader />
            <ErrorModal />
        </CoreModal>
    );
};

export default DuasFianzasDetalleModal;
