
import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { CoreWindow, CoreGroup, CoreGrid } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { COLOR_MAP } from "../../util/constants";
import { BiEdit } from "react-icons/bi";
import CargasInventarioExtendidosModal from "./CargasInventarioExtendidosModal";

const styles = {
    mainContainer: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
    },
};

const isRowComplete = (row) => {
    if (!row) return false;
    if (!(row.fechallegada || '').trim()) return false;
    if (!(row.vehiculo || '').trim()) return false;
    if (!parseFloat(row.valorcif || 0)) return false;
    if (!parseFloat(row.impimport || 0)) return false;
    if (!parseFloat(row.tasaaduana || 0)) return false;
    return true;
};

const CargasInventario = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [gridData, setGridData] = useState([]);
    const fetchDataRef = useRef(fetchData);
    fetchDataRef.current = fetchData;

    useEffect(() => {
        (async () => {
            const response = await fetchData('invCargasLoad', {});
            if (response?.status) {
                setGridData(response.data);
            }
        })();
    }, []);

    const reloadGrid = useCallback(async () => {
        const response = await fetchDataRef.current('invCargasLoad', {});
        if (response?.status) {
            setGridData(response.data);
        }
    }, []);

    const extModal = useMemo(
        () => <CargasInventarioExtendidosModal fetchDataRef={fetchDataRef} reloadGrid={reloadGrid} />,
        []
    );

    const columns = useMemo(() => [
        { label: 'ORIGEN', fieldName: 'origen', type: 'string', width: '80px' },
        { label: 'DOCUMENTO', fieldName: 'numerod', type: 'string', width: '150px' },
        { label: 'FECHA', fieldName: 'fecha', type: 'date', width: '120px' },
        { label: 'PROVEEDOR', fieldName: 'codprov', type: 'string', width: '120px' },
        { label: 'DESCRIPCION', fieldName: 'descrip', type: 'string', width: '300px' },
        { label: 'LLEGADA', fieldName: 'fechallegada', type: 'string', width: '120px' },
        { label: 'VEHICULO', fieldName: 'vehiculo', type: 'string', width: '150px' },
        {
            label: 'EXT',
            fieldName: 'tieneExtendidos',
            type: 'action',
            icon: <BiEdit />,
            width: '60px',
            color: (row) => isRowComplete(row) ? COLOR_MAP.success : COLOR_MAP.error,
            onClick: extModal,
        },
    ], []);

    return (
        <>
            <div style={styles.mainContainer}>
                <CoreWindow title="Cargas de Inventario">
                    <CoreGroup label="Documentos">
                        <CoreGrid
                            columns={columns}
                            data={gridData}
                            rowDisplayCount={10}
                            editEnabled={false}
                            deleteEnabled={false}
                        />
                    </CoreGroup>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default CargasInventario;
