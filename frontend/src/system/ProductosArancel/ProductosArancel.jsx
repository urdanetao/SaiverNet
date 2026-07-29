
import { useEffect, useState, useMemo } from "react";
import { CoreWindow, CoreGroup, CoreVSep, CoreGrid, CoreText } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { ENTRY_MODE } from "../../util/constants";
import { normalizeBoolean } from "../../util/util";

const styles = {
    mainContainer: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
    },
    controlContainer: {
        display: 'flex',
        gap: '10px',
        alignItems: 'flex-end',
    },
};

const ProductosArancel = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [allData, setAllData] = useState([]);
    const [text, setText] = useState('');

    const columns = useMemo(() => [
        { label: 'CODIGO', fieldName: 'codprod', type: 'string', width: '130px' },
        { label: 'DESCRIPCION', fieldName: 'descrip', type: 'string', width: '350px' },
        { label: 'CODIGO ARANCEL', fieldName: 'codigo_arancel', type: 'string', width: '200px', editable: true },
        { label: 'REBAJA FIANZA', fieldName: 'rebaja_fianza', type: 'toggle', width: '80px' },
    ], []);

    useEffect(() => {
        (async () => {
            const response = await fetchData('invProdArancelLoad', { text: '' });
            if (response?.status) {
                setAllData(response.data);
            }
        })();
    }, []);

    const filteredData = useMemo(() => {
        if (!text) return allData;
        const upper = text.toUpperCase();
        return allData.filter(row =>
            (row.codprod || '').toUpperCase().includes(upper) ||
            (row.descrip || '').toUpperCase().includes(upper)
        );
    }, [allData, text]);

    const MAX_LENGTH = 20;

    const handleCellCommit = async ({ row, fieldName, value }) => {
        const params = { codprod: row.codprod };

        if (fieldName === 'codigo_arancel') {
            params.codigo_arancel = String(value ?? '').substring(0, MAX_LENGTH);
        } else if (fieldName === 'rebaja_fianza') {
            params.rebaja_fianza = normalizeBoolean(value);
            params.codigo_arancel = row.codigo_arancel || '';
        } else {
            return;
        }

        const response = await fetchData('invProdArancelSave', params);
        if (!response?.status) {
            const reloadResponse = await fetchData('invProdArancelLoad', { text: '' });
            if (reloadResponse?.status) {
                setAllData(reloadResponse.data);
            }
        }
    };

    return (
        <>
            <div style={styles.mainContainer}>
                <CoreWindow title="Productos - Codigo Arancel">
                    <CoreGroup label="Filtros">
                        <div style={styles.controlContainer}>
                            <CoreText
                                label="Codigo o descripcion del producto"
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                entryMode={ENTRY_MODE.UPPER}
                                ignoreFormState={true}
                                width={350}
                            />
                        </div>
                    </CoreGroup>
                    <CoreVSep size={20} />
                    <CoreGrid
                        columns={columns}
                        data={filteredData}
                        rowDisplayCount={10}
                        editEnabled={false}
                        deleteEnabled={false}
                        onCellCommit={handleCellCommit}
                    />
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default ProductosArancel;
